import crypto from "crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/db";

const SESSION_COOKIE_NAME = "campusloop_session";
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

// In-memory throttle so lastSeenAt writes at most once every 60 seconds per user
const globalPresence = globalThis as unknown as {
  lastSeenThrottle?: Map<string, number>;
};
const lastSeenThrottle =
  globalPresence.lastSeenThrottle ?? (globalPresence.lastSeenThrottle = new Map());

export function touchUserPresence(userId: string): void {
  const now = Date.now();
  const prev = lastSeenThrottle.get(userId) || 0;
  if (now - prev < 60_000) return;
  lastSeenThrottle.set(userId, now);

  // Trim map if it ever grows large
  if (lastSeenThrottle.size > 5000) {
    const cutoff = now - 10 * 60_000;
    lastSeenThrottle.forEach((ts, id) => {
      if (ts < cutoff) lastSeenThrottle.delete(id);
    });
  }

  void prisma.user
    .update({
      where: { id: userId },
      data: { lastSeenAt: new Date(now) },
    })
    .catch(() => {});
}

// Precomputed dummy scrypt hash used when username doesn't exist (prevents timing enumeration)
const DUMMY_SCRYPT_HASH =
  "0123456789abcdef0123456789abcdef:" + "0".repeat(128);

// Password hashing using Node.js crypto.scrypt
export async function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      resolve(`${salt}:${derivedKey.toString("hex")}`);
    });
  });
}

export async function verifyPassword(password: string, combinedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const [salt, key] = combinedHash.split(":");
    if (!salt || !key) return resolve(false);

    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return resolve(false);
      try {
        const keyBuffer = Buffer.from(key, "hex");
        if (keyBuffer.length !== derivedKey.length) return resolve(false);
        const match = crypto.timingSafeEqual(keyBuffer, derivedKey);
        resolve(match);
      } catch {
        resolve(false);
      }
    });
  });
}

export async function dummyPasswordVerify(password: string): Promise<void> {
  await verifyPassword(password, DUMMY_SCRYPT_HASH);
}

// Generates a human-friendly, cryptographically secure recovery key: LOOP-XXXX-XXXX-XXXX-XXXX
export function generateRecoveryKey(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let result = "LOOP";
  const bytes = crypto.randomBytes(16);
  for (let i = 0; i < 16; i++) {
    if (i % 4 === 0) result += "-";
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

// Hash recovery key using SHA-256 for secure DB persistence
export function hashRecoveryKey(recoveryKey: string): string {
  const normalized = recoveryKey.trim().toUpperCase().replace(/\s+/g, "");
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

// Generate random invite code
export function generateInviteCode(batchPrefix = "LOOP"): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(8);
  let code = `${batchPrefix}-`;
  for (let i = 0; i < 8; i++) {
    if (i === 4) code += "-";
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function isHttpsRequest(): boolean {
  try {
    const hdrs = headers();
    const proto = (hdrs.get("x-forwarded-proto") || "").toLowerCase();
    const origin = (hdrs.get("origin") || "").toLowerCase();
    const referer = (hdrs.get("referer") || "").toLowerCase();
    const host = (hdrs.get("x-forwarded-host") || hdrs.get("host") || "").toLowerCase();
    if (proto.includes("https") || origin.startsWith("https://") || referer.startsWith("https://")) {
      return true;
    }
    if (host.includes("run.app")) {
      return true;
    }
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      return false;
    }
  } catch {}
  return false;
}

// Create new session
export async function createSession(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.session.create({
      data: {
        userId,
        sessionToken: hashedToken,
        expiresAt,
      },
    });
    await tx.user.update({
      where: { id: userId },
      data: { lastSeenAt: new Date() },
    });
  });
  lastSeenThrottle.set(userId, Date.now());

  const https = isHttpsRequest();
  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: https,
    sameSite: https ? "none" : "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    ...(https ? { partitioned: true } : {}),
  });

  return rawToken;
}

// Get currently authenticated user with profile (memoized per server request)
export const getCurrentUser = cache(async () => {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const hashedToken = hashToken(token);
    const session = await prisma.session.findUnique({
      where: { sessionToken: hashedToken },
      include: {
        user: {
          include: {
            profile: true,
            settings: true,
          },
        },
      },
    });

    if (!session) return null;

    if (new Date() > session.expiresAt) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      return null;
    }

    if (session.user.status === "SUSPENDED") {
      return null;
    }

    touchUserPresence(session.user.id);
    return session.user;
  } catch (error) {
    console.error("Auth getCurrentUser error:", error);
    return null;
  }
});

// Clear session cookie on a NextResponse using matching HTTPS / iframe flags
export function clearSessionCookie(res: { cookies: { set: (name: string, value: string, opts: Record<string, unknown>) => void } }): void {
  const https = isHttpsRequest();
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: https,
    sameSite: https ? "none" : "lax",
    path: "/",
    maxAge: 0,
    ...(https ? { partitioned: true } : {}),
  });
}

// Destroy current session
export async function destroySession(): Promise<void> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      const hashedToken = hashToken(token);
      await prisma.session.deleteMany({
        where: { sessionToken: hashedToken },
      });
    }
    const https = isHttpsRequest();
    cookieStore.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      secure: https,
      sameSite: https ? "none" : "lax",
      path: "/",
      maxAge: 0,
      ...(https ? { partitioned: true } : {}),
    });
  } catch (error) {
    console.error("Auth destroySession error:", error);
  }
}
