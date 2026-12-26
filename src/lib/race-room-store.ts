export type RaceTrackId =
  | "skyline-sunset"
  | "palm-bay"
  | "volcano-drift"
  | "neon-pier"
  | "sunset-archipelago";

export type RaceBuggyId = "sunburst" | "cobalt" | "coral" | "emerald";
export type RaceRoomStatus = "LOBBY" | "COUNTDOWN" | "RACING" | "FINISHED";

export interface RacePlayerState {
  id: string;
  name: string;
  buggyId: RaceBuggyId;
  slot: number;
  isHost: boolean;
  ready: boolean;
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
  finished: boolean;
  finishTimeMs: number | null;
  bestLapMs: number | null;
  lastSeenAt: number;
  disconnectedAt: number | null;
}

export interface RaceAttackEvent {
  seq: number;
  senderId: string;
  senderName: string;
  eventType: "OIL" | "BOMB" | "ZAP";
  x: number;
  y: number;
  angle: number;
  createdAt: number;
}

export interface RaceRoom {
  code: string;
  hostId: string;
  trackId: RaceTrackId;
  fillBots: boolean;
  laps: number;
  status: RaceRoomStatus;
  countdownCount: number;
  countdownTimer: ReturnType<typeof setInterval> | null;
  players: Map<string, RacePlayerState>;
  finishOrder: string[];
  startedAt: number | null;
  createdAt: number;
  lastActivityAt: number;
  eventSeq: number;
  events: RaceAttackEvent[];
  version: number;
}

export interface SerializedRoomPlayer {
  id: string;
  name: string;
  buggyId: RaceBuggyId;
  slot: number;
  isHost: boolean;
  ready: boolean;
  finished: boolean;
  finishTimeMs: number | null;
  bestLapMs: number | null;
}

export interface SerializedPeerState {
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
}

export interface SerializedRoom {
  code: string;
  hostId: string;
  trackId: RaceTrackId;
  fillBots: boolean;
  laps: number;
  status: RaceRoomStatus;
  countdownCount: number;
  startedAt: number | null;
  players: SerializedRoomPlayer[];
  finishOrder: string[];
  version: number;
}

export const VALID_RACE_TRACKS: RaceTrackId[] = [
  "skyline-sunset",
  "palm-bay",
  "volcano-drift",
  "neon-pier",
  "sunset-archipelago",
];
export const VALID_RACE_BUGGIES: RaceBuggyId[] = ["sunburst", "cobalt", "coral", "emerald"];
export const VALID_ATTACK_EVENTS = ["OIL", "BOMB", "ZAP"] as const;
export const MAX_RACE_ROOMS = 250;
export const MAX_ROOM_PLAYERS = 6;
const EMPTY_ROOM_TTL_MS = 5 * 60_000;
const IDLE_ROOM_TTL_MS = 60 * 60_000;
const DISCONNECT_GRACE_MS = 10 * 60_000;

export interface RaceRoomBroadcastHooks {
  onRoomChanged?: (room: RaceRoom, payload: Record<string, unknown>, excludeId?: string) => void;
}

interface GlobalRaceStore {
  rooms: Map<string, RaceRoom>;
  broadcastHooks: RaceRoomBroadcastHooks;
  cleanupStarted: boolean;
}

const g = globalThis as unknown as { __hiveRaceStore?: GlobalRaceStore };

function getStore(): GlobalRaceStore {
  if (!g.__hiveRaceStore) {
    g.__hiveRaceStore = {
      rooms: new Map<string, RaceRoom>(),
      broadcastHooks: {},
      cleanupStarted: false,
    };
  }
  if (!g.__hiveRaceStore.cleanupStarted) {
    g.__hiveRaceStore.cleanupStarted = true;
    const timer = setInterval(() => cleanupStaleRooms(), 20_000);
    if (typeof timer === "object" && timer && "unref" in timer) {
      timer.unref();
    }
  }
  return g.__hiveRaceStore;
}

export function getRaceRoomsMap(): Map<string, RaceRoom> {
  return getStore().rooms;
}

export function registerRaceBroadcastHook(
  fn: (room: RaceRoom, payload: Record<string, unknown>, excludeId?: string) => void
) {
  getStore().broadcastHooks.onRoomChanged = fn;
}

export function emitRoomPayload(
  room: RaceRoom,
  payload: Record<string, unknown>,
  excludeId?: string
) {
  getStore().broadcastHooks.onRoomChanged?.(room, payload, excludeId);
}

