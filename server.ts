import http from "http";
import type { IncomingMessage } from "http";
import type { Duplex } from "stream";
import next from "next";
import { WebSocketServer, WebSocket } from "ws";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

type TrackId = "palm-bay" | "volcano-drift" | "neon-pier";
type BuggyId = "sunburst" | "cobalt" | "coral" | "emerald";
type RoomStatus = "LOBBY" | "COUNTDOWN" | "RACING" | "FINISHED";

interface PlayerState {
  id: string;
  name: string;
  buggyId: BuggyId;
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
}

interface RaceRoom {
  code: string;
  hostId: string;
  trackId: TrackId;
  fillBots: boolean;
  laps: number;
  status: RoomStatus;
  players: Map<string, PlayerState>;
  sockets: Map<string, WebSocket>;
  finishOrder: string[];
  startedAt: number | null;
  countdownTimer: ReturnType<typeof setInterval> | null;
  createdAt: number;
  lastActivityAt: number;
}

const VALID_TRACKS: TrackId[] = ["palm-bay", "volcano-drift", "neon-pier"];
const VALID_BUGGIES: BuggyId[] = ["sunburst", "cobalt", "coral", "emerald"];
const VALID_ATTACK_EVENTS = ["OIL", "BOMB", "ZAP"];
const MAX_ROOMS = 200;
const rooms = new Map<string, RaceRoom>();
const clientMeta = new Map<
  WebSocket,
  {
    clientId: string;
    roomCode: string | null;
    lastUpdateAt: number;
    lastAttackAt: number;
    lastRoomCreateAt: number;
  }
>();

function clampFinite(raw: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function makeId(len = 8): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function makeRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = makeId(6);
    if (!rooms.has(code)) return code;
  }
  return makeId(7);
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== "string") return "Racer";
  const cleaned = raw.trim().slice(0, 18);
  return cleaned || "Racer";
}

function safeTrack(raw: unknown): TrackId {
  return VALID_TRACKS.includes(raw as TrackId) ? (raw as TrackId) : "palm-bay";
}

function safeBuggy(raw: unknown): BuggyId {
  return VALID_BUGGIES.includes(raw as BuggyId) ? (raw as BuggyId) : "sunburst";
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: RaceRoom, payload: Record<string, unknown>, excludeId?: string) {
  const encoded = JSON.stringify(payload);
  room.sockets.forEach((sock, pid) => {
    if (excludeId && pid === excludeId) return;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(encoded);
    }
  });
}

function serializeRoom(room: RaceRoom) {
  const players = Array.from(room.players.values())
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
    players,
    finishOrder: room.finishOrder,
  };
}

function reassignSlots(room: RaceRoom) {
  let idx = 0;
  room.players.forEach((player) => {
    player.slot = idx++;
  });
}

function leaveCurrentRoom(ws: WebSocket) {
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  room.players.delete(meta.clientId);
  room.sockets.delete(meta.clientId);

  if (room.players.size === 0) {
    if (room.countdownTimer) clearInterval(room.countdownTimer);
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === meta.clientId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      nextHost.isHost = true;
      nextHost.ready = true;
      room.hostId = nextHost.id;
    }
  }

  if (room.status === "LOBBY") {
    reassignSlots(room);
  }

  broadcastRoom(room, {
    type: "room:state",
    room: serializeRoom(room),
  });
}

function startCountdown(room: RaceRoom) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }

  room.status = "COUNTDOWN";
  room.finishOrder = [];
  room.startedAt = null;
  reassignSlots(room);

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

  let count = 3;
  broadcastRoom(room, {
    type: "race:countdown",
    count,
    room: serializeRoom(room),
  });

  room.countdownTimer = setInterval(() => {
    count -= 1;
    if (count > 0) {
      broadcastRoom(room, { type: "race:countdown", count });
      return;
    }

    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
    }

    room.status = "RACING";
    room.startedAt = Date.now();
    broadcastRoom(room, {
      type: "race:go",
      startedAt: room.startedAt,
      room: serializeRoom(room),
    });
  }, 900);
}

