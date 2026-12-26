import http from "http";
import type { IncomingMessage } from "http";
import type { Duplex } from "stream";
import next from "next";
import { WebSocketServer, WebSocket } from "ws";
import {
  RaceRoom,
  applyPlayerStateUpdate,
  createRaceRoom,
  emitRoomPayload,
  getRaceRoomsMap,
  joinRaceRoom,
  makeRaceId,
  markPlayerDisconnected,
  recordPlayerFinish,
  recordRoomAttackEvent,
  registerRaceBroadcastHook,
  removePlayerFromRoom,
  resetRoomToLobby,
  safeBuggyId,
  safeTrackId,
  sanitizeRacerName,
  serializeRaceRoom,
  startRoomCountdown,
} from "./src/lib/race-room-store";
import { createArcadeWebSocketServer } from "./src/lib/arcade-ws-relay";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

interface ClientMeta {
  clientId: string;
  roomCode: string | null;
  lastUpdateAt: number;
  lastAttackAt: number;
  lastRoomCreateAt: number;
  isAlive: boolean;
}

const clientMeta = new Map<WebSocket, ClientMeta>();
const roomSockets = new Map<string, Map<string, WebSocket>>();

function getRoomSocketMap(code: string): Map<string, WebSocket> {
  let map = roomSockets.get(code);
  if (!map) {
    map = new Map<string, WebSocket>();
    roomSockets.set(code, map);
  }
  return map;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore transient send error; close handler will clean up
    }
  }
}

function broadcastRoomWs(
  room: RaceRoom,
  payload: Record<string, unknown>,
  excludeId?: string
) {
  const map = roomSockets.get(room.code);
  if (!map || map.size === 0) return;
  const encoded = JSON.stringify(payload);
  map.forEach((sock, pid) => {
    if (excludeId && pid === excludeId) return;
    if (sock.readyState === WebSocket.OPEN) {
      try {
        sock.send(encoded);
      } catch {
        // Ignore send errors
      }
    }
  });
}

// Wire shared room store broadcasts to connected WebSocket clients
registerRaceBroadcastHook((room, payload, excludeId) => {
  broadcastRoomWs(room, payload, excludeId);
});

