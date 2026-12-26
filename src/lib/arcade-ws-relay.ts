import crypto from "crypto";
import { WebSocket, WebSocketServer } from "ws";

export type ArcadeGameId = "maha-dangal" | "zameen-jung";

interface ArcadeMember {
  clientId: string;
  slot: number; // 0-based for maha-dangal (0=host,1=guest), 1-based for zameen-jung (1..6)
  name: string;
  hero: number;
  wins: number;
  isHost: boolean;
  ws: WebSocket | null;
  lastSeenAt: number;
  disconnectedAt: number | null;
}

interface ArcadeWsRoom {
  key: string; // `${game}:${code}`
  game: ArcadeGameId;
  code: string;
  hostClientId: string;
  status: "lobby" | "playing" | "over";
  bots: number;
  duration: number; // seconds: 60 | 120 | 300 | 600
  matchId: number;
  lastState: Record<string, unknown> | null;
  members: Map<string, ArcadeMember>;
  createdAt: number;
  updatedAt: number;
}

interface SocketMeta {
  clientId: string;
  roomKey: string | null;
  game: ArcadeGameId | null;
  isAlive: boolean;
}

const ROOM_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_ROOMS = 300;
const DISCONNECT_GRACE_MS = 10 * 60 * 1000; // 10 min grace for mobile background / network blips
const IDLE_TTL_MS = 60 * 60 * 1000; // 60 min (1 hour) minimum idle room lifetime
const ALLOWED_DURATIONS = [60, 120, 300, 600] as const;
const DEFAULT_DURATION_SEC = 120;
const MAX_PLAYERS: Record<ArcadeGameId, number> = {
  "maha-dangal": 2,
  "zameen-jung": 6,
};

declare global {
  // eslint-disable-next-line no-var
  var __hiveWsArcadeRooms: Map<string, ArcadeWsRoom> | undefined;
}

function getRooms(): Map<string, ArcadeWsRoom> {
  if (!globalThis.__hiveWsArcadeRooms) {
    globalThis.__hiveWsArcadeRooms = new Map<string, ArcadeWsRoom>();
  }
  return globalThis.__hiveWsArcadeRooms;
}

function sanitizeGame(raw: unknown): ArcadeGameId | null {
  if (raw === "maha-dangal" || raw === "zameen-jung") return raw;
  return null;
}

function sanitizeName(raw: unknown): string {
  return (
    String(raw ?? "")
      .replace(/[<>&"'`]/g, "")
      .trim()
      .slice(0, 12) || "Player"
  );
}

function sanitizeHero(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(3, Math.trunc(n)));
}

function sanitizeDuration(raw: unknown): number {
  const n = Number(raw);
  if (ALLOWED_DURATIONS.includes(n as (typeof ALLOWED_DURATIONS)[number])) return n;
  return DEFAULT_DURATION_SEC;
}

function sanitizeCode(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
}

function sanitizeClientId(raw: unknown): string {
  const clean = String(raw ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 48);
  return clean.length >= 6 ? clean : crypto.randomBytes(10).toString("hex");
}

function makeCode(game: ArcadeGameId): string {
  const rooms = getRooms();
  for (let i = 0; i < 60; i++) {
    let code = "";
    for (let j = 0; j < 4; j++) {
      code += ROOM_ABC[Math.floor(Math.random() * ROOM_ABC.length)];
    }
    if (!rooms.has(`${game}:${code}`)) return code;
  }
  return crypto.randomBytes(2).toString("hex").toUpperCase();
}

function send(ws: WebSocket | null | undefined, payload: Record<string, unknown>) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore transient write error; close handler manages grace window
  }
}

function broadcast(room: ArcadeWsRoom, payload: Record<string, unknown>, excludeClientId?: string) {
  const encoded = JSON.stringify(payload);
  room.members.forEach((m) => {
    if (excludeClientId && m.clientId === excludeClientId) return;
    if (m.ws && m.ws.readyState === WebSocket.OPEN) {
      try {
        m.ws.send(encoded);
      } catch {
        // Ignore transient write error
      }
    }
  });
}

function serializeLobby(room: ArcadeWsRoom) {
  const list: Array<{ id: number; name: string; hero: number; wins: number; isHost: boolean; online: boolean }> = [];
  room.members.forEach((m) => {
    list.push({
      id: m.slot,
      name: m.name,
      hero: m.hero,
      wins: m.wins,
      isHost: m.isHost,
      online: m.disconnectedAt === null,
    });
  });
  list.sort((a, b) => a.id - b.id);
  return list;
}

function sendLobbyUpdate(room: ArcadeWsRoom) {
  const members = serializeLobby(room);
  const host = room.members.get(room.hostClientId) || null;
  broadcast(room, {
    t: "lobby",
    code: room.code,
    status: room.status,
    bots: room.bots,
    duration: room.duration,
    members,
    host: host ? { id: host.slot, name: host.name, hero: host.hero } : null,
  });
}