export function clampFinite(raw: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function makeRaceId(len = 8): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function normalizeRoomCode(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function makeRoomCode(): string {
  const rooms = getRaceRoomsMap();
  for (let attempt = 0; attempt < 30; attempt++) {
    const code = makeRaceId(6);
    if (!rooms.has(code)) return code;
  }
  return makeRaceId(7);
}

export function sanitizeRacerName(raw: unknown): string {
  if (typeof raw !== "string") return "Racer";
  const cleaned = raw.trim().replace(/\s+/g, " ").slice(0, 18);
  return cleaned || "Racer";
}

export function safeTrackId(raw: unknown): RaceTrackId {
  return VALID_RACE_TRACKS.includes(raw as RaceTrackId)
    ? (raw as RaceTrackId)
    : "skyline-sunset";
}

export function safeBuggyId(raw: unknown): RaceBuggyId {
  return VALID_RACE_BUGGIES.includes(raw as RaceBuggyId) ? (raw as RaceBuggyId) : "sunburst";
}

export function reassignRoomSlots(room: RaceRoom) {
  let idx = 0;
  room.players.forEach((p) => {
    p.slot = idx++;
  });
}

export function serializeRaceRoom(room: RaceRoom): SerializedRoom {
  const players: SerializedRoomPlayer[] = Array.from(room.players.values())
    .sort((a, b) => a.slot - b.slot)
    .map((p) => ({
      id: p.id,
      name: p.name,
      buggyId: p.buggyId,
      slot: p.slot,
      isHost: p.isHost,
      ready: p.ready,
      finished: p.finished,
      finishTimeMs: p.finishTimeMs,
      bestLapMs: p.bestLapMs,
    }));

  return {
    code: room.code,
    hostId: room.hostId,
    trackId: room.trackId,
    fillBots: room.fillBots,
    laps: room.laps,
    status: room.status,
    countdownCount: room.countdownCount,
    startedAt: room.startedAt,
    players,
    finishOrder: room.finishOrder,
    version: room.version,
  };
}

export function serializeRoomPeers(room: RaceRoom, excludeId?: string): SerializedPeerState[] {
  const out: SerializedPeerState[] = [];
  room.players.forEach((p) => {
    if (excludeId && p.id === excludeId) return;
    out.push({
      id: p.id,
      x: p.x,
      y: p.y,
      angle: p.angle,
      speed: p.speed,
      lap: p.lap,
      progress: p.progress,
      drift: p.drift,
      boost: p.boost,
      shield: p.shield,
      spinTimer: p.spinTimer,
    });
  });
  return out;
}

export function createRaceRoom(params: {
  clientId: string;
  name: unknown;
  buggyId: unknown;
  trackId: unknown;
  fillBots?: boolean;
}): { room?: RaceRoom; error?: string } {
  const rooms = getRaceRoomsMap();
  if (rooms.size >= MAX_RACE_ROOMS) {
    cleanupStaleRooms();
    if (rooms.size >= MAX_RACE_ROOMS) {
      return { error: "Race servers are busy right now. Please try again in a moment." };
    }
  }

  const now = Date.now();
  const code = makeRoomCode();
  const player: RacePlayerState = {
    id: params.clientId,
    name: sanitizeRacerName(params.name),
    buggyId: safeBuggyId(params.buggyId),
    slot: 0,
    isHost: true,
    ready: true,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    lap: 1,
    progress: 0,
    drift: false,
    boost: false,
    shield: false,
    spinTimer: 0,
    finished: false,
    finishTimeMs: null,
    bestLapMs: null,
    lastSeenAt: now,
    disconnectedAt: null,
  };

  const room: RaceRoom = {
    code,
    hostId: params.clientId,
    trackId: safeTrackId(params.trackId),
    fillBots: params.fillBots !== false,
    laps: 3,
    status: "LOBBY",
    countdownCount: 0,
    countdownTimer: null,
    players: new Map([[params.clientId, player]]),
    finishOrder: [],
    startedAt: null,
    createdAt: now,
    lastActivityAt: now,
    eventSeq: 0,
    events: [],
    version: 1,
  };

  rooms.set(code, room);
  return { room };
}

export function joinRaceRoom(params: {
  code: unknown;
  clientId: string;
  name: unknown;
  buggyId: unknown;
}): { room?: RaceRoom; error?: string } {
  const code = normalizeRoomCode(params.code);
  if (!code || code.length < 4) {
    return { error: "Enter a valid 6-character room code." };
  }

  const rooms = getRaceRoomsMap();
  const room = rooms.get(code);
  if (!room) {
    return { error: `Room "${code}" was not found. Double-check the code or create a new room.` };
  }

  const now = Date.now();
  const existing = room.players.get(params.clientId);
  if (existing) {
    existing.name = sanitizeRacerName(params.name);
    existing.buggyId = safeBuggyId(params.buggyId);
    existing.lastSeenAt = now;
    existing.disconnectedAt = null;
    room.lastActivityAt = now;
    room.version += 1;
    return { room };
  }

  if (room.status !== "LOBBY" && room.status !== "FINISHED") {
    return { error: "This race has already started. Wait for the host to return to lobby." };
  }

  if (room.players.size >= MAX_ROOM_PLAYERS) {
    return { error: "Room is full (maximum 6 racers)." };
  }

  const player: RacePlayerState = {
    id: params.clientId,
    name: sanitizeRacerName(params.name),
    buggyId: safeBuggyId(params.buggyId),
    slot: room.players.size,
    isHost: false,
    ready: true,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    lap: 1,
    progress: 0,
    drift: false,
    boost: false,
    shield: false,
    spinTimer: 0,
    finished: false,
    finishTimeMs: null,
    bestLapMs: null,
    lastSeenAt: now,
    disconnectedAt: null,
  };

  room.players.set(params.clientId, player);
  room.lastActivityAt = now;
  room.version += 1;
  return { room };
}

export function removePlayerFromRoom(code: string, clientId: string): RaceRoom | null {
  const rooms = getRaceRoomsMap();
  const room = rooms.get(code);
  if (!room) return null;

  room.players.delete(clientId);
  room.lastActivityAt = Date.now();
  room.version += 1;

  if (room.players.size === 0) {
    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
    }
    rooms.delete(code);
    return null;
  }

  if (room.hostId === clientId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      nextHost.isHost = true;
      nextHost.ready = true;
      room.hostId = nextHost.id;
    }
  }

  if (room.status === "LOBBY") {
    reassignRoomSlots(room);
  }

  emitRoomPayload(room, { type: "room:state", room: serializeRaceRoom(room) });
  return room;
}