function detachSocketFromRoom(ws: WebSocket, explicitLeave: boolean) {
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const code = meta.roomCode;
  meta.roomCode = null;

  const map = roomSockets.get(code);
  if (map) {
    if (map.get(meta.clientId) === ws) {
      map.delete(meta.clientId);
    }
    if (map.size === 0) {
      roomSockets.delete(code);
    }
  }

  if (explicitLeave) {
    removePlayerFromRoom(code, meta.clientId);
  } else {
    // Allow brief reconnects (screen rotation, tab switch, mobile proxy blip)
    markPlayerDisconnected(code, meta.clientId);
  }
}

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 16384 });
  const arcadeWss = createArcadeWebSocketServer();

  // Heartbeat keepalive prevents proxies from killing idle race lobby sockets
  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((sock) => {
      const meta = clientMeta.get(sock);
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
  }, 10_000);

  wss.on("close", () => clearInterval(heartbeatInterval));

  wss.on("connection", (ws: WebSocket) => {
    const clientId = makeRaceId(10);
    clientMeta.set(ws, {
      clientId,
      roomCode: null,
      lastUpdateAt: 0,
      lastAttackAt: 0,
      lastRoomCreateAt: 0,
      isAlive: true,
    });
    sendJson(ws, { type: "session:welcome", clientId });

    ws.on("pong", () => {
      const meta = clientMeta.get(ws);
      if (meta) meta.isAlive = true;
    });

    ws.on("error", () => {
      detachSocketFromRoom(ws, false);
      clientMeta.delete(ws);
    });

    ws.on("message", (raw) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      const msg = parsed as Record<string, unknown>;
      const meta = clientMeta.get(ws);
      if (!meta) return;
      meta.isAlive = true;

      const now = Date.now();
      const type = String(msg.type || "");

      // Allow client to resume its stable ID (and active room) across reconnects
      if (type === "session:hello" && typeof msg.clientId === "string" && msg.clientId.trim().length >= 6) {
        const requested = msg.clientId.trim().slice(0, 24);
        meta.clientId = requested;
        sendJson(ws, { type: "session:welcome", clientId: meta.clientId });

        const reqCode =
          typeof msg.roomCode === "string"
            ? msg.roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "")
            : "";
        if (reqCode) {
          const activeRoom = getRaceRoomsMap().get(reqCode);
          const existingPlayer = activeRoom?.players.get(meta.clientId);
          if (activeRoom && existingPlayer) {
            meta.roomCode = activeRoom.code;
            existingPlayer.lastSeenAt = now;
            existingPlayer.disconnectedAt = null;
            getRoomSocketMap(activeRoom.code).set(meta.clientId, ws);
            const serialized = serializeRaceRoom(activeRoom);
            sendJson(ws, { type: "room:state", room: serialized });
            if (activeRoom.status === "COUNTDOWN") {
              sendJson(ws, {
                type: "race:countdown",
                count: Math.max(1, activeRoom.countdownCount),
                room: serialized,
              });
            } else if (activeRoom.status === "RACING") {
              sendJson(ws, {
                type: "race:go",
                startedAt: activeRoom.startedAt ?? now,
                room: serialized,
              });
            }
          }
        }
        return;
      }

      if (type === "room:create") {
        if (now - meta.lastRoomCreateAt < 300) {
          sendJson(ws, {
            type: "room:error",
            error: "Creating room — please wait a split second.",
          });
          return;
        }
        meta.lastRoomCreateAt = now;
        detachSocketFromRoom(ws, true);

        const result = createRaceRoom({
          clientId: meta.clientId,
          name: msg.name,
          buggyId: msg.buggyId,
          trackId: msg.trackId,
          fillBots: msg.fillBots !== false,
        });

        if (result.error || !result.room) {
          sendJson(ws, { type: "room:error", error: result.error || "Could not create room." });
          return;
        }

        const room = result.room;
        meta.roomCode = room.code;
        getRoomSocketMap(room.code).set(meta.clientId, ws);

        sendJson(ws, {
          type: "room:joined",
          clientId: meta.clientId,
          room: serializeRaceRoom(room),
        });
        return;
      }

      if (type === "room:join") {
        const result = joinRaceRoom({
          code: msg.code,
          clientId: meta.clientId,
          name: msg.name,
          buggyId: msg.buggyId,
        });

        if (result.error || !result.room) {
          sendJson(ws, { type: "room:error", error: result.error || "Could not join room." });
          return;
        }

        const room = result.room;
        if (meta.roomCode && meta.roomCode !== room.code) {
          detachSocketFromRoom(ws, true);
        }
        meta.roomCode = room.code;
        getRoomSocketMap(room.code).set(meta.clientId, ws);

        const serialized = serializeRaceRoom(room);
        sendJson(ws, {
          type: "room:joined",
          clientId: meta.clientId,
          room: serialized,
        });
        if (room.status === "COUNTDOWN") {
          sendJson(ws, {
            type: "race:countdown",
            count: Math.max(1, room.countdownCount),
            room: serialized,
          });
        } else if (room.status === "RACING") {
          sendJson(ws, {
            type: "race:go",
            startedAt: room.startedAt ?? now,
            room: serialized,
          });
        }
        emitRoomPayload(room, { type: "room:state", room: serialized }, meta.clientId);
        return;
      }

      if (type === "room:leave") {
        detachSocketFromRoom(ws, true);
        return;
      }

      if (!meta.roomCode) return;
      const room = getRaceRoomsMap().get(meta.roomCode);
      if (!room) {
        meta.roomCode = null;
        return;
      }
      const player = room.players.get(meta.clientId);
      if (!player) return;

      player.lastSeenAt = now;
      player.disconnectedAt = null;

      if (type === "room:config") {
        if (typeof msg.buggyId === "string") player.buggyId = safeBuggyId(msg.buggyId);
        if (typeof msg.name === "string") player.name = sanitizeRacerName(msg.name);
        if (player.isHost && room.status === "LOBBY") {
          if (typeof msg.trackId === "string") room.trackId = safeTrackId(msg.trackId);
          if (typeof msg.fillBots === "boolean") room.fillBots = msg.fillBots;
        }
        room.version += 1;
        emitRoomPayload(room, { type: "room:state", room: serializeRaceRoom(room) });
        return;
      }

      if (type === "room:ready" && room.status === "LOBBY") {
        player.ready = Boolean(msg.ready);
        room.version += 1;
        emitRoomPayload(room, { type: "room:state", room: serializeRaceRoom(room) });
        return;
      }

      if (type === "race:start") {
        if (!player.isHost) return;
        if (room.status === "COUNTDOWN") {
          emitRoomPayload(room, {
            type: "race:countdown",
            count: Math.max(1, room.countdownCount),
            room: serializeRaceRoom(room),
          });
          return;
        }
        if (room.status === "RACING") {
          emitRoomPayload(room, {
            type: "race:go",
            startedAt: room.startedAt ?? now,
            room: serializeRaceRoom(room),
          });
          return;
        }
        startRoomCountdown(room);
        return;
      }

      if (type === "race:reset") {
        if (!player.isHost) return;
        resetRoomToLobby(room);
        return;
      }

      if (type === "race:update" && room.status === "RACING") {
        if (now - meta.lastUpdateAt < 30) return;
        meta.lastUpdateAt = now;
        const peer = applyPlayerStateUpdate(room, player, msg);
        emitRoomPayload(room, { type: "race:peer", peer }, player.id);
        return;
      }

      if (type === "race:attack" && room.status === "RACING") {
        if (now - meta.lastAttackAt < 500) return;
        const ev = recordRoomAttackEvent(room, player, msg);
        if (!ev) return;
        meta.lastAttackAt = now;
        emitRoomPayload(
          room,
          {
            type: "race:event",
            senderId: ev.senderId,
            senderName: ev.senderName,
            eventType: ev.eventType,
            x: ev.x,
            y: ev.y,
            angle: ev.angle,
          },
          player.id
        );
        return;
      }

      if (type === "race:finish" && room.status === "RACING") {
        recordPlayerFinish(room, player, msg);
      }
    });

    ws.on("close", () => {
      detachSocketFromRoom(ws, false);
      clientMeta.delete(ws);
    });
  });

  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const urlPath = (req.url || "").split("?")[0].replace(/\/+$/, "");
    if (urlPath === "/ws/race") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } else if (urlPath === "/ws/arcade") {
      arcadeWss.handleUpgrade(req, socket, head, (ws) => {
        arcadeWss.emit("connection", ws, req);
      });
    } else if (dev) {
      return;
    } else {
      socket.destroy();
    }
  });

  server.listen(port, hostname, () => {
    console.log(`> Hive ready on http://${hostname}:${port} (with /ws/race + /ws/arcade WebSockets)`);
  });
});
