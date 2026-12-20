import crypto from "crypto";
import { prisma } from "@/lib/db";

/**
 * Extracts a safe, normalized client IP key from proxy headers.
 */
export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first && first.length <= 64) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) return realIp;
  return "local";
}

/**
 * Hashes a rate-limit key so raw IPs / usernames aren't stored in plaintext.
 */
function hashKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex").slice(0, 48);
}

/**
 * Checks whether a key is currently locked out due to excessive failed attempts.
 */
export async function checkRateLimit(rawKey: string): Promise<{
  allowed: boolean;
  retryAfterSec: number;
}> {
  const key = hashKey(rawKey);
  const now = new Date();
  const record = await prisma.loginAttempt.findUnique({ where: { key } });
  if (!record || !record.lockedUntil) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (record.lockedUntil > now) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Records a failed attempt and locks the key temporarily when threshold is reached.
 */
export async function recordFailedAttempt(
  rawKey: string,
  opts: { maxAttempts: number; windowMs: number; lockMs: number }
): Promise<{ locked: boolean; retryAfterSec: number; remainingAttempts: number }> {
  const key = hashKey(rawKey);
  const now = new Date();

  const existing = await prisma.loginAttempt.findUnique({ where: { key } });
  const isExpiredWindow =
    !existing ||
    now.getTime() - existing.firstFailedAt.getTime() > opts.windowMs ||
    (existing.lockedUntil && existing.lockedUntil <= now);

  if (isExpiredWindow) {
    const nextCount = 1;
    const locked = nextCount >= opts.maxAttempts;
    const lockedUntil = locked ? new Date(now.getTime() + opts.lockMs) : null;
    await prisma.loginAttempt.upsert({
      where: { key },
      update: {
        count: nextCount,
        firstFailedAt: now,
        lockedUntil,
      },
      create: {
        key,
        count: nextCount,
        firstFailedAt: now,
        lockedUntil,
      },
    });
    return {
      locked,
      retryAfterSec: locked ? Math.ceil(opts.lockMs / 1000) : 0,
      remainingAttempts: Math.max(0, opts.maxAttempts - nextCount),
    };
  }

  const nextCount = existing.count + 1;
  const locked = nextCount >= opts.maxAttempts;
  const lockedUntil = locked ? new Date(now.getTime() + opts.lockMs) : existing.lockedUntil;

  await prisma.loginAttempt.update({
    where: { key },
    data: {
      count: nextCount,
      lockedUntil,
    },
  });

  return {
    locked,
    retryAfterSec: locked && lockedUntil
      ? Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000))
      : 0,
    remainingAttempts: Math.max(0, opts.maxAttempts - nextCount),
  };
}

/**
 * Clears failed attempt history after a valid authentication.
 */
export async function clearRateLimit(rawKey: string): Promise<void> {
  const key = hashKey(rawKey);
  await prisma.loginAttempt.deleteMany({ where: { key } }).catch(() => {});
}

/**
 * Simple fixed-window counter (used for signup anti-spam protection).
 */
export async function checkFixedWindowLimit(
  rawKey: string,
  opts: { maxRequests: number; windowMs: number }
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const key = hashKey(rawKey);
  const now = new Date();
  const existing = await prisma.loginAttempt.findUnique({ where: { key } });

  if (!existing || now.getTime() - existing.firstFailedAt.getTime() > opts.windowMs) {
    await prisma.loginAttempt.upsert({
      where: { key },
      update: {
        count: 1,
        firstFailedAt: now,
        lockedUntil: null,
      },
      create: {
        key,
        count: 1,
        firstFailedAt: now,
        lockedUntil: null,
      },
    });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= opts.maxRequests) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.firstFailedAt.getTime() + opts.windowMs - now.getTime()) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  await prisma.loginAttempt.update({
    where: { key },
    data: { count: { increment: 1 } },
  });
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Returns number of currently locked brute-force keys (for Admin security overview).
 */
export async function getActiveLockCount(): Promise<number> {
  try {
    return await prisma.loginAttempt.count({
      where: { lockedUntil: { gt: new Date() } },
    });
  } catch {
    return 0;
  }
}

/**
 * Periodic cleanup helper so LoginAttempt table never grows unbounded.
 */
export async function pruneOldRateLimits(): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await prisma.loginAttempt.deleteMany({
      where: {
        updatedAt: { lt: cutoff },
        OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }],
      },
    });
  } catch {}
}