export function markPlayerDisconnected(code: string, clientId: string) {
  const room = getRaceRoomsMap().get(code);
  if (!room) return;
  const player = room.players.get(clientId);
  if (!player) return;
  player.disconnectedAt = Date.now();
}

export function startRoomCountdown(room: RaceRoom) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }

  room.status = "COUNTDOWN";
  room.countdownCount = 3;
  room.finishOrder = [];
  room.startedAt = null;
  room.events = [];
  room.version += 1;
  room.lastActivityAt = Date.now();
  reassignRoomSlots(room);

  room.players.forEach((p) => {
    p.lap = 1;
    p.progress = 0;
    p.finished = false;
    p.finishTimeMs = null;
    p.bestLapMs = null;
    p.speed = 0;
    p.drift = false;
    p.boost = false;
    p.shield = false;
    p.spinTimer = 0;
  });

  emitRoomPayload(room, {
    type: "race:countdown",
    count: room.countdownCount,
    room: serializeRaceRoom(room),
  });

  room.countdownTimer = setInterval(() => {
    room.countdownCount -= 1;
    room.lastActivityAt = Date.now();
    room.version += 1;

    if (room.countdownCount > 0) {
      emitRoomPayload(room, {
        type: "race:countdown",
        count: room.countdownCount,
        room: serializeRaceRoom(room),
      });
      return;
    }

    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
    }

    room.status = "RACING";
    room.countdownCount = 0;
    room.startedAt = Date.now();
    room.version += 1;

    emitRoomPayload(room, {
      type: "race:go",
      startedAt: room.startedAt,
      room: serializeRaceRoom(room),
    });
  }, 900);
}

export function resetRoomToLobby(room: RaceRoom) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }
  room.status = "LOBBY";
  room.countdownCount = 0;
  room.finishOrder = [];
  room.startedAt = null;
  room.events = [];
  room.lastActivityAt = Date.now();
  room.version += 1;
  reassignRoomSlots(room);
  emitRoomPayload(room, { type: "room:state", room: serializeRaceRoom(room) });
}