function findNextSlot(room: ArcadeWsRoom): number | null {
  const max = MAX_PLAYERS[room.game];
  if (room.game === "maha-dangal") {
    for (let s = 0; s < max; s++) {
      let taken = false;
      room.members.forEach((m) => {
        if (m.slot === s) taken = true;
      });
      if (!taken) return s;
    }
    return null;
  }
  // zameen-jung uses 1..6 IDs
  for (let s = 1; s <= max; s++) {
    let taken = false;
    room.members.forEach((m) => {
      if (m.slot === s) taken = true;
    });
    if (!taken) return s;
  }
  return null;
}

function removeMemberFromRoom(room: ArcadeWsRoom, clientId: string, _reason: string) {
  const member = room.members.get(clientId);
  if (!member) return;
  const rooms = getRooms();

  const wasHost = member.isHost;
  const oldSlot = member.slot;
  const oldName = member.name;
  room.members.delete(clientId);
  room.updatedAt = Date.now();

  // Only delete the room once EVERYONE has left
  if (room.members.size === 0) {
    rooms.delete(room.key);
    return;
  }

  if (room.game === "maha-dangal" && (room.status === "playing" || room.status === "over")) {
    room.status = "lobby";
    room.lastState = null;
  }

  // Promote remaining player as host so the room stays open seamlessly
  if (wasHost) {
    let nextHost: ArcadeMember | null = null;
    room.members.forEach((m) => {
      if (!nextHost) nextHost = m;
      else if (m.disconnectedAt === null && nextHost.disconnectedAt !== null) nextHost = m;
      else if ((m.disconnectedAt === null) === (nextHost.disconnectedAt === null) && m.slot < nextHost.slot) {
        nextHost = m;
      }
    });
    if (nextHost) {
      const nh = nextHost as ArcadeMember;
      nh.isHost = true;
      room.hostClientId = nh.clientId;
      if (room.game === "maha-dangal") {
        nh.slot = 0;
        room.status = "lobby";
        room.lastState = null;
      }
      send(nh.ws, {
        t: "host_changed",
        slot: nh.slot,
        isHost: true,
        code: room.code,
        duration: room.duration,
        members: serializeLobby(room),
      });
    }
  }

  broadcast(room, { t: "peer_left", id: oldSlot, name: oldName });
  sendLobbyUpdate(room);
}

