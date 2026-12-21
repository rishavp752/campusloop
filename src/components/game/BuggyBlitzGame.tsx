"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  BUGGIES,
  BuggyId,
  BuiltTrackData,
  PowerUpType,
  TRACK_CONFIGS,
  TrackId,
  buildTrackData,
  findNearestSplineIndex,
} from "@/lib/race-tracks";
import {
  BuggyMeshHandle,
  BuiltSceneResources,
  buildBuggyBlitzScene,
  createBuggyMesh,
  createShadowTextureHelper,
  spawn3DParticle,
  step3DParticles,
} from "@/components/game/BuggyBlitzScene";
import heroArt from "@/assets/images/buggy_blitz_hero_1797608993264.jpg";
import {
  Bot,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Flame,
  Gamepad2,
  Link2,
  LogOut,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  RotateCcw,
  Send,
  Shield,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  Zap,
} from "lucide-react";

type GamePhase = "TITLE_MENU" | "LOBBY" | "COUNTDOWN" | "PLAYING" | "GAME_OVER";
type BotDifficulty = "CASUAL" | "PRO" | "ACE";
type CameraMode = "CHASE" | "WIDE";

interface RoomPlayer {
  id: string;
  name: string;
  buggyId: BuggyId;
  slot: number;
  isHost: boolean;
  ready: boolean;
  finished: boolean;
  finishTimeMs: number | null;
  bestLapMs: number | null;
}

interface RoomState {
  code: string;
  hostId: string;
  trackId: TrackId;
  fillBots: boolean;
  laps: number;
  status: "LOBBY" | "COUNTDOWN" | "RACING" | "FINISHED";
  players: RoomPlayer[];
  finishOrder: string[];
}

interface ConnectedFriend {
  conversationId: string;
  username: string;
  displayName: string;
}

interface PersonalRecords {
  wins: number;
  races: number;
  bestLaps: Partial<Record<TrackId, number>>;
}

interface CrateEntity {
  index: number;
  x: number;
  z: number;
  cooldown: number;
  mesh: THREE.Group;
}

interface OilHazard {
  x: number;
  z: number;
  ttl: number;
  ownerId: string;
  mesh: THREE.Mesh;
}

interface BombProjectile {
  x: number;
  z: number;
  vx: number;
  vz: number;
  ttl: number;
  ownerId: string;
  mesh: THREE.Mesh;
}

interface RacerSim {
  id: string;
  name: string;
  buggyId: BuggyId;
  isLocal: boolean;
  isBot: boolean;
  slot: number;
  x: number;
  z: number;
  yaw: number; // Three.js Y rotation: forward is (sin(yaw), cos(yaw))
  speed: number;
  steerVisual: number;
  wheelSpin: number;
  splineIndex: number;
  lap: number;
  maxCheckpoint: number;
  progress: number;
  driftCharge: number;
  isDrifting: boolean;
  boostTimer: number;
  shieldTimer: number;
  spinTimer: number;
  lapStartMs: number;
  bestLapMs: number | null;
  finished: boolean;
  finishTimeMs: number | null;
  // Remote interpolation targets
  targetX: number;
  targetZ: number;
  targetYaw: number;
  targetSpeed: number;
  // Bot parameters
  botLaneOffset: number;
  botPaceFactor: number;
  botCooldown: number;
  mesh: BuggyMeshHandle | null;
}

interface StandingRow {
  id: string;
  name: string;
  buggyId: BuggyId;
  isBot: boolean;
  isLocal: boolean;
  finishTimeMs: number | null;
  bestLapMs: number | null;
  lap: number;
  progress: number;
}

const TOTAL_LAPS = 3;
const MAX_GRID_SLOTS = 6;
const RECORDS_KEY = "campusloop_buggy_records_v1";

const BOT_NAMES = [
  "TurboKai",
  "BajaMaya",
  "DriftRohan",
  "CoralNova",
  "ApexVihaan",
];

const POWERUP_META: Record<
  PowerUpType,
  { label: string; hint: string; color: string }
> = {
  NITRO: { label: "Nitro Surge", hint: "Blazing speed boost", color: "#FACC15" },
  SHIELD: { label: "Bubble Shield", hint: "Blocks 1 rival hit", color: "#38BDF8" },
  ZAP: { label: "Shock Zap", hint: "Stuns nearby rivals", color: "#A855F7" },
  BOMB: { label: "Coconut Bomb", hint: "Fires explosive ahead", color: "#F43F5E" },
  OIL: { label: "Slick Spill", hint: "Drops oil trap behind", color: "#F97316" },
};

function formatRaceMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return "--:--.--";
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const centis = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(
    centis
  ).padStart(2, "0")}`;
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function lerpAngle(current: number, target: number, factor: number): number {
  return current + normalizeAngle(target - current) * factor;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

class RaceSoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public tone(freq: number, duration = 0.12, type: OscillatorType = "triangle", gainVal = 0.09) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {}
  }

  public countdownBeep(go: boolean) {
    this.tone(go ? 880 : 440, go ? 0.28 : 0.14, go ? "sawtooth" : "triangle", 0.1);
  }

  public pickup() {
    this.tone(587, 0.08, "sine", 0.09);
    setTimeout(() => this.tone(880, 0.14, "sine", 0.09), 55);
  }

  public boost() {
    this.tone(240, 0.22, "sawtooth", 0.085);
    setTimeout(() => this.tone(420, 0.2, "triangle", 0.07), 50);
  }

  public hit() {
    this.tone(130, 0.24, "sawtooth", 0.12);
  }

  public lap() {
    this.tone(523, 0.1, "triangle", 0.09);
    setTimeout(() => this.tone(659, 0.1, "triangle", 0.09), 90);
    setTimeout(() => this.tone(784, 0.18, "triangle", 0.1), 180);
  }

  public win() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.18, "triangle", 0.1), idx * 95);
    });
  }
}

interface BuggyBlitzGameProps {
  initialRoomCode?: string | null;
  defaultPlayerName: string;
  isAuthenticated: boolean;
}

export default function BuggyBlitzGame({
  initialRoomCode,
  defaultPlayerName,
  isAuthenticated,
}: BuggyBlitzGameProps) {
  const [phase, setPhase] = useState<GamePhase>("TITLE_MENU");
  const [playerName, setPlayerName] = useState(
    defaultPlayerName ? defaultPlayerName.slice(0, 16) : "CampusRacer"
  );
  const [selectedTrackId, setSelectedTrackId] = useState<TrackId>("palm-bay");
  const [selectedBuggyId, setSelectedBuggyId] = useState<BuggyId>("sunburst");
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>("PRO");
  const [cameraMode, setCameraMode] = useState<CameraMode>("CHASE");

  // Multiplayer state
  const [wsConnected, setWsConnected] = useState(false);
  const [clientId, setClientId] = useState<string>("");
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState(
    initialRoomCode ? initialRoomCode.toUpperCase() : ""
  );
  const [roomError, setRoomError] = useState<string | null>(null);
  const [isConnectingRoom, setIsConnectingRoom] = useState(false);
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);
  const [isMultiplayerMode, setIsMultiplayerMode] = useState(false);

  // Connected friend invite drawer
  const [friends, setFriends] = useState<ConnectedFriend[]>([]);
  const [invitedFriendIds, setInvitedFriendIds] = useState<Record<string, boolean>>({});
  const [showInviteDrawer, setShowInviteDrawer] = useState(false);

  // HUD state (throttled ~12Hz so React never slows WebGL 60fps!)
  const [countdownVal, setCountdownVal] = useState<number | null>(null);
  const [hudState, setHudState] = useState({
    position: 1,
    totalRacers: 6,
    lap: 1,
    elapsedMs: 0,
    speedKmh: 0,
    powerUp: null as PowerUpType | null,
    driftPct: 0,
    eventBanner: null as string | null,
    wrongWay: false,
  });
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortraitPhone, setIsPortraitPhone] = useState(false);
  const [dismissRotatePrompt, setDismissRotatePrompt] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [activeTouch, setActiveTouch] = useState({
    left: false,
    right: false,
    up: false,
    down: false,
    drift: false,
  });
  const [records, setRecords] = useState<PersonalRecords>({
    wins: 0,
    races: 0,
    bestLaps: {},
  });

  // Refs for isolated WebGL canvas + 60fps physics
  const mountRef = useRef<HTMLDivElement | null>(null);
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef<string>("");
  const roomRef = useRef<RoomState | null>(null);
  const isMultiplayerRef = useRef(false);
  const phaseRef = useRef<GamePhase>("TITLE_MENU");
  const cameraModeRef = useRef<CameraMode>("CHASE");
  const soundRef = useRef<RaceSoundFX | null>(null);
  const soloCountdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pointerKeysRef = useRef<Map<number, "up" | "down" | "left" | "right" | "drift">>(new Map());

  const keysRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
  });

  // Pending race setup descriptor consumed when WebGL mounts
  const pendingSetupRef = useRef<{
    trackId: TrackId;
    humanPlayers: Array<{
      id: string;
      name: string;
      buggyId: BuggyId;
      slot: number;
      isLocal: boolean;
    }>;
    fillBots: boolean;
    seedStr: string;
  } | null>(null);

  const simRef = useRef<{
    track: BuiltTrackData;
    resources: BuiltSceneResources | null;
    racers: RacerSim[];
    crates: CrateEntity[];
    oils: OilHazard[];
    bombs: BombProjectile[];
    heldPowerUp: PowerUpType | null;
    raceStartMs: number;
    localFinishSent: boolean;
    shakeTimer: number;
    bannerText: string | null;
    bannerTimer: number;
    camX: number;
    camY: number;
    camZ: number;
    lookX: number;
    lookZ: number;
    camInitialized: boolean;
    lastHudSync: number;
    lastNetSend: number;
    oilGeo: THREE.CylinderGeometry;
    oilMat: THREE.MeshStandardMaterial;
    bombGeo: THREE.SphereGeometry;
    bombMat: THREE.MeshStandardMaterial;
    pendingEvents: Array<{ eventType: string; senderId: string; senderName: string; x: number; z: number; yaw: number }>;
  } | null>(null);

  useEffect(() => {
    if (defaultPlayerName && playerName === "CampusRacer") {
      setPlayerName(defaultPlayerName.slice(0, 16));
    }
  }, [defaultPlayerName, playerName]);

  useEffect(() => {
    soundRef.current = new RaceSoundFX();
    try {
      const raw = localStorage.getItem(RECORDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setRecords({
            wins: Number.isFinite(Number(parsed.wins)) ? Number(parsed.wins) : 0,
            races: Number.isFinite(Number(parsed.races)) ? Number(parsed.races) : 0,
            bestLaps:
              parsed.bestLaps && typeof parsed.bestLaps === "object" && !Array.isArray(parsed.bestLaps)
                ? parsed.bestLaps
                : {},
          });
        }
      }
    } catch {}
  }, []);

  const saveRecord = useCallback((trackId: TrackId, won: boolean, bestLapMs: number | null) => {
    setRecords((prev) => {
      const prevBest = prev.bestLaps[trackId];
      const nextBest =
        bestLapMs !== null && (!prevBest || bestLapMs < prevBest) ? bestLapMs : prevBest;
      const next: PersonalRecords = {
        wins: prev.wins + (won ? 1 : 0),
        races: prev.races + 1,
        bestLaps: {
          ...prev.bestLaps,
          ...(nextBest ? { [trackId]: nextBest } : {}),
        },
      };
      try {
        localStorage.setItem(RECORDS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    roomRef.current = roomState;
  }, [roomState]);

  useEffect(() => {
    isMultiplayerRef.current = isMultiplayerMode;
  }, [isMultiplayerMode]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  // Detect touch device, portrait mobile orientation & fullscreen status
  useEffect(() => {
    if (typeof window === "undefined") return;
    const coarse =
      window.matchMedia?.("(pointer: coarse)")?.matches || "ontouchstart" in window;
    setIsTouchDevice(Boolean(coarse));

    const checkViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setIsPortraitPhone(w < h && w < 860);
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    checkViewport();
    window.addEventListener("resize", checkViewport);
    window.addEventListener("orientationchange", checkViewport);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      window.removeEventListener("resize", checkViewport);
      window.removeEventListener("orientationchange", checkViewport);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, []);

  const enterLandscapeFullscreen = useCallback(async () => {
    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement) {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        }
      }
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === "function") {
        await orientation.lock("landscape");
      }
    } catch {
      // Some browsers (e.g. iOS Safari) restrict orientation lock or fullscreen; overlay stays full 100dvh
    }
  }, []);

  const exitFullscreenSafe = useCallback(async () => {
    try {
      const doc = document as Document & {
        webkitExitFullscreen?: () => Promise<void>;
      };
      if (document.fullscreenElement) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      }
      const orientation = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      if (orientation && typeof orientation.unlock === "function") {
        orientation.unlock();
      }
    } catch {}
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void exitFullscreenSafe();
    } else {
      void enterLandscapeFullscreen();
    }
  }, [enterLandscapeFullscreen, exitFullscreenSafe]);

  // Fetch connected friends for quick room invites
  useEffect(() => {
    if (!isAuthenticated) return;
    fetch("/api/messages")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.conversations) {
          setFriends(
            data.conversations.map(
              (c: { id: string; peer: { username: string; displayName: string } }) => ({
                conversationId: c.id,
                username: c.peer.username,
                displayName: c.peer.displayName,
              })
            )
          );
        }
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const resetLocalToTrack = useCallback(() => {
    const sim = simRef.current;
    if (!sim || phaseRef.current !== "PLAYING") return;
    const local = sim.racers.find((r) => r.isLocal);
    if (!local) return;
    const pt = sim.track.spline[local.splineIndex];
    local.x = pt.x;
    local.z = pt.z;
    local.yaw = Math.atan2(pt.tx, pt.tz);
    local.speed = 0;
    local.spinTimer = 0;
    sim.bannerText = "BACK ON TRACK";
    sim.bannerTimer = 0.9;
  }, []);

  const activatePowerUp = useCallback(() => {
    const sim = simRef.current;
    if (!sim || phaseRef.current !== "PLAYING" || !sim.heldPowerUp) return;
    const local = sim.racers.find((r) => r.isLocal);
    if (!local || local.finished) return;

    const item = sim.heldPowerUp;
    sim.heldPowerUp = null;

    const sendAttack = (eventType: string, x: number, z: number, yaw: number) => {
      if (isMultiplayerRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: "race:attack", eventType, x, y: z, angle: yaw })
        );
      }
    };

    const fx = Math.sin(local.yaw);
    const fz = Math.cos(local.yaw);

    if (item === "NITRO") {
      local.boostTimer = Math.max(local.boostTimer, 2.0);
      soundRef.current?.boost();
      sim.bannerText = "NITRO SURGE!";
      sim.bannerTimer = 1.3;
    } else if (item === "SHIELD") {
      local.shieldTimer = 6.0;
      soundRef.current?.pickup();
      sim.bannerText = "SHIELD ACTIVE";
      sim.bannerTimer = 1.3;
    } else if (item === "OIL") {
      const ox = local.x - fx * 4.5;
      const oz = local.z - fz * 4.5;
      const mesh = new THREE.Mesh(sim.oilGeo, sim.oilMat);
      mesh.position.set(ox, 0.14, oz);
      sim.resources?.scene.add(mesh);
      sim.oils.push({ x: ox, z: oz, ttl: 16, ownerId: local.id, mesh });
      soundRef.current?.pickup();
      sendAttack("OIL", ox, oz, local.yaw);
      sim.bannerText = "OIL SLICK DROPPED";
      sim.bannerTimer = 1.1;
    } else if (item === "BOMB") {
      const bx = local.x + fx * 4.2;
      const bz = local.z + fz * 4.2;
      const bSpeed = Math.max(local.speed + 48, 86);
      const mesh = new THREE.Mesh(sim.bombGeo, sim.bombMat);
      mesh.position.set(bx, 1.1, bz);
      sim.resources?.scene.add(mesh);
      sim.bombs.push({
        x: bx,
        z: bz,
        vx: fx * bSpeed,
        vz: fz * bSpeed,
        ttl: 2.6,
        ownerId: local.id,
        mesh,
      });
      soundRef.current?.boost();
      sendAttack("BOMB", bx, bz, local.yaw);
      sim.bannerText = "COCONUT BOMB FIRED!";
      sim.bannerTimer = 1.1;
    } else if (item === "ZAP") {
      soundRef.current?.boost();
      sim.racers.forEach((other) => {
        if (other.id === local.id || other.finished) return;
        const dist = Math.hypot(other.x - local.x, other.z - local.z);
        if (dist < 62) {
          if (other.shieldTimer > 0) other.shieldTimer = 0;
          else {
            other.spinTimer = 1.15;
            other.speed *= 0.35;
          }
        }
      });
      if (sim.resources) {
        for (let k = 0; k < 14; k++) {
          const ang = (k * Math.PI * 2) / 14;
          spawn3DParticle(
            sim.resources.particlePool,
            local.x,
            1.6,
            local.z,
            Math.cos(ang) * 28,
            3 + Math.random() * 6,
            Math.sin(ang) * 28,
            "#C084FC",
            1.25,
            0.55
          );
        }
      }
      sendAttack("ZAP", local.x, local.z, local.yaw);
      sim.bannerText = "SHOCK ZAP!";
      sim.bannerTimer = 1.25;
    }
  }, []);

  // WebSocket setup for real-time multiplayer rooms
  const ensureWebSocket = useCallback((): Promise<WebSocket> => {
    return new Promise((resolve, reject) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        resolve(wsRef.current);
        return;
      }
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {}
      }

      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/race`);
      wsRef.current = ws;

      const timer = setTimeout(() => {
        reject(new Error("Could not connect to multiplayer server."));
      }, 6000);

      ws.onopen = () => {
        clearTimeout(timer);
        setWsConnected(true);
        setRoomError(null);
        resolve(ws);
      };

      ws.onerror = () => {
        clearTimeout(timer);
        setWsConnected(false);
        setRoomError("Connection error. Ensure server is running.");
        reject(new Error("WebSocket error"));
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (
          isMultiplayerRef.current &&
          (phaseRef.current === "LOBBY" || phaseRef.current === "COUNTDOWN" || phaseRef.current === "PLAYING")
        ) {
          setRoomError("Connection lost. You can finish locally or return to menu to rejoin.");
        }
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        const type = String(msg.type || "");
        if (type === "session:welcome" && typeof msg.clientId === "string") {
          clientIdRef.current = msg.clientId;
          setClientId(msg.clientId);
          return;
        }

        if (type === "room:error") {
          setRoomError(String(msg.error || "Room error"));
          return;
        }

        if (type === "room:joined") {
          if (typeof msg.clientId === "string") {
            clientIdRef.current = msg.clientId;
            setClientId(msg.clientId);
          }
          setRoomState(msg.room as RoomState);
          setIsMultiplayerMode(true);
          setRoomError(null);
          setPhase("LOBBY");
          return;
        }

        if (type === "room:state") {
          const r = msg.room as RoomState;
          setRoomState(r);

          if (r.status === "LOBBY" && phaseRef.current === "GAME_OVER") {
            setPhase("LOBBY");
            return;
          }

          if (r.status === "FINISHED" && phaseRef.current === "PLAYING") {
            const sim = simRef.current;
            if (sim) {
              const rows: StandingRow[] = sim.racers.map((sr) => {
                const srv = r.players.find((rp) => rp.id === sr.id);
                return {
                  id: sr.id,
                  name: sr.name,
                  buggyId: sr.buggyId,
                  isBot: sr.isBot,
                  isLocal: sr.isLocal,
                  finishTimeMs: srv?.finishTimeMs ?? sr.finishTimeMs,
                  bestLapMs: srv?.bestLapMs ?? sr.bestLapMs,
                  lap: sr.lap,
                  progress: sr.progress,
                };
              });
              rows.sort((a, b) => {
                if (a.finishTimeMs !== null && b.finishTimeMs !== null) return a.finishTimeMs - b.finishTimeMs;
                if (a.finishTimeMs !== null) return -1;
                if (b.finishTimeMs !== null) return 1;
                return b.progress - a.progress;
              });
              setStandings(rows);
              setPhase("GAME_OVER");
            }
          }
          return;
        }

        if (type === "race:countdown") {
          const count = Number(msg.count) || 3;
          if (msg.room) {
            const r = msg.room as RoomState;
            setRoomState(r);
            const myId = clientIdRef.current;
            pendingSetupRef.current = {
              trackId: r.trackId,
              humanPlayers: r.players.map((p) => ({
                id: p.id,
                name: p.name,
                buggyId: p.buggyId,
                slot: p.slot,
                isLocal: p.id === myId,
              })),
              fillBots: r.fillBots,
              seedStr: r.code,
            };
          }
          setCountdownVal(count);
          setPhase("COUNTDOWN");
          soundRef.current?.countdownBeep(false);
          return;
        }

        if (type === "race:go") {
          setCountdownVal(null);
          if (simRef.current) {
            const now = performance.now();
            simRef.current.raceStartMs = now;
            simRef.current.racers.forEach((r) => {
              r.lapStartMs = now;
            });
          }
          setPhase("PLAYING");
          soundRef.current?.countdownBeep(true);
          return;
        }

        if (type === "race:peer") {
          const sim = simRef.current;
          const peer = msg.peer as {
            id: string;
            x: number;
            y: number;
            angle: number;
            speed: number;
            lap: number;
            progress: number;
            drift: boolean;
            boost: boolean;
            shield: boolean;
            spinTimer: number;
          };
          if (!sim || !peer) return;
          const target = sim.racers.find((r) => r.id === peer.id);
          if (target && !target.isLocal) {
            target.targetX = peer.x;
            target.targetZ = peer.y;
            target.targetYaw = peer.angle;
            target.targetSpeed = peer.speed;
            target.lap = peer.lap;
            target.progress = peer.progress;
            target.isDrifting = peer.drift;
            if (peer.boost) target.boostTimer = Math.max(target.boostTimer, 0.16);
            if (peer.shield) target.shieldTimer = Math.max(target.shieldTimer, 0.25);
            else target.shieldTimer = 0;
            target.spinTimer = peer.spinTimer;
          }
          return;
        }

        if (type === "race:event" && simRef.current) {
          simRef.current.pendingEvents.push({
            eventType: String(msg.eventType || ""),
            senderId: String(msg.senderId || ""),
            senderName: String(msg.senderName || "Rival"),
            x: Number(msg.x) || 0,
            z: Number(msg.y) || 0,
            yaw: Number(msg.angle) || 0,
          });
        }
      };
    });
  }, []);

  // Auto-join via ?room= query param
  useEffect(() => {
    if (!initialRoomCode) return;
    const clean = initialRoomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return;
    let cancelled = false;
    ensureWebSocket()
      .then((ws) => {
        if (cancelled) return;
        ws.send(
          JSON.stringify({
            type: "room:join",
            code: clean,
            name: playerName,
            buggyId: selectedBuggyId,
          })
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomCode]);

  useEffect(() => {
    return () => {
      if (soloCountdownTimerRef.current) clearInterval(soloCountdownTimerRef.current);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {}
      }
    };
  }, []);

  // Solo Quick Start
  const startSoloRace = useCallback(() => {
    if (soloCountdownTimerRef.current) {
      clearInterval(soloCountdownTimerRef.current);
      soloCountdownTimerRef.current = null;
    }
    setIsMultiplayerMode(false);
    setRoomState(null);
    setRoomError(null);
    setDismissRotatePrompt(false);

    // On phones/tablets, launch right into fullscreen landscape like native racing games
    if (typeof window !== "undefined" && (window.innerWidth < 1024 || isTouchDevice)) {
      void enterLandscapeFullscreen();
    }

    pendingSetupRef.current = {
      trackId: selectedTrackId,
      humanPlayers: [
        {
          id: "local-player",
          name: playerName || "You",
          buggyId: selectedBuggyId,
          slot: 0,
          isLocal: true,
        },
      ],
      fillBots: true,
      seedStr: `${Date.now()}`,
    };

    setPhase("COUNTDOWN");
    setCountdownVal(3);
    soundRef.current?.countdownBeep(false);

    let c = 3;
    soloCountdownTimerRef.current = setInterval(() => {
      c -= 1;
      if (c > 0) {
        setCountdownVal(c);
        soundRef.current?.countdownBeep(false);
      } else {
        if (soloCountdownTimerRef.current) {
          clearInterval(soloCountdownTimerRef.current);
          soloCountdownTimerRef.current = null;
        }
        setCountdownVal(null);
        if (simRef.current) {
          const now = performance.now();
          simRef.current.raceStartMs = now;
          simRef.current.racers.forEach((r) => {
            r.lapStartMs = now;
          });
        }
        setPhase("PLAYING");
        soundRef.current?.countdownBeep(true);
      }
    }, 850);
  }, [playerName, selectedBuggyId, selectedTrackId, isTouchDevice, enterLandscapeFullscreen]);

  const handleCreateRoom = async () => {
    if (isConnectingRoom) return;
    setIsConnectingRoom(true);
    setRoomError(null);
    try {
      const ws = await ensureWebSocket();
      ws.send(
        JSON.stringify({
          type: "room:create",
          name: playerName,
          buggyId: selectedBuggyId,
          trackId: selectedTrackId,
          fillBots: true,
        })
      );
    } catch {
      setRoomError("Unable to open multiplayer connection.");
    } finally {
      setIsConnectingRoom(false);
    }
  };

  const handleJoinRoom = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isConnectingRoom) return;
    const clean = joinCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length < 4) {
      setRoomError("Enter a valid 6-character room code.");
      return;
    }
    setIsConnectingRoom(true);
    setRoomError(null);
    try {
      const ws = await ensureWebSocket();
      ws.send(
        JSON.stringify({
          type: "room:join",
          code: clean,
          name: playerName,
          buggyId: selectedBuggyId,
        })
      );
    } catch {
      setRoomError("Unable to connect to room.");
    } finally {
      setIsConnectingRoom(false);
    }
  };

  const leaveRoomToMenu = () => {
    if (soloCountdownTimerRef.current) {
      clearInterval(soloCountdownTimerRef.current);
      soloCountdownTimerRef.current = null;
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "room:leave" }));
    }
    setRoomState(null);
    setIsMultiplayerMode(false);
    setCountdownVal(null);
    setDismissRotatePrompt(false);
    pointerKeysRef.current.clear();
    keysRef.current = { up: false, down: false, left: false, right: false, drift: false };
    setActiveTouch({ left: false, right: false, up: false, down: false, drift: false });
    void exitFullscreenSafe();
    setPhase("TITLE_MENU");
  };

  const updateRoomConfig = (patch: Partial<{ trackId: TrackId; buggyId: BuggyId; fillBots: boolean }>) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    if (patch.buggyId) setSelectedBuggyId(patch.buggyId);
    if (patch.trackId) setSelectedTrackId(patch.trackId);
    wsRef.current.send(JSON.stringify({ type: "room:config", ...patch }));
  };

  const toggleReady = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !roomState) return;
    const me = roomState.players.find((p) => p.id === clientId);
    wsRef.current.send(JSON.stringify({ type: "room:ready", ready: !me?.ready }));
  };

  const startMultiplayerRace = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    setDismissRotatePrompt(false);
    if (typeof window !== "undefined" && (window.innerWidth < 1024 || isTouchDevice)) {
      void enterLandscapeFullscreen();
    }
    wsRef.current.send(JSON.stringify({ type: "race:start" }));
  };

  const returnToMultiplayerLobby = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setPhase("TITLE_MENU");
      return;
    }
    wsRef.current.send(JSON.stringify({ type: "race:reset" }));
  };

  const copyShareItem = (kind: "code" | "link") => {
    if (!roomState) return;
    const text =
      kind === "code"
        ? roomState.code
        : `${window.location.origin}/race?room=${roomState.code}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedType(kind);
    setTimeout(() => setCopiedType(null), 1800);
  };

  const inviteConnectedFriend = async (friend: ConnectedFriend) => {
    if (!roomState) return;
    const inviteUrl = `${window.location.origin}/race?room=${roomState.code}`;
    try {
      const res = await fetch(`/api/messages/${friend.conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `Race me in Buggy Blitz 3D! Room Code: ${roomState.code} — Join direct: ${inviteUrl}`,
        }),
      });
      if (res.ok) {
        setInvitedFriendIds((prev) => ({ ...prev, [friend.conversationId]: true }));
      }
    } catch {}
  };

  // Keyboard listener (intuitive behind-the-car controls!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== "PLAYING" && phaseRef.current !== "COUNTDOWN") return;
      const k = e.key.toLowerCase();
      if (k === "arrowup" || k === "w") {
        keysRef.current.up = true;
        e.preventDefault();
      } else if (k === "arrowdown" || k === "s") {
        keysRef.current.down = true;
        e.preventDefault();
      } else if (k === "arrowleft" || k === "a") {
        keysRef.current.left = true;
        e.preventDefault();
      } else if (k === "arrowright" || k === "d") {
        keysRef.current.right = true;
        e.preventDefault();
      } else if (k === "shift") {
        keysRef.current.drift = true;
      } else if (k === " " || k === "e") {
        e.preventDefault();
        activatePowerUp();
      } else if (k === "r") {
        resetLocalToTrack();
      } else if (k === "c") {
        setCameraMode((prev) => (prev === "CHASE" ? "WIDE" : "CHASE"));
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowup" || k === "w") keysRef.current.up = false;
      else if (k === "arrowdown" || k === "s") keysRef.current.down = false;
      else if (k === "arrowleft" || k === "a") keysRef.current.left = false;
      else if (k === "arrowright" || k === "d") keysRef.current.right = false;
      else if (k === "shift") keysRef.current.drift = false;
    };

    const clearAllKeys = () => {
      keysRef.current.up = false;
      keysRef.current.down = false;
      keysRef.current.left = false;
      keysRef.current.right = false;
      keysRef.current.drift = false;
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearAllKeys();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearAllKeys);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearAllKeys);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [activatePowerUp, resetLocalToTrack]);

  // Helper to draw crisp 2D minimap onto corner overlay canvas
  const drawMinimap = useCallback((track: BuiltTrackData, racers: RacerSim[]) => {
    const mc = minimapRef.current;
    if (!mc) return;
    const ctx = mc.getContext("2d");
    if (!ctx) return;

    const w = mc.width;
    const h = mc.height;
    ctx.clearRect(0, 0, w, h);

    // Background box
    ctx.fillStyle = "rgba(8, 12, 24, 0.78)";
    ctx.fillRect(0, 0, w, h);

    const halfX = track.config.boundsHalfX * 0.88;
    const halfZ = track.config.boundsHalfZ * 0.88;
    const toX = (wx: number) => ((wx + halfX) / (halfX * 2)) * (w - 18) + 9;
    const toY = (wz: number) => ((wz + halfZ) / (halfZ * 2)) * (h - 18) + 9;

    // Road outline
    ctx.beginPath();
    for (let i = 0; i < track.spline.length; i += 4) {
      const pt = track.spline[i];
      if (i === 0) ctx.moveTo(toX(pt.x), toY(pt.z));
      else ctx.lineTo(toX(pt.x), toY(pt.z));
    }
    ctx.closePath();
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Start marker
    const sp = track.spline[0];
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(toX(sp.x) - 3, toY(sp.z) - 3, 6, 6);

    // Racers
    for (const r of racers) {
      const bCfg = BUGGIES.find((b) => b.id === r.buggyId) || BUGGIES[0];
      ctx.fillStyle = r.isLocal ? "#FFFFFF" : bCfg.primary;
      ctx.beginPath();
      ctx.arc(toX(r.x), toY(r.z), r.isLocal ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (r.isLocal) {
        ctx.strokeStyle = "#2541F5";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }, []);

  // Main 3D Three.js Lifecycle & 60fps Chase-Cam Race Loop
  const inRace = phase === "COUNTDOWN" || phase === "PLAYING";

  // Lock page scroll while racing in full-screen overlay
  useEffect(() => {
    if (!inRace) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouchAction;
    };
  }, [inRace]);

  useEffect(() => {
    if (!inRace) return;
    const mount = mountRef.current;
    const setup = pendingSetupRef.current;
    if (!mount || !setup) return;

    const config = TRACK_CONFIGS.find((t) => t.id === setup.trackId) || TRACK_CONFIGS[0];
    const track = buildTrackData(config);
    const resources = buildBuggyBlitzScene(mount, track);
    const shadowTex = createShadowTextureHelper();

    const nSpline = track.spline.length;
    const totalGrid = setup.fillBots
      ? Math.max(setup.humanPlayers.length, MAX_GRID_SLOTS)
      : setup.humanPlayers.length;

    const racers: RacerSim[] = [];
    const addRacer = (
      id: string,
      name: string,
      buggyId: BuggyId,
      slot: number,
      isLocal: boolean,
      isBot: boolean
    ) => {
      const rowBack = Math.floor(slot / 2) * 3 + 2;
      const spIdx = (nSpline - rowBack) % nSpline;
      const pt = track.spline[spIdx];
      const laneSide = slot % 2 === 0 ? -5.2 : 5.2;
      const sx = pt.x + pt.nx * laneSide;
      const sz = pt.z + pt.nz * laneSide;
      const yaw = Math.atan2(pt.tx, pt.tz);

      const diffMult =
        botDifficulty === "CASUAL" ? 0.8 : botDifficulty === "ACE" ? 0.99 : 0.9;
      const h = hashSeed(`${setup.seedStr}:${slot}`);

      const mesh = createBuggyMesh(buggyId, name, isLocal, shadowTex);
      mesh.group.position.set(sx, 0.08, sz);
      mesh.group.rotation.y = yaw;
      resources.scene.add(mesh.group);

      racers.push({
        id,
        name,
        buggyId,
        isLocal,
        isBot,
        slot,
        x: sx,
        z: sz,
        yaw,
        speed: 0,
        steerVisual: 0,
        wheelSpin: 0,
        splineIndex: spIdx,
        lap: 1,
        maxCheckpoint: 0,
        progress: 0,
        driftCharge: 0,
        isDrifting: false,
        boostTimer: 0,
        shieldTimer: 0,
        spinTimer: 0,
        lapStartMs: performance.now(),
        bestLapMs: null,
        finished: false,
        finishTimeMs: null,
        targetX: sx,
        targetZ: sz,
        targetYaw: yaw,
        targetSpeed: 0,
        botLaneOffset: ((h % 5) - 2) * 2.8,
        botPaceFactor: diffMult + ((h % 7) - 3) * 0.015,
        botCooldown: 5 + (h % 5),
        mesh,
      });
    };

    setup.humanPlayers.forEach((p, idx) => addRacer(p.id, p.name, p.buggyId, idx, p.isLocal, false));
    const buggyOrder: BuggyId[] = ["cobalt", "coral", "emerald", "sunburst"];
    for (let s = setup.humanPlayers.length; s < totalGrid; s++) {
      addRacer(
        `bot-${s}`,
        BOT_NAMES[(s - setup.humanPlayers.length) % BOT_NAMES.length],
        buggyOrder[(s + 1) % buggyOrder.length],
        s,
        false,
        true
      );
    }

    const crates: CrateEntity[] = resources.crateMeshes.map((mesh, idx) => ({
      index: idx,
      x: mesh.position.x,
      z: mesh.position.z,
      cooldown: 0,
      mesh,
    }));

    const oilGeo = new THREE.CylinderGeometry(2.6, 2.8, 0.14, 14);
    const oilMat = new THREE.MeshStandardMaterial({ color: "#0B0F1A", roughness: 0.15, metalness: 0.6 });
    const bombGeo = new THREE.SphereGeometry(1.15, 12, 10);
    const bombMat = new THREE.MeshStandardMaterial({
      color: "#F43F5E",
      emissive: "#9F1239",
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });

    const localStart = racers.find((r) => r.isLocal) || racers[0];
    const startFx = Math.sin(localStart.yaw);
    const startFz = Math.cos(localStart.yaw);

    simRef.current = {
      track,
      resources,
      racers,
      crates,
      oils: [],
      bombs: [],
      heldPowerUp: null,
      raceStartMs: performance.now(),
      localFinishSent: false,
      shakeTimer: 0,
      bannerText: null,
      bannerTimer: 0,
      camX: localStart.x - startFx * 13.5,
      camY: 5.8,
      camZ: localStart.z - startFz * 13.5,
      lookX: localStart.x + startFx * 14,
      lookZ: localStart.z + startFz * 14,
      camInitialized: true,
      lastHudSync: 0,
      lastNetSend: 0,
      oilGeo,
      oilMat,
      bombGeo,
      bombMat,
      pendingEvents: [],
    };

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 800;
      const h = Math.max(1, mount.clientHeight || 500);
      resources.camera.aspect = w / h;
      resources.camera.updateProjectionMatrix();
      resources.renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const powerUpChoices: PowerUpType[] = ["NITRO", "SHIELD", "ZAP", "BOMB", "OIL"];
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    const { isSoftwareGl, renderer, scene, camera } = resources;

    // Software-WebGL-safe frame pacing
    const scheduleNext = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        frameId = requestAnimationFrame(cb);
        return;
      }
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80) as unknown as number;
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5) as unknown as number;
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 60) as unknown as number;
        }
      };
      frameId = window.setTimeout(poll, 5) as unknown as number;
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const sim = simRef.current;
      if (!sim) return;

      const { spline } = sim.track;
      const roadHalf = sim.track.config.roadWidth * 0.52;

      // Consume queued multiplayer attack events safely inside WebGL loop
      while (sim.pendingEvents.length > 0) {
        const ev = sim.pendingEvents.shift()!;
        const local = sim.racers.find((r) => r.isLocal);
        if (ev.eventType === "OIL") {
          const mesh = new THREE.Mesh(sim.oilGeo, sim.oilMat);
          mesh.position.set(ev.x, 0.14, ev.z);
          scene.add(mesh);
          sim.oils.push({ x: ev.x, z: ev.z, ttl: 16, ownerId: ev.senderId, mesh });
        } else if (ev.eventType === "BOMB") {
          const mesh = new THREE.Mesh(sim.bombGeo, sim.bombMat);
          mesh.position.set(ev.x, 1.1, ev.z);
          scene.add(mesh);
          sim.bombs.push({
            x: ev.x,
            z: ev.z,
            vx: Math.sin(ev.yaw) * 84,
            vz: Math.cos(ev.yaw) * 84,
            ttl: 2.6,
            ownerId: ev.senderId,
            mesh,
          });
        } else if (ev.eventType === "ZAP" && local && !local.finished) {
          if (Math.hypot(local.x - ev.x, local.z - ev.z) < 65) {
            if (local.shieldTimer > 0) {
              local.shieldTimer = 0;
              sim.bannerText = `Shield blocked ${ev.senderName}'s Zap!`;
              sim.bannerTimer = 1.4;
            } else {
              local.spinTimer = 1.1;
              local.speed *= 0.35;
              sim.shakeTimer = 0.28;
              soundRef.current?.hit();
              sim.bannerText = `Zapped by ${ev.senderName}!`;
              sim.bannerTimer = 1.4;
            }
          }
        }
      }

      if (sim.shakeTimer > 0) sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
      if (sim.bannerTimer > 0) {
        sim.bannerTimer -= dt;
        if (sim.bannerTimer <= 0) sim.bannerText = null;
      }

      // Animate glowing boost pad chevrons
      if (sim.resources?.boostMaterials[0]?.map) {
        sim.resources.boostMaterials[0].map.offset.y -= dt * 1.4;
      }

      // Rotate floating ? crates
      const tSec = now * 0.001;
      for (const c of sim.crates) {
        if (c.cooldown > 0) {
          c.cooldown = Math.max(0, c.cooldown - dt);
          c.mesh.visible = false;
        } else {
          c.mesh.visible = true;
          c.mesh.rotation.y += dt * 1.8;
          c.mesh.position.y = (c.mesh.userData.baseY || 2.1) + Math.sin(tSec * 3 + c.index) * 0.38;
        }
      }

      // Decay oil hazards
      for (let i = sim.oils.length - 1; i >= 0; i--) {
        const oil = sim.oils[i];
        oil.ttl -= dt;
        if (oil.ttl <= 0) {
          scene.remove(oil.mesh);
          sim.oils.splice(i, 1);
        }
      }

      // Update bomb projectiles
      for (let i = sim.bombs.length - 1; i >= 0; i--) {
        const b = sim.bombs[i];
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.mesh.position.set(b.x, 1.15, b.z);
        b.ttl -= dt;
        let exploded = b.ttl <= 0;

        if (!exploded) {
          for (const r of sim.racers) {
            if (r.id === b.ownerId || r.finished) continue;
            if (Math.hypot(r.x - b.x, r.z - b.z) < 4.2) {
              exploded = true;
              if (r.shieldTimer > 0) r.shieldTimer = 0;
              else {
                r.spinTimer = 1.15;
                r.speed *= 0.32;
                if (r.isLocal) {
                  sim.shakeTimer = 0.32;
                  soundRef.current?.hit();
                  sim.bannerText = "HIT BY COCONUT BOMB!";
                  sim.bannerTimer = 1.4;
                }
              }
              if (sim.resources) {
                for (let p = 0; p < 12; p++) {
                  const a = (p * Math.PI * 2) / 12;
                  spawn3DParticle(
                    sim.resources.particlePool,
                    b.x,
                    1.2,
                    b.z,
                    Math.cos(a) * 18,
                    5 + Math.random() * 8,
                    Math.sin(a) * 18,
                    "#F43F5E",
                    1.2,
                    0.5
                  );
                }
              }
              break;
            }
          }
        }
        if (exploded) {
          scene.remove(b.mesh);
          sim.bombs.splice(i, 1);
        }
      }

      let wrongWay = false;

      // Update racers physics + 3D mesh transforms
      for (const r of sim.racers) {
        if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
        if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - dt);
        if (r.spinTimer > 0) r.spinTimer = Math.max(0, r.spinTimer - dt);

        const cfg = BUGGIES.find((b) => b.id === r.buggyId) || BUGGIES[0];
        let isBraking = false;

        if (phaseRef.current === "PLAYING") {
          if (!r.isLocal && !r.isBot) {
            // Smooth remote peer interpolation at 60fps
            r.x += (r.targetX - r.x) * Math.min(1, dt * 14);
            r.z += (r.targetZ - r.z) * Math.min(1, dt * 14);
            r.yaw = lerpAngle(r.yaw, r.targetYaw, Math.min(1, dt * 14));
            r.speed += (r.targetSpeed - r.speed) * Math.min(1, dt * 12);
          } else {
            const nearest = findNearestSplineIndex(spline, r.x, r.z, r.splineIndex);
            const prevIdx = r.splineIndex;
            r.splineIndex = nearest.index;
            const offRoad = Math.sqrt(nearest.distSq) > roadHalf;

            let throttle = 0;
            let steerInput = 0; // +1 = RIGHT, -1 = LEFT
            let wantDrift = false;

            if (r.isLocal && !r.finished) {
              const keys = keysRef.current;
              throttle = (keys.up ? 1 : 0) - (keys.down ? 0.85 : 0);
              steerInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
              isBraking = keys.down;
              wantDrift = keys.drift && Math.abs(steerInput) > 0.1 && r.speed > 20;
            } else {
              // Smart lookahead AI steering across sweeping turns
              const lookIdx = (r.splineIndex + 10) % nSpline;
              const pt = spline[lookIdx];
              const tx = pt.x + pt.nx * r.botLaneOffset;
              const tz = pt.z + pt.nz * r.botLaneOffset;
              const desiredYaw = Math.atan2(tx - r.x, tz - r.z);
              const diff = normalizeAngle(desiredYaw - r.yaw);
              // diff > 0 means target is to LEFT, so steerInput should be negative!
              steerInput = THREE.MathUtils.clamp(-diff * 2.1, -1, 1);
              throttle = Math.abs(diff) > 0.7 ? 0.74 : 1;
              wantDrift = Math.abs(diff) > 0.5 && r.speed > 28;

              if (r.isBot && !r.finished) {
                r.botCooldown -= dt;
                if (r.botCooldown <= 0) {
                  r.botCooldown = 7 + Math.random() * 6;
                  if (Math.random() < 0.4) r.boostTimer = 1.05;
                }
              }
            }

            if (r.spinTimer > 0) {
              throttle = 0;
              steerInput = 0;
              wantDrift = false;
            }

            // Drift & Mini-Turbo charge
            if (wantDrift) {
              r.isDrifting = true;
              r.driftCharge = Math.min(1.15, r.driftCharge + dt * 0.95);
              if (sim.resources && Math.random() < 0.65) {
                const sparkColor = r.driftCharge >= 0.7 ? "#38BDF8" : "#FACC15";
                spawn3DParticle(
                  sim.resources.particlePool,
                  r.x - Math.sin(r.yaw) * 1.8,
                  0.35,
                  r.z - Math.cos(r.yaw) * 1.8,
                  (Math.random() - 0.5) * 6,
                  2 + Math.random() * 3,
                  (Math.random() - 0.5) * 6,
                  sparkColor,
                  0.55,
                  0.28
                );
              }
            } else {
              if (r.isDrifting && r.driftCharge >= 0.7) {
                r.boostTimer = Math.max(r.boostTimer, 1.05);
                if (r.isLocal) soundRef.current?.boost();
              }
              r.isDrifting = false;
              r.driftCharge = 0;
            }

            // Acceleration & Top Speed
            let maxSpd = cfg.topSpeed * (r.isBot ? r.botPaceFactor : 1);
            if (offRoad) maxSpd *= 0.62;
            if (r.boostTimer > 0) maxSpd *= 1.38;

            const accelForce = r.boostTimer > 0 ? cfg.accel * 1.65 : cfg.accel;
            if (throttle > 0) r.speed += throttle * accelForce * dt;
            else if (throttle < 0) r.speed += throttle * accelForce * 1.25 * dt;
            else r.speed *= Math.pow(0.32, dt);

            if (r.speed > maxSpd) {
              r.speed += (maxSpd - r.speed) * Math.min(1, dt * 6);
            }
            if (r.speed < -22) r.speed = -22;

            // Intuitive steering from behind the car:
            // Press LEFT (steerInput = -1) => yaw increases (+dt)
            // Press RIGHT (steerInput = +1) => yaw decreases (-dt)
            const speedFactor = Math.min(1, Math.abs(r.speed) / 14);
            const reverseSign = r.speed >= -0.8 ? 1 : -1;
            const turnMult = r.isDrifting ? 1.34 : 1;
            r.yaw = normalizeAngle(
              r.yaw - steerInput * cfg.handling * turnMult * speedFactor * reverseSign * dt
            );
            r.steerVisual += (steerInput - r.steerVisual) * Math.min(1, dt * 12);

            // Advance world XZ position
            r.x += Math.sin(r.yaw) * r.speed * dt;
            r.z += Math.cos(r.yaw) * r.speed * dt;

            // Soft island shoulder barrier so racers stay in playable zone
            const spPt = spline[r.splineIndex];
            const dxC = r.x - spPt.x;
            const dzC = r.z - spPt.z;
            const distC = Math.hypot(dxC, dzC);
            const maxCorridor = roadHalf + 18;
            if (distC > maxCorridor) {
              const pull = (distC - maxCorridor) / distC;
              r.x -= dxC * pull;
              r.z -= dzC * pull;
              r.speed *= 0.9;
            }

            // Off-road sand dust
            if (offRoad && Math.abs(r.speed) > 12 && sim.resources && Math.random() < 0.4) {
              spawn3DParticle(
                sim.resources.particlePool,
                r.x,
                0.4,
                r.z,
                (Math.random() - 0.5) * 4,
                2.2,
                (Math.random() - 0.5) * 4,
                "#FDE68A",
                0.8,
                0.35
              );
            }

            // Wrong way check for local driver
            if (r.isLocal) {
              const dot = Math.sin(r.yaw) * spPt.tx + Math.cos(r.yaw) * spPt.tz;
              wrongWay = dot < -0.35 && r.speed > 6;
            }

            // Boost pads
            for (const bIdx of sim.track.boostIndices) {
              const bPt = spline[bIdx];
              if (Math.hypot(r.x - bPt.x, r.z - bPt.z) < 7.2) {
                if (r.boostTimer < 0.8 && r.isLocal) soundRef.current?.boost();
                r.boostTimer = Math.max(r.boostTimer, 1.35);
              }
            }

            // Mystery crates (local racer)
            if (r.isLocal && !r.finished && !sim.heldPowerUp) {
              for (const crate of sim.crates) {
                if (crate.cooldown <= 0 && Math.hypot(r.x - crate.x, r.z - crate.z) < 4.4) {
                  crate.cooldown = 5.0;
                  const picked = powerUpChoices[Math.floor(Math.random() * powerUpChoices.length)];
                  sim.heldPowerUp = picked;
                  soundRef.current?.pickup();
                  sim.bannerText = `GOT ${POWERUP_META[picked].label.toUpperCase()}!`;
                  sim.bannerTimer = 1.25;
                  break;
                }
              }
            }

            // Oil traps
            for (let oi = sim.oils.length - 1; oi >= 0; oi--) {
              const oil = sim.oils[oi];
              if (oil.ownerId === r.id && oil.ttl > 14.5) continue;
              if (Math.hypot(r.x - oil.x, r.z - oil.z) < 3.4 && !r.finished) {
                scene.remove(oil.mesh);
                sim.oils.splice(oi, 1);
                if (r.shieldTimer > 0) r.shieldTimer = 0;
                else {
                  r.spinTimer = 1.0;
                  r.speed *= 0.36;
                  if (r.isLocal) {
                    sim.shakeTimer = 0.24;
                    soundRef.current?.hit();
                    sim.bannerText = "SLIPPED ON OIL!";
                    sim.bannerTimer = 1.2;
                  }
                }
                break;
              }
            }

            // Checkpoints & Lap Crossing
            const q1 = Math.floor(nSpline * 0.25);
            const q2 = Math.floor(nSpline * 0.5);
            const q3 = Math.floor(nSpline * 0.75);
            if (r.maxCheckpoint === 0 && r.splineIndex >= q1 && r.splineIndex < q2) r.maxCheckpoint = 1;
            else if (r.maxCheckpoint === 1 && r.splineIndex >= q2 && r.splineIndex < q3) r.maxCheckpoint = 2;
            else if (r.maxCheckpoint === 2 && r.splineIndex >= q3) r.maxCheckpoint = 3;

            if (r.maxCheckpoint === 3 && prevIdx > nSpline - 36 && r.splineIndex < 36) {
              const lapDur = now - r.lapStartMs;
              if (r.bestLapMs === null || lapDur < r.bestLapMs) r.bestLapMs = lapDur;
              r.lapStartMs = now;
              r.maxCheckpoint = 0;

              if (r.lap >= TOTAL_LAPS) {
                if (!r.finished) {
                  r.finished = true;
                  r.finishTimeMs = now - sim.raceStartMs;
                  if (r.isLocal) {
                    soundRef.current?.win();
                    sim.bannerText = "FINISH!";
                    sim.bannerTimer = 2.0;
                  }
                }
              } else {
                r.lap += 1;
                if (r.isLocal) {
                  soundRef.current?.lap();
                  sim.bannerText = r.lap === TOTAL_LAPS ? "FINAL LAP!" : `LAP ${r.lap}/${TOTAL_LAPS}`;
                  sim.bannerTimer = 1.5;
                }
              }
            }

            r.progress =
              (r.lap - 1) * nSpline +
              (r.maxCheckpoint === 0 && r.splineIndex > nSpline - 40 ? 0 : r.splineIndex);
          }
        }

        // Apply transforms to composite 3D buggy mesh
        if (r.mesh) {
          r.mesh.group.position.set(r.x, 0.08, r.z);
          const spinWobble = r.spinTimer > 0 ? r.spinTimer * 12 : 0;
          r.mesh.group.rotation.y = r.yaw + spinWobble;
          // Subtle visual body lean when steering / drifting
          r.mesh.group.rotation.z = THREE.MathUtils.damp(
            r.mesh.group.rotation.z,
            r.steerVisual * (r.isDrifting ? 0.1 : 0.05),
            10,
            dt
          );

          r.wheelSpin += r.speed * dt * 1.1;
          for (const w of r.mesh.wheels) w.rotation.x = r.wheelSpin;
          for (const pv of r.mesh.frontPivots) pv.rotation.y = -r.steerVisual * 0.42;

          r.mesh.flame.visible = r.boostTimer > 0;
          if (r.boostTimer > 0) {
            r.mesh.flame.scale.set(1, 1, 0.8 + ((now % 120) / 120) * 0.6);
          }
          r.mesh.shield.visible = r.shieldTimer > 0;
          const brakeHex = isBraking || r.isDrifting ? 0xff2244 : 0x66111b;
          for (const bl of r.mesh.brakeLights) {
            (bl.material as THREE.MeshBasicMaterial).color.setHex(brakeHex);
          }
        }
      }

      // Soft bumper-to-bumper kart separation
      for (let i = 0; i < sim.racers.length; i++) {
        for (let j = i + 1; j < sim.racers.length; j++) {
          const a = sim.racers[i];
          const b = sim.racers[j];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.05 && dist < 3.9) {
            const push = (3.9 - dist) * 0.5;
            const nx = dx / dist;
            const nz = dz / dist;
            if (a.isLocal || a.isBot) {
              a.x -= nx * push;
              a.z -= nz * push;
            }
            if (b.isLocal || b.isBot) {
              b.x += nx * push;
              b.z += nz * push;
            }
          }
        }
      }

      // Step 3D particles
      if (sim.resources) {
        step3DParticles(sim.resources.particlePool, dt);
      }

      // ===== TRUE BEHIND-THE-CAR CHASE CAMERA =====
      const local = sim.racers.find((r) => r.isLocal) || sim.racers[0];
      const fx = Math.sin(local.yaw);
      const fz = Math.cos(local.yaw);
      const isWide = cameraModeRef.current === "WIDE";
      const camDist = isWide ? 18.8 : 13.4;
      const camHeight = isWide ? 7.8 : 5.4;
      const lookAhead = isWide ? 16 : 13.5;

      const targetCamX = local.x - fx * camDist;
      const targetCamZ = local.z - fz * camDist;
      const targetCamY = camHeight + (local.boostTimer > 0 ? 0.35 : 0);

      sim.camX = THREE.MathUtils.damp(sim.camX, targetCamX, 8.5, dt);
      sim.camY = THREE.MathUtils.damp(sim.camY, targetCamY, 7.5, dt);
      sim.camZ = THREE.MathUtils.damp(sim.camZ, targetCamZ, 8.5, dt);

      sim.lookX = THREE.MathUtils.damp(sim.lookX, local.x + fx * lookAhead, 11, dt);
      sim.lookZ = THREE.MathUtils.damp(sim.lookZ, local.z + fz * lookAhead, 11, dt);

      const shakeX = sim.shakeTimer > 0 ? (Math.random() - 0.5) * 0.9 : 0;
      const shakeY = sim.shakeTimer > 0 ? (Math.random() - 0.5) * 0.6 : 0;

      camera.position.set(sim.camX + shakeX, sim.camY + shakeY, sim.camZ);
      camera.lookAt(sim.lookX, 1.85, sim.lookZ);

      // Subtle dynamic FOV boost kick on Nitro / high speed
      const targetFov = 64 + Math.min(11, (Math.max(0, local.speed - 25) / 50) * 8) + (local.boostTimer > 0 ? 5.5 : 0);
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      }

      // Render 3D frame!
      renderer.render(scene, camera);

      // Check Finish State
      if (local.finished && phaseRef.current === "PLAYING") {
        const sorted = [...sim.racers].sort((a, b) => {
          if (a.finishTimeMs !== null && b.finishTimeMs !== null) return a.finishTimeMs - b.finishTimeMs;
          if (a.finishTimeMs !== null) return -1;
          if (b.finishTimeMs !== null) return 1;
          return b.progress - a.progress;
        });
        const pos = sorted.findIndex((r) => r.id === local.id) + 1;

        if (isMultiplayerRef.current) {
          if (!sim.localFinishSent && wsRef.current?.readyState === WebSocket.OPEN) {
            sim.localFinishSent = true;
            wsRef.current.send(
              JSON.stringify({
                type: "race:finish",
                finishTimeMs: Math.round(local.finishTimeMs || now - sim.raceStartMs),
                bestLapMs: local.bestLapMs ? Math.round(local.bestLapMs) : null,
              })
            );
            saveRecord(sim.track.config.id, pos === 1, local.bestLapMs);
          }
          const othersStillRacing = sim.racers.some((r) => !r.isBot && !r.isLocal && !r.finished);
          if (!othersStillRacing) {
            setStandings(
              sorted.map((r) => ({
                id: r.id,
                name: r.name,
                buggyId: r.buggyId,
                isBot: r.isBot,
                isLocal: r.isLocal,
                finishTimeMs: r.finishTimeMs,
                bestLapMs: r.bestLapMs,
                lap: r.lap,
                progress: r.progress,
              }))
            );
            setPhase("GAME_OVER");
            return;
          }
        } else {
          const baseTime = local.finishTimeMs || now - sim.raceStartMs;
          const rows: StandingRow[] = sorted.map((r, idx) => {
            let fTime = r.finishTimeMs;
            if (fTime === null) {
              fTime = baseTime + Math.max(2, local.progress - r.progress) * 90 + idx * 350;
            }
            return {
              id: r.id,
              name: r.name,
              buggyId: r.buggyId,
              isBot: r.isBot,
              isLocal: r.isLocal,
              finishTimeMs: fTime,
              bestLapMs: r.bestLapMs,
              lap: r.lap,
              progress: r.progress,
            };
          });
          saveRecord(sim.track.config.id, pos === 1, local.bestLapMs);
          setStandings(rows);
          setPhase("GAME_OVER");
          return;
        }
      }

      // 20Hz Multiplayer broadcast
      if (
        isMultiplayerRef.current &&
        phaseRef.current === "PLAYING" &&
        now - sim.lastNetSend >= 50 &&
        wsRef.current?.readyState === WebSocket.OPEN
      ) {
        sim.lastNetSend = now;
        wsRef.current.send(
          JSON.stringify({
            type: "race:update",
            x: Math.round(local.x * 100) / 100,
            y: Math.round(local.z * 100) / 100,
            angle: Math.round(local.yaw * 1000) / 1000,
            speed: Math.round(local.speed * 10) / 10,
            lap: local.lap,
            progress: local.progress,
            drift: local.isDrifting,
            boost: local.boostTimer > 0,
            shield: local.shieldTimer > 0,
            spinTimer: Math.round(local.spinTimer * 100) / 100,
          })
        );
      }

      // Throttled HUD & Minimap sync (~12Hz)
      if (now - sim.lastHudSync >= 85) {
        sim.lastHudSync = now;
        drawMinimap(sim.track, sim.racers);
        const sorted = [...sim.racers].sort((a, b) => {
          if (a.finishTimeMs !== null && b.finishTimeMs !== null) return a.finishTimeMs - b.finishTimeMs;
          if (a.finishTimeMs !== null) return -1;
          if (b.finishTimeMs !== null) return 1;
          return b.progress - a.progress;
        });
        setHudState({
          position: Math.max(1, sorted.findIndex((r) => r.id === local.id) + 1),
          totalRacers: sim.racers.length,
          lap: local.lap,
          elapsedMs: phaseRef.current === "PLAYING" ? now - sim.raceStartMs : 0,
          speedKmh: Math.round(Math.abs(local.speed) * 2.75),
          powerUp: sim.heldPowerUp,
          driftPct: Math.min(100, Math.round((local.driftCharge / 0.7) * 100)),
          eventBanner: sim.bannerText,
          wrongWay,
        });
      }

      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("resize", onResize);
      shadowTex.dispose();
      oilGeo.dispose();
      oilMat.dispose();
      bombGeo.dispose();
      bombMat.dispose();
      resources.disposables.forEach((d) => d.dispose());
      resources.renderer.dispose();
      simRef.current = null;
    };
  }, [inRace, botDifficulty, drawMinimap, saveRecord]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (soundRef.current) soundRef.current.muted = next;
  };

  const activeTrackConfig = useMemo(
    () =>
      TRACK_CONFIGS.find(
        (t) => t.id === (roomState ? roomState.trackId : selectedTrackId)
      ) || TRACK_CONFIGS[0],
    [roomState, selectedTrackId]
  );

  const isHost = roomState ? roomState.hostId === clientId : false;

  // Multi-touch pointerId-safe racing control binding so simultaneous Steer + Gas + Drift never drop!
  const syncPointerKeys = useCallback(() => {
    const next = { up: false, down: false, left: false, right: false, drift: false };
    pointerKeysRef.current.forEach((k) => {
      next[k] = true;
    });
    keysRef.current.up = next.up;
    keysRef.current.down = next.down;
    keysRef.current.left = next.left;
    keysRef.current.right = next.right;
    keysRef.current.drift = next.drift;
    setActiveTouch(next);
  }, []);

  const bindTouchKey = (key: "up" | "down" | "left" | "right" | "drift") => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      pointerKeysRef.current.set(e.pointerId, key);
      syncPointerKeys();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      pointerKeysRef.current.delete(e.pointerId);
      syncPointerKeys();
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      pointerKeysRef.current.delete(e.pointerId);
      syncPointerKeys();
    },
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
      {/* ================= PHASE 1: TITLE MENU ================= */}
      {phase === "TITLE_MENU" && (
        <div className="space-y-8">
          <div className="relative rounded-3xl overflow-hidden border border-border bg-surface-elevated">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between gap-6">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider mb-3">
                    <Gamepad2 className="w-4 h-4" />
                    <span>Hive 3D Arcade · Chase-Cam Racing</span>
                  </div>
                  <h1 className="font-display font-bold text-3xl sm:text-5xl tracking-tight text-text leading-[1.05]">
                    Buggy Blitz 3D
                  </h1>
                  <p className="text-sm sm:text-base text-muted mt-3 leading-relaxed max-w-md">
                    True behind-the-car 3D chase camera across huge sweeping circuits. Drift hairpins, fire Coconut Bombs &amp; Shock Zaps, race AI bots solo, or challenge friends live.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-border">
                  <div>
                    <p className="text-[11px] font-mono text-muted uppercase">Wins</p>
                    <p className="font-display font-bold text-2xl text-text tabular-nums">
                      {records.wins}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-mono text-muted uppercase">Races</p>
                    <p className="font-display font-bold text-2xl text-text tabular-nums">
                      {records.races}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-mono text-muted uppercase">Best Lap</p>
                    <p className="font-mono font-semibold text-base sm:text-lg text-primary tabular-nums mt-0.5">
                      {formatRaceMs(records.bestLaps[selectedTrackId] ?? null)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[300px] bg-soft">
                <img
                  src={heroArt.src}
                  alt="Buggy Blitz 3D beach buggies drifting on a sunlit coastal circuit"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent lg:bg-gradient-to-r lg:from-surface-elevated/35 lg:via-transparent lg:to-transparent" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-border bg-surface-elevated p-6 space-y-6">
              <div>
                <label
                  htmlFor="racer-name"
                  className="block text-xs font-mono uppercase tracking-wider text-muted mb-2"
                >
                  Driver Handle
                </label>
                <input
                  id="racer-name"
                  type="text"
                  maxLength={16}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your racer name"
                  className="w-full px-4 py-2.5 rounded-xl bg-soft border border-border text-sm font-medium text-text focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <span className="block text-xs font-mono uppercase tracking-wider text-muted mb-2.5">
                  Choose Your Buggy
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {BUGGIES.map((buggy) => {
                    const active = selectedBuggyId === buggy.id;
                    return (
                      <button
                        key={buggy.id}
                        type="button"
                        onClick={() => setSelectedBuggyId(buggy.id)}
                        className={`text-left p-3.5 rounded-xl border transition-all ${
                          active
                            ? "border-primary bg-primary/10 ring-1 ring-primary"
                            : "border-border bg-soft/45 hover:border-muted"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-semibold text-sm text-text">
                            {buggy.name}
                          </span>
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-white/40"
                            style={{ backgroundColor: buggy.primary }}
                          />
                        </div>
                        <p className="text-xs text-muted mt-1">{buggy.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-mono uppercase tracking-wider text-muted mb-2.5">
                  Select Grand Circuit ({TRACK_CONFIGS.length} Expanded Tracks)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {TRACK_CONFIGS.map((track) => {
                    const active = selectedTrackId === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => setSelectedTrackId(track.id)}
                        className={`text-left p-3.5 rounded-xl border transition-all ${
                          active
                            ? "border-primary bg-primary/10 ring-1 ring-primary"
                            : "border-border bg-soft/45 hover:border-muted"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: track.palette.water }}
                          />
                          <span className="text-[11px] font-mono text-muted">
                            {track.difficulty}
                          </span>
                        </div>
                        <p className="font-display font-semibold text-sm text-text mt-2">
                          {track.name}
                        </p>
                        <p className="text-[11px] text-muted mt-0.5 line-clamp-2">
                          {track.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="rounded-2xl border border-border bg-surface-elevated p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-primary" />
                    <h2 className="font-display font-bold text-lg text-text">
                      Solo vs AI Bots
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-muted">Instant Play</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Launch straight onto the 6-buggy starting grid with smooth behind-the-car 3D chase camera and AI competitors.
                </p>

                <div className="flex items-center gap-2">
                  {(["CASUAL", "PRO", "ACE"] as BotDifficulty[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setBotDifficulty(diff)}
                      className={`flex-1 py-2 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                        botDifficulty === diff
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-soft/60 text-muted border-border hover:text-text"
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={startSoloRace}
                  className="w-full py-3 px-5 rounded-xl bg-primary text-on-primary font-display font-semibold text-sm hover:bg-primary-hover transition-colors flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start 3D Race</span>
                </button>
              </div>

              <div className="rounded-2xl border border-border bg-surface-elevated p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-coral" />
                    <h2 className="font-display font-bold text-lg text-text">
                      Play With Friends
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-green">Live Room</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Create a private room, share your 6-character code or invite link, and race up to 6 players live.
                </p>

                <button
                  type="button"
                  disabled={isConnectingRoom}
                  onClick={handleCreateRoom}
                  className="w-full py-3 px-5 rounded-xl bg-coral text-white font-display font-semibold text-sm hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isConnectingRoom ? "Connecting..." : "Create Friends Room"}</span>
                </button>

                <form onSubmit={handleJoinRoom} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="ROOM CODE"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-soft border border-border text-sm font-mono uppercase tracking-widest text-text focus:outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={isConnectingRoom}
                    className="px-4 py-2.5 rounded-xl border border-border bg-soft text-sm font-semibold text-text hover:border-primary hover:text-primary disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {isConnectingRoom ? "Joining..." : "Join Room"}
                  </button>
                </form>

                {roomError && (
                  <p className="text-xs text-coral font-medium">{roomError}</p>
                )}
              </div>

              <div className="rounded-xl border border-border bg-soft/45 px-4 py-3 text-xs text-muted flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-text font-mono">WASD/Arrows</strong> Steer
                </span>
                <span>
                  <strong className="text-text font-mono">Shift</strong> Drift
                </span>
                <span>
                  <strong className="text-text font-mono">Space</strong> Item
                </span>
                <span>
                  <strong className="text-text font-mono">C</strong> Cam
                </span>
                <span>
                  <strong className="text-text font-mono">R</strong> Reset
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= PHASE 2: MULTIPLAYER LOBBY ================= */}
      {phase === "LOBBY" && roomState && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-surface-elevated p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono text-green mb-2">
                <Wifi className="w-3.5 h-3.5" />
                <span>{wsConnected ? "LIVE MULTIPLAYER ROOM" : "RECONNECTING..."}</span>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="font-display font-bold text-3xl text-text tracking-tight">
                  Room{" "}
                  <span className="font-mono text-primary tracking-wider">
                    {roomState.code}
                  </span>
                </h1>
                <button
                  type="button"
                  onClick={() => copyShareItem("code")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-soft text-xs font-medium text-text hover:border-primary transition-colors"
                >
                  {copiedType === "code" ? (
                    <Check className="w-3.5 h-3.5 text-green" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedType === "code" ? "Copied Code" : "Copy Code"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyShareItem("link")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors"
                >
                  {copiedType === "link" ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedType === "link" ? "Invite Link Copied" : "Copy Invite Link"}</span>
                </button>
                {friends.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowInviteDrawer(!showInviteDrawer)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-coral/40 bg-coral/10 text-coral text-xs font-semibold hover:bg-coral/15 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Invite Campus Friends ({friends.length})</span>
                  </button>
                )}
              </div>
              <p className="text-xs text-muted mt-2">
                Share the code or link so friends jump straight onto the 3D starting grid.
              </p>
            </div>

            <button
              type="button"
              onClick={leaveRoomToMenu}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border text-xs font-medium text-muted hover:text-coral hover:border-coral transition-colors self-start lg:self-center"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave Room</span>
            </button>
          </div>

          {showInviteDrawer && friends.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface-elevated p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm text-text">
                  Send Room Invite to Connected Friends
                </h3>
                <button
                  type="button"
                  onClick={() => setShowInviteDrawer(false)}
                  className="text-xs text-muted hover:text-text"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {friends.map((f) => {
                  const sent = invitedFriendIds[f.conversationId];
                  return (
                    <div
                      key={f.conversationId}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-soft/60 border border-border"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-text truncate">
                          {f.displayName}
                        </p>
                        <p className="text-[11px] text-muted truncate">@{f.username}</p>
                      </div>
                      <button
                        type="button"
                        disabled={sent}
                        onClick={() => inviteConnectedFriend(f)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors ${
                          sent
                            ? "bg-green/15 text-green"
                            : "bg-primary text-on-primary hover:bg-primary-hover"
                        }`}
                      >
                        {sent ? "Invited" : "Send Invite"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-border bg-surface-elevated p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg text-text">
                  Starting Grid ({roomState.players.length}/6 Humans
                  {roomState.fillBots ? " + AI Bots" : ""})
                </h2>
                <span className="text-xs font-mono text-muted">
                  3 Laps · {activeTrackConfig.name}
                </span>
              </div>

              <div className="space-y-2.5">
                {roomState.players.map((p) => {
                  const buggy = BUGGIES.find((b) => b.id === p.buggyId) || BUGGIES[0];
                  const isMe = p.id === clientId;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between p-3.5 rounded-xl border ${
                        isMe ? "border-primary bg-primary/10" : "border-border bg-soft/45"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-4 h-4 rounded-full shrink-0"
                          style={{ backgroundColor: buggy.primary }}
                        />
                        <div className="min-w-0">
                          <p className="font-display font-semibold text-sm text-text truncate">
                            {p.name} {isMe ? "(You)" : ""}
                          </p>
                          <p className="text-xs text-muted">
                            {buggy.name} {p.isHost ? "· Host" : ""}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-md ${
                          p.ready ? "bg-green/15 text-green" : "bg-soft text-muted"
                        }`}
                      >
                        {p.ready ? "READY" : "WAITING"}
                      </span>
                    </div>
                  );
                })}

                {roomState.fillBots &&
                  Array.from({
                    length: Math.max(0, MAX_GRID_SLOTS - roomState.players.length),
                  }).map((_, idx) => (
                    <div
                      key={`bot-preview-${idx}`}
                      className="flex items-center justify-between p-3 rounded-xl border border-dashed border-border/80 bg-soft/20 text-muted"
                    >
                      <div className="flex items-center gap-3">
                        <Bot className="w-4 h-4" />
                        <span className="text-xs font-medium">
                          {BOT_NAMES[idx % BOT_NAMES.length]} (AI Bot)
                        </span>
                      </div>
                      <span className="text-[11px] font-mono">AUTO-FILL</span>
                    </div>
                  ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-border bg-surface-elevated p-6 space-y-5">
              <div>
                <span className="block text-xs font-mono uppercase text-muted mb-2">
                  Your Buggy
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {BUGGIES.map((b) => {
                    const active = selectedBuggyId === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => updateRoomConfig({ buggyId: b.id })}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                          active
                            ? "border-primary bg-primary/10 font-semibold text-text"
                            : "border-border bg-soft/45 text-muted hover:text-text"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: b.primary }}
                          />
                          <span className="truncate">{b.name}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-mono uppercase text-muted mb-2">
                  Circuit {isHost ? "(Host Choice)" : "(Chosen by Host)"}
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {TRACK_CONFIGS.map((t) => {
                    const active = roomState.trackId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() => updateRoomConfig({ trackId: t.id })}
                        className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                          active
                            ? "border-primary bg-primary/10 text-text"
                            : "border-border bg-soft/45 text-muted"
                        } ${!isHost ? "opacity-80 cursor-default" : "hover:border-muted"}`}
                      >
                        <span className="font-display font-semibold text-xs">
                          {t.name}
                        </span>
                        <span className="text-[11px] font-mono">{t.difficulty}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-soft/50 border border-border">
                <div>
                  <p className="text-xs font-semibold text-text">Fill Grid With AI Bots</p>
                  <p className="text-[11px] text-muted">
                    Keep 6-buggy action even with 2 players
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => updateRoomConfig({ fillBots: !roomState.fillBots })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                    roomState.fillBots ? "bg-green text-white" : "bg-border text-muted"
                  } ${!isHost ? "opacity-75 cursor-default" : ""}`}
                >
                  {roomState.fillBots ? "ON" : "OFF"}
                </button>
              </div>

              {isHost ? (
                <button
                  type="button"
                  onClick={startMultiplayerRace}
                  className="w-full py-3.5 rounded-xl bg-primary text-on-primary font-display font-semibold text-sm hover:bg-primary-hover transition-colors flex items-center justify-center gap-2"
                >
                  <Flag className="w-4 h-4" />
                  <span>Launch 3D Race</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={toggleReady}
                  className="w-full py-3.5 rounded-xl bg-primary text-on-primary font-display font-semibold text-sm hover:bg-primary-hover transition-colors"
                >
                  Toggle Ready Status (Waiting for Host)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= PHASE 3 & 4: FULL-SCREEN LANDSCAPE 3D ARENA ================= */}
      {(phase === "COUNTDOWN" || phase === "PLAYING") && (
        <div
          ref={arenaRef}
          className="fixed inset-0 z-50 w-screen h-[100dvh] bg-slate-950 overflow-hidden select-none touch-none"
        >
          {/* Isolated WebGL mount container filling 100% viewport */}
          <div ref={mountRef} className="w-full h-full" />

          {/* Portrait Rotate Guidance Overlay for Phones */}
          {isPortraitPhone && !dismissRotatePrompt && (
            <div className="absolute inset-0 z-40 bg-slate-950/92 flex flex-col items-center justify-center p-6 text-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-sky-500/15 border border-sky-400/40 text-sky-400 flex items-center justify-center">
                <Smartphone className="w-9 h-9 -rotate-90 animate-pulse" />
              </div>
              <div className="space-y-1.5 max-w-xs">
                <h2 className="font-display font-bold text-xl text-white">
                  Rotate Phone to Landscape
                </h2>
                <p className="text-xs text-white/70 leading-relaxed">
                  Tilt your phone sideways for the best full-screen racing view and wide thumb controls.
                </p>
              </div>
              <div className="flex flex-col gap-2.5 w-full max-w-xs">
                <button
                  type="button"
                  onClick={() => void enterLandscapeFullscreen()}
                  className="w-full py-3 rounded-xl bg-primary text-white font-display font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span>Full-Screen Landscape</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDismissRotatePrompt(true)}
                  className="w-full py-2.5 rounded-xl border border-white/20 bg-white/10 text-white/85 font-medium text-xs"
                >
                  Play in Portrait Anyway
                </button>
              </div>
            </div>
          )}

          {/* Compact Top HUD Strip with safe-area padding (zero backdrop-blur over WebGL) */}
          <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] z-20 flex items-start justify-between gap-2 pointer-events-none">
            {/* Left Telemetry Cluster: POS, LAP, TIME, SPEED */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <div className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-slate-950/82 border border-white/15 text-white">
                <span className="block text-[9px] font-mono text-white/60 uppercase leading-none">Pos</span>
                <span className="font-display font-extrabold text-base sm:text-xl tabular-nums leading-tight">
                  {hudState.position}
                  <span className="text-[10px] sm:text-xs text-white/55">/{hudState.totalRacers}</span>
                </span>
              </div>

              <div className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-slate-950/82 border border-white/15 text-white">
                <span className="block text-[9px] font-mono text-white/60 uppercase leading-none">Lap</span>
                <span className="font-display font-extrabold text-base sm:text-xl tabular-nums leading-tight">
                  {hudState.lap}
                  <span className="text-[10px] sm:text-xs text-white/55">/{TOTAL_LAPS}</span>
                </span>
              </div>

              <div className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-slate-950/82 border border-white/15 text-white">
                <span className="block text-[9px] font-mono text-white/60 uppercase leading-none">Time</span>
                <span className="font-mono font-bold text-xs sm:text-base tabular-nums leading-tight">
                  {formatRaceMs(hudState.elapsedMs)}
                </span>
              </div>

              <div className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-slate-950/82 border border-sky-400/30 text-white min-w-[74px] sm:min-w-[92px]">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="font-mono font-extrabold text-sm sm:text-lg tabular-nums leading-none text-sky-300">
                    {hudState.speedKmh}
                  </span>
                  <span className="text-[9px] font-mono text-white/60">KM/H</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden mt-1">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hudState.speedKmh > 175
                        ? "bg-yellow-400"
                        : hudState.speedKmh > 125
                        ? "bg-sky-400"
                        : "bg-emerald-400"
                    }`}
                    style={{ width: `${Math.min(100, (hudState.speedKmh / 225) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Right Controls Toolbar + Item Box */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              {hudState.driftPct > 5 && (
                <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/85 border border-yellow-400/40 text-white pointer-events-none">
                  <span className="block text-[9px] font-mono text-yellow-300 uppercase leading-none">
                    Turbo
                  </span>
                  <div className="w-12 sm:w-16 h-2 rounded-full bg-white/20 overflow-hidden mt-1">
                    <div
                      className={`h-full transition-all duration-75 ${
                        hudState.driftPct >= 95 ? "bg-sky-400" : "bg-yellow-400"
                      }`}
                      style={{ width: `${hudState.driftPct}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={activatePowerUp}
                disabled={!hudState.powerUp}
                className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-left transition-all ${
                  hudState.powerUp
                    ? "bg-slate-950/92 border-yellow-400 text-white cursor-pointer"
                    : "bg-slate-950/75 border-white/15 text-white/50 cursor-default"
                }`}
              >
                {hudState.powerUp === "SHIELD" && <Shield className="w-4 h-4 text-sky-400 shrink-0" />}
                {hudState.powerUp === "ZAP" && <Zap className="w-4 h-4 text-purple-400 shrink-0" />}
                {hudState.powerUp === "NITRO" && <Sparkles className="w-4 h-4 text-yellow-400 shrink-0" />}
                <span className="font-display font-bold text-xs whitespace-nowrap">
                  {hudState.powerUp ? POWERUP_META[hudState.powerUp].label : "No Item"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCameraMode((prev) => (prev === "CHASE" ? "WIDE" : "CHASE"))}
                aria-label="Toggle camera angle"
                title="Camera [C]"
                className="w-9 h-9 rounded-xl bg-slate-950/82 border border-white/20 text-white flex items-center justify-center active:scale-95"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetLocalToTrack}
                aria-label="Reset buggy onto track"
                title="Reset [R]"
                className="w-9 h-9 rounded-xl bg-slate-950/82 border border-white/20 text-white flex items-center justify-center active:scale-95"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Unmute race audio" : "Mute race audio"}
                className="w-9 h-9 rounded-xl bg-slate-950/82 border border-white/20 text-white flex items-center justify-center active:scale-95"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                className="w-9 h-9 rounded-xl bg-slate-950/82 border border-white/20 text-white flex items-center justify-center active:scale-95"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={leaveRoomToMenu}
                aria-label="Exit race"
                className="w-9 h-9 rounded-xl bg-red-950/85 border border-red-400/40 text-red-200 flex items-center justify-center active:scale-95"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Minimap tucked safely top-right BELOW icon strip so thumbs NEVER collide! */}
          <canvas
            ref={minimapRef}
            width={136}
            height={102}
            className="absolute top-14 sm:top-16 right-[max(0.75rem,env(safe-area-inset-right))] lg:top-auto lg:bottom-4 lg:right-4 z-10 w-[108px] h-[82px] sm:w-[132px] sm:h-[98px] lg:w-[164px] lg:h-[124px] rounded-xl border border-white/20 pointer-events-none"
          />

          {/* Event Banner / Wrong Way Warning */}
          {(hudState.wrongWay || hudState.eventBanner) && (
            <div className="absolute top-16 sm:top-20 inset-x-0 z-20 flex justify-center pointer-events-none px-4">
              <div
                className={`px-5 py-1.5 rounded-full font-display font-bold text-xs sm:text-sm tracking-wide border shadow-lg ${
                  hudState.wrongWay
                    ? "bg-red-950/92 border-red-400 text-red-200"
                    : "bg-slate-950/88 border-yellow-400/70 text-yellow-300"
                }`}
              >
                {hudState.wrongWay ? "WRONG WAY — TURN AROUND" : hudState.eventBanner}
              </div>
            </div>
          )}

          {/* Countdown Overlay */}
          {phase === "COUNTDOWN" && countdownVal !== null && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/30 pointer-events-none">
              <div className="text-center">
                <p className="text-xs font-mono uppercase tracking-[0.25em] text-white/90 mb-2">
                  {activeTrackConfig.name}
                </p>
                <span className="font-display font-extrabold text-8xl sm:text-9xl text-yellow-400 drop-shadow-lg tabular-nums">
                  {countdownVal}
                </span>
              </div>
            </div>
          )}

          {/* Disconnect warning banner during race */}
          {roomError && isMultiplayerMode && (
            <div className="absolute top-28 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-coral/90 text-white text-xs font-medium shadow-lg pointer-events-none">
              {roomError}
            </div>
          )}

          {/* Authentic Mobile Landscape Arcade Racing Controls (multi-touch pointerId safe) */}
          <div
            className={`${
              isTouchDevice ? "flex" : "flex lg:hidden"
            } absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] z-20 items-end justify-between pointer-events-none select-none touch-none`}
          >
            {/* Left Thumb Zone: Wide Steering Arrows + Compact Brake/Reverse */}
            <div className="flex items-end gap-2 sm:gap-2.5 pointer-events-auto">
              <button
                type="button"
                {...bindTouchKey("left")}
                aria-label="Steer left"
                className={`w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] rounded-2xl border-2 flex items-center justify-center transition-transform touch-none ${
                  activeTouch.left
                    ? "bg-primary border-sky-300 text-white scale-95 shadow-lg shadow-primary/40"
                    : "bg-slate-950/70 border-white/30 text-white"
                }`}
              >
                <ChevronLeft className="w-10 h-10 stroke-[2.8]" />
              </button>
              <button
                type="button"
                {...bindTouchKey("right")}
                aria-label="Steer right"
                className={`w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] rounded-2xl border-2 flex items-center justify-center transition-transform touch-none ${
                  activeTouch.right
                    ? "bg-primary border-sky-300 text-white scale-95 shadow-lg shadow-primary/40"
                    : "bg-slate-950/70 border-white/30 text-white"
                }`}
              >
                <ChevronRight className="w-10 h-10 stroke-[2.8]" />
              </button>
              <button
                type="button"
                {...bindTouchKey("down")}
                aria-label="Brake or reverse"
                className={`w-14 h-12 sm:w-16 sm:h-14 rounded-2xl border-2 font-display font-extrabold text-[10px] sm:text-xs uppercase tracking-wide flex items-center justify-center transition-transform touch-none ${
                  activeTouch.down
                    ? "bg-red-600 border-red-300 text-white scale-95"
                    : "bg-slate-950/70 border-red-400/50 text-red-200"
                }`}
              >
                Brake
              </button>
            </div>

            {/* Right Thumb Zone: Item / Nitro + Drift + Big Accelerator Gas Pedal */}
            <div className="flex items-end gap-2 sm:gap-2.5 pointer-events-auto">
              {hudState.powerUp && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    activatePowerUp();
                  }}
                  aria-label="Use power up item"
                  className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-coral border-2 border-yellow-300 text-white font-display font-extrabold text-[10px] uppercase flex flex-col items-center justify-center gap-0.5 shadow-lg shadow-coral/40 active:scale-95 touch-none"
                >
                  <Flame className="w-5 h-5" />
                  <span>{hudState.powerUp}</span>
                </button>
              )}
              <button
                type="button"
                {...bindTouchKey("drift")}
                aria-label="Drift and charge turbo"
                className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl border-2 font-display font-extrabold text-[11px] uppercase tracking-wide flex items-center justify-center transition-transform touch-none ${
                  activeTouch.drift
                    ? "bg-yellow-300 border-white text-slate-950 scale-95 shadow-lg shadow-yellow-400/50"
                    : "bg-yellow-400/88 border-yellow-200 text-slate-950"
                }`}
              >
                Drift
              </button>
              <button
                type="button"
                {...bindTouchKey("up")}
                aria-label="Accelerate gas pedal"
                className={`w-[72px] h-[94px] sm:w-[82px] sm:h-[108px] rounded-2xl border-2 font-display font-extrabold text-sm uppercase tracking-wider flex flex-col items-center justify-center gap-1 transition-transform touch-none ${
                  activeTouch.up
                    ? "bg-emerald-400 border-white text-slate-950 scale-95 shadow-lg shadow-emerald-400/50"
                    : "bg-emerald-500/88 border-emerald-200 text-slate-950"
                }`}
              >
                <Zap className="w-6 h-6 fill-current" />
                <span>Gas</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= PHASE 5: PODIUM / STANDINGS ================= */}
      {phase === "GAME_OVER" && (
        <div className="max-w-2xl mx-auto rounded-3xl border border-border bg-surface-elevated p-6 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <h2 className="font-display font-bold text-3xl text-text">
              Race Standings
            </h2>
            <p className="text-xs font-mono text-muted uppercase tracking-wider">
              {activeTrackConfig.name} · 3 Laps Completed
            </p>
          </div>

          <div className="space-y-2.5">
            {standings.map((row, idx) => {
              const buggy = BUGGIES.find((b) => b.id === row.buggyId) || BUGGIES[0];
              return (
                <div
                  key={row.id}
                  className={`flex items-center justify-between p-3.5 rounded-xl border ${
                    row.isLocal ? "border-primary bg-primary/10" : "border-border bg-soft/45"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? "bg-yellow-400 text-slate-950"
                          : idx === 1
                          ? "bg-slate-300 text-slate-950"
                          : idx === 2
                          ? "bg-amber-600 text-white"
                          : "bg-soft text-muted"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: buggy.primary }}
                    />
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-sm text-text truncate">
                        {row.name} {row.isLocal ? "(You)" : ""}
                      </p>
                      <p className="text-[11px] text-muted">
                        {buggy.name} {row.isBot ? "· AI Bot" : ""}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold text-sm text-text tabular-nums">
                      {formatRaceMs(row.finishTimeMs)}
                    </p>
                    {row.bestLapMs && (
                      <p className="text-[11px] font-mono text-primary tabular-nums">
                        Best Lap {formatRaceMs(row.bestLapMs)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            {isMultiplayerMode ? (
              isHost ? (
                <button
                  type="button"
                  onClick={returnToMultiplayerLobby}
                  className="flex-1 py-3 rounded-xl bg-primary text-on-primary font-display font-semibold text-sm hover:bg-primary-hover transition-colors flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Back to Room Lobby (Rematch)</span>
                </button>
              ) : (
                <div className="flex-1 py-3 px-4 rounded-xl bg-soft text-center text-xs font-medium text-muted">
                  Waiting for Host to return room to lobby...
                </div>
              )
            ) : (
              <button
                type="button"
                onClick={startSoloRace}
                className="flex-1 py-3 rounded-xl bg-primary text-on-primary font-display font-semibold text-sm hover:bg-primary-hover transition-colors flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Race Again</span>
              </button>
            )}

            <button
              type="button"
              onClick={leaveRoomToMenu}
              className="py-3 px-6 rounded-xl border border-border bg-soft text-sm font-semibold text-text hover:border-primary transition-colors"
            >
              Main Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