// Periodic stale room cleanup
setInterval(() => {
  const now = Date.now();
  rooms.forEach((room, code) => {
    const emptyTooLong = room.players.size === 0 && now - room.createdAt > 120_000;
    const idleTooLong = now - room.lastActivityAt > 30 * 60_000;
    if (emptyTooLong || idleTooLong) {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
      room.sockets.forEach((sock) => {
        const meta = clientMeta.get(sock);
        if (meta) meta.roomCode = null;
      });
      rooms.delete(code);
    }
  });
}, 60_000);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });

  wss.on("connection", (ws: WebSocket) => {
    const clientId = makeId(10);
    clientMeta.set(ws, {
      clientId,
      roomCode: null,
      lastUpdateAt: 0,
      lastAttackAt: 0,
      lastRoomCreateAt: 0,
    });
    sendJson(ws, { type: "session:welcome", clientId });

    ws.on("error", () => {
      leaveCurrentRoom(ws);
      clientMeta.delete(ws);
    });

    ws.on("message", (raw) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return;
      }
      const msg = parsed as Record<string, unknown>;

      const meta = clientMeta.get(ws);
      if (!meta) return;
      const now = Date.now();
      const type = String(msg.type || "");

      if (type === "room:create") {
        if (now - meta.lastRoomCreateAt < 1000) {
          sendJson(ws, {
            type: "room:error",
            error: "Please wait a moment before creating another room.",
          });
          return;
        }
        if (rooms.size >= MAX_ROOMS) {
          sendJson(ws, {
            type: "room:error",
            error: "Race servers are currently full. Please try again shortly.",
          });
          return;
        }
        meta.lastRoomCreateAt = now;
        leaveCurrentRoom(ws);
        const code = makeRoomCode();
        const player: PlayerState = {
          id: meta.clientId,
          name: sanitizeName(msg.name),
          buggyId: safeBuggy(msg.buggyId),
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
        };

        const room: RaceRoom = {
          code,
          hostId: meta.clientId,
          trackId: safeTrack(msg.trackId),
          fillBots: msg.fillBots !== false,
          laps: 3,
          status: "LOBBY",
          players: new Map([[meta.clientId, player]]),
          sockets: new Map([[meta.clientId, ws]]),
          finishOrder: [],
          startedAt: null,
          countdownTimer: null,
          createdAt: now,
          lastActivityAt: now,
        };

        rooms.set(code, room);
        meta.roomCode = code;

        sendJson(ws, {
          type: "room:joined",
          clientId: meta.clientId,
          room: serializeRoom(room),
        });
        return;
      }

      if (type === "room:join") {
        const code = String(msg.code || "")
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "");
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, {
            type: "room:error",
            error: `Room "${code}" was not found. Check the code or create a new room.`,
          });
          return;
        }

        if (room.status !== "LOBBY") {
          sendJson(ws, {
            type: "room:error",
            error: "This race has already started. Wait for the host to return to lobby.",
          });
          return;
        }

        if (room.players.size >= 6) {
          sendJson(ws, {
            type: "room:error",
            error: "Room is full (maximum 6 racers).",
          });
          return;
        }

        leaveCurrentRoom(ws);

        const player: PlayerState = {
          id: meta.clientId,
          name: sanitizeName(msg.name),
          buggyId: safeBuggy(msg.buggyId),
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
        };

        room.players.set(meta.clientId, player);
        room.sockets.set(meta.clientId, ws);
        meta.roomCode = code;

        sendJson(ws, {
          type: "room:joined",
          clientId: meta.clientId,
          room: serializeRoom(room),
        });
        broadcastRoom(
          room,
          { type: "room:state", room: serializeRoom(room) },
          meta.clientId
        );
        return;
      }

      if (type === "room:leave") {
        leaveCurrentRoom(ws);
        return;
      }

      if (!meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.clientId);
      if (!player) return;

      if (type === "room:config") {
        if (typeof msg.buggyId === "string") {
          player.buggyId = safeBuggy(msg.buggyId);
        }
        if (typeof msg.name === "string") {
          player.name = sanitizeName(msg.name);
        }
        if (player.isHost && room.status === "LOBBY") {
          if (typeof msg.trackId === "string") {
            room.trackId = safeTrack(msg.trackId);
          }
          if (typeof msg.fillBots === "boolean") {
            room.fillBots = msg.fillBots;
          }
        }
        broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
        return;
      }

      if (type === "room:ready" && room.status === "LOBBY") {
        player.ready = Boolean(msg.ready);
        broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
        return;
      }

      if (type === "race:start") {
        if (!player.isHost || room.status === "COUNTDOWN" || room.status === "RACING") return;
        startCountdown(room);
        return;
      }

      if (type === "race:reset") {
        if (!player.isHost) return;
        if (room.countdownTimer) {
          clearInterval(room.countdownTimer);
          room.countdownTimer = null;
        }
        room.status = "LOBBY";
        room.finishOrder = [];
        room.startedAt = null;
        reassignSlots(room);
        broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
        return;
      }

      room.lastActivityAt = now;

      if (type === "race:update" && room.status === "RACING") {
        if (now - meta.lastUpdateAt < 30) return;
        meta.lastUpdateAt = now;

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

        broadcastRoom(
          room,
          {
            type: "race:peer",
            peer: {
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
            },
          },
          player.id
        );
        return;
      }

      if (type === "race:attack" && room.status === "RACING") {
        if (now - meta.lastAttackAt < 600) return;
        const eventType = String(msg.eventType || "").toUpperCase();
        if (!VALID_ATTACK_EVENTS.includes(eventType)) return;
        meta.lastAttackAt = now;

        broadcastRoom(
          room,
          {
            type: "race:event",
            senderId: player.id,
            senderName: player.name,
            eventType,
            x: clampFinite(msg.x, -5000, 5000, 0),
            y: clampFinite(msg.y, -5000, 5000, 0),
            angle: clampFinite(msg.angle, -Math.PI * 100, Math.PI * 100, 0),
          },
          player.id
        );
        return;
      }

      if (type === "race:finish" && room.status === "RACING") {
        if (!player.finished) {
          player.finished = true;
          player.finishTimeMs = Math.max(
            1000,
            Number(msg.finishTimeMs) || (room.startedAt ? Date.now() - room.startedAt : 60_000)
          );
          player.bestLapMs = msg.bestLapMs ? Number(msg.bestLapMs) : null;
          room.finishOrder.push(player.id);
        }

        const allFinished = Array.from(room.players.values()).every((p) => p.finished);
        if (allFinished) {
          room.status = "FINISHED";
        }

        broadcastRoom(room, {
          type: "room:state",
          room: serializeRoom(room),
        });
      }
    });

    ws.on("close", () => {
      leaveCurrentRoom(ws);
      clientMeta.delete(ws);
    });
  });

  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const urlPath = (req.url || "").split("?")[0];
    if (urlPath === "/ws/race") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } else if (dev) {
      // Allow Next.js dev upgrades if any; destroy cleanly if unused
      return;
    } else {
      socket.destroy();
    }
  });

  server.listen(port, hostname, () => {
    console.log(`> CampusLoop ready on http://${hostname}:${port} (with /ws/race WebSocket server)`);
  });
});
