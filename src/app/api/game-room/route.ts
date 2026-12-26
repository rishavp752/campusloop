import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PlayerSlot {
  clientId: string;
  name: string;
  hero: number;
  lastSeen: number;
}

interface RoomEvent {
  evId: number;
  [key: string]: unknown;
}

interface ArcadeRoom {
  code: string;
  host: PlayerSlot;
  guest: PlayerSlot | null;
  status: "lobby" | "playing" | "over";
  state: Record<string, unknown> | null;
  stateSeq: number;
  matchId: number;
  events: RoomEvent[];
  nextEvId: number;
  guestHeld: number;
  guestPress: number;
  guestInSeq: number;
  createdAt: number;
  updatedAt: number;
}

const ROOM_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_ROOMS = 250;
const ROOM_IDLE_TTL_MS = 20 * 60 * 1000;
const GUEST_TIMEOUT_MS = 18 * 1000;
const HOST_TIMEOUT_MS = 22 * 1000;
const MAX_EVENTS = 80;
const PRESS_MASK = 8 | 16 | 32 | 64 | 128 | 256; // jump, punch, kick, dash, spec, ulti
const HOLD_MASK = 1 | 2 | 4; // left, right, block

declare global {
  // eslint-disable-next-line no-var
  var __hiveArcadeRooms: Map<string, ArcadeRoom> | undefined;
  // eslint-disable-next-line no-var
  var __hiveArcadeCleanupAt: number | undefined;
}

function getStore(): Map<string, ArcadeRoom> {
  if (!globalThis.__hiveArcadeRooms) {
    globalThis.__hiveArcadeRooms = new Map<string, ArcadeRoom>();
  }
  const store = globalThis.__hiveArcadeRooms;
  const now = Date.now();
  if (!globalThis.__hiveArcadeCleanupAt || now - globalThis.__hiveArcadeCleanupAt > 30_000) {
    globalThis.__hiveArcadeCleanupAt = now;
    store.forEach((room, code) => {
      if (now - room.updatedAt > ROOM_IDLE_TTL_MS || now - room.host.lastSeen > HOST_TIMEOUT_MS * 4) {
        store.delete(code);
        return;
      }
      if (room.guest && now - room.guest.lastSeen > GUEST_TIMEOUT_MS) {
        room.guest = null;
        room.guestHeld = 0;
        room.guestPress = 0;
        room.guestInSeq = 0;
        if (room.status === "playing") {
          room.status = "lobby";
          room.state = null;
          room.events = [];
        }
      }
    });
  }
  return store;
}

function sanitizeName(raw: unknown): string {
  return String(raw ?? "")
    .replace(/[<>&"'`]/g, "")
    .trim()
    .slice(0, 10) || "Yodha";
}

function sanitizeHero(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(3, Math.trunc(n)));
}

function sanitizeCode(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
}

function sanitizeClientId(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 48);
}

function genCode(store: Map<string, ArcadeRoom>): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += ROOM_ABC[Math.floor(Math.random() * ROOM_ABC.length)];
    }
    if (!store.has(code)) return code;
  }
  return crypto.randomBytes(2).toString("hex").toUpperCase();
}

function genClientId(): string {
  return crypto.randomBytes(12).toString("hex");
}

function publicPlayer(slot: PlayerSlot | null) {
  if (!slot) return null;
  return { n: slot.name, h: slot.hero };
}

