import { NextRequest, NextResponse } from "next/server";
import {
  applyPlayerStateUpdate,
  createRaceRoom,
  emitRoomPayload,
  getRaceRoomsMap,
  joinRaceRoom,
  makeRaceId,
  normalizeRoomCode,
  recordPlayerFinish,
  recordRoomAttackEvent,
  removePlayerFromRoom,
  resetRoomToLobby,
  safeBuggyId,
  safeTrackId,
  sanitizeRacerName,
  serializeRaceRoom,
  serializeRoomPeers,
  startRoomCountdown,
} from "@/lib/race-room-store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const action = String(body.action || "");
  const clientId =
    typeof body.clientId === "string" && body.clientId.trim().length >= 4
      ? body.clientId.trim().slice(0, 24)
      : makeRaceId(10);

  if (action === "create") {
    const result = createRaceRoom({
      clientId,
      name: body.name,
      buggyId: body.buggyId,
      trackId: body.trackId,
      fillBots: body.fillBots !== false,
    });
    if (result.error || !result.room) {
      return NextResponse.json({ error: result.error || "Could not create room." }, { status: 400 });
    }
    return NextResponse.json({
      clientId,
      room: serializeRaceRoom(result.room),
      eventSeq: result.room.eventSeq,
    });
  }

  if (action === "join") {
    const result = joinRaceRoom({
      code: body.code,
      clientId,
      name: body.name,
      buggyId: body.buggyId,
    });
    if (result.error || !result.room) {
      return NextResponse.json({ error: result.error || "Could not join room." }, { status: 404 });
    }
    const serialized = serializeRaceRoom(result.room);
    emitRoomPayload(result.room, { type: "room:state", room: serialized }, clientId);
    return NextResponse.json({
      clientId,
      room: serialized,
      eventSeq: result.room.eventSeq,
    });
  }

  const code = normalizeRoomCode(body.code);
  const room = getRaceRoomsMap().get(code);
  if (!room) {
    return NextResponse.json({ error: "Room no longer exists." }, { status: 404 });
  }

  if (action === "leave") {
    removePlayerFromRoom(code, clientId);
    return NextResponse.json({ ok: true });
  }

  const player = room.players.get(clientId);
  if (!player) {
    return NextResponse.json({ error: "You are not in this room." }, { status: 403 });
  }
  player.lastSeenAt = Date.now();
  player.disconnectedAt = null;

  if (action === "config") {
    if (typeof body.buggyId === "string") player.buggyId = safeBuggyId(body.buggyId);
    if (typeof body.name === "string") player.name = sanitizeRacerName(body.name);
    if (player.isHost && room.status === "LOBBY") {
      if (typeof body.trackId === "string") room.trackId = safeTrackId(body.trackId);
      if (typeof body.fillBots === "boolean") room.fillBots = body.fillBots;
    }
    room.version += 1;
    const serialized = serializeRaceRoom(room);
    emitRoomPayload(room, { type: "room:state", room: serialized });
    return NextResponse.json({ room: serialized });
  }

  if (action === "ready" && room.status === "LOBBY") {
    player.ready = Boolean(body.ready);
    room.version += 1;
    const serialized = serializeRaceRoom(room);
    emitRoomPayload(room, { type: "room:state", room: serialized });
    return NextResponse.json({ room: serialized });
  }

  if (action === "start") {
    if (!player.isHost) {
      return NextResponse.json({ error: "Only the room host can start the race." }, { status: 403 });
    }
    if (room.status === "LOBBY" || room.status === "FINISHED") {
      startRoomCountdown(room);
    }
    return NextResponse.json({ room: serializeRaceRoom(room) });
  }

  if (action === "reset") {
    if (!player.isHost) {
      return NextResponse.json({ error: "Only the host can return to lobby." }, { status: 403 });
    }
    resetRoomToLobby(room);
    return NextResponse.json({ room: serializeRaceRoom(room) });
  }

  if (action === "attack" && room.status === "RACING") {
    const ev = recordRoomAttackEvent(room, player, body);
    if (ev) {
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
    }
    return NextResponse.json({ ok: Boolean(ev), eventSeq: room.eventSeq });
  }

  if (action === "finish" && room.status === "RACING") {
    recordPlayerFinish(room, player, body);
    return NextResponse.json({ room: serializeRaceRoom(room) });
  }

  if (action === "sync") {
    if (room.status === "RACING" && body.state && typeof body.state === "object") {
      const peer = applyPlayerStateUpdate(room, player, body.state as Record<string, unknown>);
      emitRoomPayload(room, { type: "race:peer", peer }, player.id);
    }
    const sinceSeq = Number(body.sinceSeq) || 0;
    const events = room.events.filter((e) => e.seq > sinceSeq && e.senderId !== player.id);
    return NextResponse.json({
      room: serializeRaceRoom(room),
      peers: room.status === "RACING" ? serializeRoomPeers(room, player.id) : [],
      events,
      eventSeq: room.eventSeq,
    });
  }

  return NextResponse.json({ error: "Unsupported race action." }, { status: 400 });
}