export function createArcadeWebSocketServer(): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 65536 });
  const metaMap = new Map<WebSocket, SocketMeta>();

  function detach(ws: WebSocket, explicitLeave: boolean) {
    const meta = metaMap.get(ws);
    if (!meta || !meta.roomKey) return;
    const room = getRooms().get(meta.roomKey);
    const prevKey = meta.roomKey;
    meta.roomKey = null;
    if (!room) return;

    const member = room.members.get(meta.clientId);
    if (!member) return;
    // Ignore stale socket closing after a newer reconnect already replaced it
    if (member.ws && member.ws !== ws) return;

    member.ws = null;
    if (explicitLeave) {
      removeMemberFromRoom(room, meta.clientId, "Host chala gaya, room band ho gaya.");
      return;
    }

    member.disconnectedAt = Date.now();
    room.updatedAt = Date.now();
    // Keep room alive during grace period so phone blinks/rotations never kick players
    if (getRooms().has(prevKey)) {
      sendLobbyUpdate(room);
    }
  }

  // Heartbeat + grace-window expiry cleanup
  const interval = setInterval(() => {
    const now = Date.now();
    wss.clients.forEach((sock) => {
      const meta = metaMap.get(sock);
      if (!meta) return;
      if (!meta.isAlive) {
        try {
          sock.terminate();
        } catch {}
        return;
      }
      meta.isAlive = false;
      try {
        sock.ping();
      } catch {}
    });

    const rooms = getRooms();
    rooms.forEach((room, key) => {
      const toRemove: string[] = [];
      let anyOnline = false;
      room.members.forEach((m) => {
        if (m.disconnectedAt === null) {
          anyOnline = true;
        } else if (now - m.disconnectedAt > DISCONNECT_GRACE_MS) {
          toRemove.push(m.clientId);
        }
      });
      for (const cid of toRemove) {
        if (!rooms.has(key)) break;
        removeMemberFromRoom(room, cid, "Connection toot gaya.");
      }
      if (!rooms.has(key)) return;
      // Keep room open for at least 1 hour, and never close while anyone is online
      if (room.members.size === 0 || (!anyOnline && now - room.updatedAt > IDLE_TTL_MS)) {
        broadcast(room, { t: "closed", msg: "Room 1 ghante se khaali tha, isliye band ho gaya." });
        rooms.delete(key);
      }
    });
  }, 8000);

  wss.on("close", () => clearInterval(interval));

  wss.on("connection", (ws: WebSocket) => {
    const initialMeta: SocketMeta = {
      clientId: crypto.randomBytes(10).toString("hex"),
      roomKey: null,
      game: null,
      isAlive: true,
    };
    metaMap.set(ws, initialMeta);
    send(ws, { t: "welcome", clientId: initialMeta.clientId });

    ws.on("pong", () => {
      const m = metaMap.get(ws);
      if (m) m.isAlive = true;
    });

    ws.on("error", () => {
      detach(ws, false);
      metaMap.delete(ws);
    });

    ws.on("close", () => {
      detach(ws, false);
      metaMap.delete(ws);
    });

    ws.on("message", (raw) => {
      let msg: Record<string, unknown>;
      try {
        const parsed = JSON.parse(String(raw));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const meta = metaMap.get(ws);
      if (!meta) return;
      meta.isAlive = true;
      const now = Date.now();
      const t = String(msg.t || "");

      // Heartbeat ping from browser
      if (t === "ping") {
        send(ws, { t: "pong" });
        if (meta.roomKey) {
          const r = getRooms().get(meta.roomKey);
          const me = r?.members.get(meta.clientId);
          if (r && me) {
            me.lastSeenAt = now;
            me.disconnectedAt = null;
            r.updatedAt = now;
          }
        }
        return;
      }

      // Restore stable clientId and seamlessly reattach to an existing room
      if (t === "hello") {
        meta.clientId = sanitizeClientId(msg.clientId);
        const game = sanitizeGame(msg.game);
        if (game) meta.game = game;
        const code = sanitizeCode(msg.code);
        if (game && code.length === 4) {
          const room = getRooms().get(`${game}:${code}`);
          const existing = room?.members.get(meta.clientId);
          if (room && existing) {
            existing.ws = ws;
            existing.lastSeenAt = now;
            existing.disconnectedAt = null;
            meta.roomKey = room.key;
            room.updatedAt = now;
            send(ws, {
              t: "rejoined",
              code: room.code,
              clientId: meta.clientId,
              slot: existing.slot,
              isHost: existing.isHost,
              status: room.status,
              bots: room.bots,
              duration: room.duration,
              members: serializeLobby(room),
              state: room.lastState,
            });
            sendLobbyUpdate(room);
            return;
          }
          send(ws, { t: "closed", msg: "Room band ho gaya. Naya room banao." });
          return;
        }
        send(ws, { t: "welcome", clientId: meta.clientId });
        return;
      }

      if (t === "create") {
        const game = sanitizeGame(msg.game);
        if (!game) {
          send(ws, { t: "err", msg: "Invalid game." });
          return;
        }
        detach(ws, true);
        if (msg.clientId) meta.clientId = sanitizeClientId(msg.clientId);
        meta.game = game;

        const rooms = getRooms();
        if (rooms.size >= MAX_ROOMS) {
          let oldestKey: string | null = null;
          let oldestTs = Infinity;
          rooms.forEach((r, k) => {
            if (r.updatedAt < oldestTs) {
              oldestTs = r.updatedAt;
              oldestKey = k;
            }
          });
          if (oldestKey) rooms.delete(oldestKey);
        }

        const code = makeCode(game);
        const key = `${game}:${code}`;
        const hostSlot = game === "maha-dangal" ? 0 : 1;
        const room: ArcadeWsRoom = {
          key,
          game,
          code,
          hostClientId: meta.clientId,
          status: "lobby",
          bots: 0,
          duration: sanitizeDuration(msg.duration),
          matchId: 0,
          lastState: null,
          members: new Map(),
          createdAt: now,
          updatedAt: now,
        };
        room.members.set(meta.clientId, {
          clientId: meta.clientId,
          slot: hostSlot,
          name: sanitizeName(msg.name),
          hero: sanitizeHero(msg.hero),
          wins: 0,
          isHost: true,
          ws,
          lastSeenAt: now,
          disconnectedAt: null,
        });
        rooms.set(key, room);
        meta.roomKey = key;

        send(ws, {
          t: "created",
          code,
          clientId: meta.clientId,
          slot: hostSlot,
          isHost: true,
          bots: room.bots,
          duration: room.duration,
          members: serializeLobby(room),
        });
        return;
      }

      if (t === "join") {
        const game = sanitizeGame(msg.game);
        const code = sanitizeCode(msg.code);
        if (!game || code.length !== 4) {
          send(ws, { t: "err", msg: "4 letter ka room code daalo." });
          return;
        }
        const room = getRooms().get(`${game}:${code}`);
        if (!room) {
          send(ws, { t: "err", msg: "Ye room nahi mila. Code check karo." });
          return;
        }
        if (msg.clientId) meta.clientId = sanitizeClientId(msg.clientId);
        meta.game = game;

        // Rejoin if this exact clientId is already inside the room
        const existing = room.members.get(meta.clientId);
        if (existing) {
          if (meta.roomKey && meta.roomKey !== room.key) detach(ws, true);
          existing.ws = ws;
          existing.name = sanitizeName(msg.name || existing.name);
          existing.hero = sanitizeHero(msg.hero ?? existing.hero);
          existing.lastSeenAt = now;
          existing.disconnectedAt = null;
          meta.roomKey = room.key;
          room.updatedAt = now;
          send(ws, {
            t: "joined",
            code: room.code,
            clientId: meta.clientId,
            slot: existing.slot,
            isHost: existing.isHost,
            status: room.status,
            bots: room.bots,
            duration: room.duration,
            members: serializeLobby(room),
            state: room.lastState,
          });
          sendLobbyUpdate(room);
          return;
        }

        const slot = findNextSlot(room);
        if (slot === null) {
          send(
            ws,
            {
              t: "err",
              msg:
                game === "maha-dangal"
                  ? "Is room mein pehle se ladai chal rahi hai."
                  : `Room full hai (max ${MAX_PLAYERS[game]}).`,
            }
          );
          return;
        }

        if (meta.roomKey && meta.roomKey !== room.key) detach(ws, true);
        room.members.set(meta.clientId, {
          clientId: meta.clientId,
          slot,
          name: sanitizeName(msg.name),
          hero: sanitizeHero(msg.hero),
          wins: 0,
          isHost: false,
          ws,
          lastSeenAt: now,
          disconnectedAt: null,
        });
        meta.roomKey = room.key;
        room.updatedAt = now;

        send(ws, {
          t: "joined",
          code: room.code,
          clientId: meta.clientId,
          slot,
          isHost: false,
          status: room.status,
          bots: room.bots,
          duration: room.duration,
          members: serializeLobby(room),
          state: room.lastState,
        });
        sendLobbyUpdate(room);
        return;
      }

      if (t === "leave") {
        detach(ws, true);
        return;
      }

      if (!meta.roomKey) return;
      const room = getRooms().get(meta.roomKey);
      if (!room) {
        meta.roomKey = null;
        send(ws, { t: "closed", msg: "Room band ho gaya." });
        return;
      }
      const member = room.members.get(meta.clientId);
      if (!member) return;
      member.lastSeenAt = now;
      member.disconnectedAt = null;
      room.updatedAt = now;

      if (t === "profile") {
        if (typeof msg.name === "string") member.name = sanitizeName(msg.name);
        if (msg.hero !== undefined) member.hero = sanitizeHero(msg.hero);
        sendLobbyUpdate(room);
        return;
      }

      if (t === "bots" && member.isHost) {
        const maxBots = Math.max(0, MAX_PLAYERS[room.game] - room.members.size);
        const requested = Number(msg.bots);
        room.bots = Number.isFinite(requested) ? Math.max(0, Math.min(maxBots, Math.trunc(requested))) : 0;
        sendLobbyUpdate(room);
        return;
      }

      if (t === "duration" && member.isHost) {
        room.duration = sanitizeDuration(msg.sec);
        sendLobbyUpdate(room);
        return;
      }

      if (t === "lobby" && member.isHost) {
        room.status = "lobby";
        room.lastState = null;
        sendLobbyUpdate(room);
        return;
      }

      // Guest -> Host instant real-time input relay
      if (t === "in") {
        const host = room.members.get(room.hostClientId);
        if (!host || host.clientId === member.clientId) return;
        send(host.ws, {
          t: "in",
          id: member.slot,
          h: Number(msg.h) || 0,
          p: Number(msg.p) || 0,
          d: msg.d,
          e: msg.e,
        });
        return;
      }

      // Host -> All guests instant real-time snapshot relay
      if (t === "s" && member.isHost) {
        const snap = msg.s;
        if (!snap || typeof snap !== "object" || Array.isArray(snap)) return;
        const snapObj = snap as Record<string, unknown>;
        room.lastState = snapObj;
        const phase = String(snapObj.phase ?? "");
        room.status = phase === "over" ? "over" : "playing";
        broadcast(room, { t: "s", s: snapObj }, member.clientId);
        return;
      }

      // Host updates wins inside the persistent room
      if (t === "wins" && member.isHost && Array.isArray(msg.list)) {
        for (const entry of msg.list) {
          if (entry && typeof entry === "object") {
            const e = entry as Record<string, unknown>;
            const id = Number(e.id);
            const wins = Number(e.wins);
            if (Number.isFinite(id) && Number.isFinite(wins)) {
              room.members.forEach((m) => {
                if (m.slot === id) m.wins = Math.max(0, Math.trunc(wins));
              });
            }
          }
        }
        sendLobbyUpdate(room);
      }
    });
  });

  return wss;
}