function expireStaleGuest(room: ArcadeRoom, now: number): void {
  if (room.guest && now - room.guest.lastSeen > GUEST_TIMEOUT_MS) {
    room.guest = null;
    room.guestHeld = 0;
    room.guestPress = 0;
    room.guestInSeq = 0;
    if (room.status === "playing") {
      room.status = "lobby";
      room.state = null;
      room.events = [];
    }
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const rawText = await req.text();
    if (rawText.length > 64_000) {
      return NextResponse.json({ ok: false, error: "Payload too large." }, { status: 413 });
    }
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const store = getStore();
  const action = String(body.action ?? "");
  const now = Date.now();

  if (action === "create") {
    if (store.size >= MAX_ROOMS) {
      // Evict oldest idle room
      let oldestKey: string | null = null;
      let oldestTs = Infinity;
      store.forEach((r, k) => {
        if (r.updatedAt < oldestTs) {
          oldestTs = r.updatedAt;
          oldestKey = k;
        }
      });
      if (oldestKey) store.delete(oldestKey);
    }

    const code = genCode(store);
    const clientId = sanitizeClientId(body.clientId) || genClientId();
    const room: ArcadeRoom = {
      code,
      host: {
        clientId,
        name: sanitizeName(body.name),
        hero: sanitizeHero(body.hero),
        lastSeen: now,
      },
      guest: null,
      status: "lobby",
      state: null,
      stateSeq: 0,
      matchId: 0,
      events: [],
      nextEvId: 1,
      guestHeld: 0,
      guestPress: 0,
      guestInSeq: 0,
      createdAt: now,
      updatedAt: now,
    };
    store.set(code, room);

    return NextResponse.json(
      {
        ok: true,
        code,
        clientId,
        status: room.status,
        host: publicPlayer(room.host),
        foe: null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (action === "join") {
    const code = sanitizeCode(body.code);
    if (code.length !== 4) {
      return NextResponse.json(
        { ok: false, error: "4 letter ka room code daalo." },
        { status: 400 }
      );
    }
    const room = store.get(code);
    if (!room || now - room.host.lastSeen > HOST_TIMEOUT_MS * 2) {
      if (room && now - room.host.lastSeen > HOST_TIMEOUT_MS * 2) {
        store.delete(code);
      }
      return NextResponse.json(
        { ok: false, error: "Ye room nahi mila. Code check karo." },
        { status: 404 }
      );
    }

    expireStaleGuest(room, now);
    const incomingId = sanitizeClientId(body.clientId) || genClientId();

    if (room.guest && room.guest.clientId !== incomingId) {
      return NextResponse.json(
        { ok: false, error: "Is room mein pehle se ladai chal rahi hai." },
        { status: 409 }
      );
    }

    room.guest = {
      clientId: incomingId,
      name: sanitizeName(body.name),
      hero: sanitizeHero(body.hero),
      lastSeen: now,
    };
    room.guestHeld = 0;
    room.guestPress = 0;
    room.guestInSeq = 0;
    room.updatedAt = now;

    return NextResponse.json(
      {
        ok: true,
        code,
        clientId: incomingId,
        status: room.status,
        host: publicPlayer(room.host),
        foe: publicPlayer(room.host),
        lastEvId: room.nextEvId - 1,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (action === "hostSync") {
    const code = sanitizeCode(body.code);
    const clientId = sanitizeClientId(body.clientId);
    const room = store.get(code);
    if (!room || room.host.clientId !== clientId) {
      return NextResponse.json(
        { ok: false, error: "Room band ho gaya.", closed: true },
        { status: 404 }
      );
    }

    expireStaleGuest(room, now);
    room.host.lastSeen = now;
    room.updatedAt = now;

    if (typeof body.name === "string") room.host.name = sanitizeName(body.name);
    if (body.hero !== undefined) room.host.hero = sanitizeHero(body.hero);

    if (body.resetFight === true) {
      room.guestHeld = 0;
      room.guestPress = 0;
      room.state = null;
      room.status = "lobby";
    }

    if (body.state && typeof body.state === "object" && !Array.isArray(body.state)) {
      const snap = body.state as Record<string, unknown>;
      const incomingMatchId = Number(snap.matchId);
      if (Number.isFinite(incomingMatchId) && incomingMatchId > room.matchId) {
        room.matchId = Math.trunc(incomingMatchId);
      }
      const evList = Array.isArray(snap.ev) ? snap.ev : [];
      for (const rawEv of evList) {
        if (rawEv && typeof rawEv === "object" && !Array.isArray(rawEv)) {
          room.events.push({
            ...(rawEv as Record<string, unknown>),
            evId: room.nextEvId++,
            matchId: room.matchId,
          });
        }
      }
      if (room.events.length > MAX_EVENTS) {
        room.events.splice(0, room.events.length - MAX_EVENTS);
      }

      // Store latest snapshot without duplicating event list
      const cleanSnap: Record<string, unknown> = { ...snap, ev: [] };
      room.state = cleanSnap;
      room.stateSeq += 1;

      const phase = String(snap.phase ?? "");
      room.status = phase === "over" ? "over" : "playing";
    }

    const drainedInput = {
      h: room.guestHeld,
      p: room.guestPress,
    };
    room.guestPress = 0;

    return NextResponse.json(
      {
        ok: true,
        status: room.status,
        connected: Boolean(room.guest),
        foe: publicPlayer(room.guest),
        guestInput: drainedInput,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (action === "guestSync") {
    const code = sanitizeCode(body.code);
    const clientId = sanitizeClientId(body.clientId);
    const room = store.get(code);
    if (!room || now - room.host.lastSeen > HOST_TIMEOUT_MS) {
      if (room) store.delete(code);
      return NextResponse.json(
        { ok: false, error: "Host chala gaya, room band ho gaya.", closed: true },
        { status: 404 }
      );
    }

    if (!room.guest || room.guest.clientId !== clientId) {
      return NextResponse.json(
        { ok: false, error: "Connection toot gaya.", closed: true },
        { status: 403 }
      );
    }

    room.guest.lastSeen = now;
    room.updatedAt = now;

    if (typeof body.name === "string") room.guest.name = sanitizeName(body.name);
    if (body.hero !== undefined) room.guest.hero = sanitizeHero(body.hero);

    if (body.h !== undefined) {
      const hVal = Number(body.h);
      const inSeq = Number(body.inSeq);
      if (Number.isFinite(hVal)) {
        if (!Number.isFinite(inSeq) || inSeq >= room.guestInSeq) {
          room.guestHeld = Math.trunc(hVal) & HOLD_MASK;
          if (Number.isFinite(inSeq)) room.guestInSeq = inSeq;
        }
      }
    }

    if (body.p !== undefined) {
      const pVal = Number(body.p);
      if (Number.isFinite(pVal)) {
        room.guestPress |= Math.trunc(pVal) & PRESS_MASK;
      }
    }

    const lastEvId = Number.isFinite(Number(body.lastEvId)) ? Math.trunc(Number(body.lastEvId)) : 0;
    const missedEvents = room.events.filter((e) => e.evId > lastEvId);

    return NextResponse.json(
      {
        ok: true,
        status: room.status,
        host: publicPlayer(room.host),
        foe: publicPlayer(room.host),
        stateSeq: room.stateSeq,
        state: room.state,
        events: missedEvents,
        lastEvId: room.nextEvId - 1,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (action === "leave") {
    const code = sanitizeCode(body.code);
    const clientId = sanitizeClientId(body.clientId);
    const room = store.get(code);
    if (!room) {
      return NextResponse.json({ ok: true });
    }
    if (room.host.clientId === clientId) {
      store.delete(code);
    } else if (room.guest && room.guest.clientId === clientId) {
      room.guest = null;
      room.guestHeld = 0;
      room.guestPress = 0;
      room.guestInSeq = 0;
      if (room.status === "playing") {
        room.status = "lobby";
        room.state = null;
        room.events = [];
      }
      room.updatedAt = now;
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 400 });
}