export function applyPlayerStateUpdate(
  room: RaceRoom,
  player: RacePlayerState,
  msg: Record<string, unknown>
): SerializedPeerState {
  player.x = clampFinite(msg.x, -5000, 5000, player.x);
  player.y = clampFinite(msg.y, -5000, 5000, player.y);
  player.angle = clampFinite(msg.angle, -Math.PI * 100, Math.PI * 100, player.angle);
  player.speed = clampFinite(msg.speed, -500, 1200, 0);
  player.lap = Math.floor(clampFinite(msg.lap, 1, 10, player.lap));
  player.progress = clampFinite(msg.progress, 0, 100000, player.progress);
  player.drift = Boolean(msg.drift);
  player.boost = Boolean(msg.boost);
  player.shield = Boolean(msg.shield);
  player.spinTimer = clampFinite(msg.spinTimer, 0, 10, 0);
  player.lastSeenAt = Date.now();
  player.disconnectedAt = null;
  room.lastActivityAt = player.lastSeenAt;

  return {
    id: player.id,
    x: player.x,
    y: player.y,
    angle: player.angle,
    speed: player.speed,
    lap: player.lap,
    progress: player.progress,
    drift: player.drift,
    boost: player.boost,
    shield: player.shield,
    spinTimer: player.spinTimer,
  };
}

export function recordRoomAttackEvent(
  room: RaceRoom,
  player: RacePlayerState,
  msg: Record<string, unknown>
): RaceAttackEvent | null {
  const rawType = String(msg.eventType || "").toUpperCase();
  if (!VALID_ATTACK_EVENTS.includes(rawType as (typeof VALID_ATTACK_EVENTS)[number])) {
    return null;
  }
  const event: RaceAttackEvent = {
    seq: ++room.eventSeq,
    senderId: player.id,
    senderName: player.name,
    eventType: rawType as "OIL" | "BOMB" | "ZAP",
    x: clampFinite(msg.x, -5000, 5000, 0),
    y: clampFinite(msg.y, -5000, 5000, 0),
    angle: clampFinite(msg.angle, -Math.PI * 100, Math.PI * 100, 0),
    createdAt: Date.now(),
  };
  room.events.push(event);
  if (room.events.length > 40) {
    room.events.splice(0, room.events.length - 40);
  }
  room.lastActivityAt = event.createdAt;
  return event;
}

export function recordPlayerFinish(
  room: RaceRoom,
  player: RacePlayerState,
  msg: Record<string, unknown>
) {
  if (!player.finished) {
    player.finished = true;
    player.finishTimeMs = Math.max(
      1000,
      Number(msg.finishTimeMs) || (room.startedAt ? Date.now() - room.startedAt : 60_000)
    );
    player.bestLapMs = msg.bestLapMs ? Number(msg.bestLapMs) : null;
    room.finishOrder.push(player.id);
    room.version += 1;
  }

  const allFinished = Array.from(room.players.values()).every((p) => p.finished);
  if (allFinished) {
    room.status = "FINISHED";
    room.version += 1;
  }

  room.lastActivityAt = Date.now();
  emitRoomPayload(room, { type: "room:state", room: serializeRaceRoom(room) });
}

export function cleanupStaleRooms() {
  const now = Date.now();
  const rooms = getRaceRoomsMap();
  rooms.forEach((room, code) => {
    // Drop players who disconnected past the grace period
    const stalePlayers: string[] = [];
    let anyOnline = false;
    room.players.forEach((p, pid) => {
      const wsExpired = p.disconnectedAt !== null && now - p.disconnectedAt > DISCONNECT_GRACE_MS;
      const httpExpired = p.disconnectedAt === null && now - p.lastSeenAt > DISCONNECT_GRACE_MS;
      if (wsExpired || httpExpired) stalePlayers.push(pid);
      else if (p.disconnectedAt === null) anyOnline = true;
    });
    for (const pid of stalePlayers) {
      room.players.delete(pid);
    }
    if (stalePlayers.length > 0 && room.players.size > 0) {
      if (!room.players.has(room.hostId)) {
        const nextHost = room.players.values().next().value;
        if (nextHost) {
          nextHost.isHost = true;
          nextHost.ready = true;
          room.hostId = nextHost.id;
        }
      }
      if (room.status === "LOBBY") reassignRoomSlots(room);
      room.version += 1;
      emitRoomPayload(room, { type: "room:state", room: serializeRaceRoom(room) });
    }

    const emptyNow = room.players.size === 0;
    const emptyTooLong = emptyNow && now - room.createdAt > EMPTY_ROOM_TTL_MS;
    const idleTooLong = !anyOnline && now - room.lastActivityAt > IDLE_ROOM_TTL_MS;
    if (emptyNow || emptyTooLong || idleTooLong) {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
      rooms.delete(code);
    }
  });
}
