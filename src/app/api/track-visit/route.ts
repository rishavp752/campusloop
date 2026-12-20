import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, touchUserPresence } from "@/lib/auth";
import { getClientIp } from "@/lib/rateLimit";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

// Ephemeral daily salt in memory so raw IPs are never persisted anywhere
const globalSalt = globalThis as unknown as {
  visitSalt?: string;
  visitSaltDay?: string;
  visitThrottle?: Map<string, number>;
};

function getDailySalt(dateKey: string): string {
  if (!globalSalt.visitSalt || globalSalt.visitSaltDay !== dateKey) {
    globalSalt.visitSalt = crypto.randomBytes(16).toString("hex");
    globalSalt.visitSaltDay = dateKey;
  }
  return globalSalt.visitSalt;
}

const visitThrottle =
  globalSalt.visitThrottle ?? (globalSalt.visitThrottle = new Map());

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ ok: false }, { status: 403 });
    }

    const body = await safeParseJson<{ path?: unknown; isHeartbeat?: unknown }>(req);
    const rawPath = safeTrim(body?.path, 120) || "/";
    const safePath = rawPath.startsWith("/") ? rawPath : "/";
    const isHeartbeat = Boolean(body?.isHeartbeat);

    const currentUser = await getCurrentUser();
    if (currentUser) {
      touchUserPresence(currentUser.id);
    }

    if (isHeartbeat) {
      return NextResponse.json({ ok: true });
    }

    const dateKey = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const ip = getClientIp(req);
    const ua = (req.headers.get("user-agent") || "unknown").slice(0, 160);
    const salt = getDailySalt(dateKey);
    const visitorHash = crypto
      .createHash("sha256")
      .update(`${dateKey}:${salt}:${ip}:${ua}`)
      .digest("hex")
      .slice(0, 32);

    // Throttle identical visitor+path writes to once every 10 seconds
    const throttleKey = `${visitorHash}:${safePath}`;
    const now = Date.now();
    const lastHit = visitThrottle.get(throttleKey) || 0;
    if (now - lastHit < 10_000) {
      return NextResponse.json({ ok: true });
    }
    visitThrottle.set(throttleKey, now);

    if (visitThrottle.size > 10_000) {
      const cutoff = now - 5 * 60_000;
      visitThrottle.forEach((ts, k) => {
        if (ts < cutoff) visitThrottle.delete(k);
      });
    }

    await prisma.siteVisit.upsert({
      where: {
        visitorHash_dateKey: {
          visitorHash,
          dateKey,
        },
      },
      update: {
        hits: { increment: 1 },
        lastPath: safePath,
      },
      create: {
        visitorHash,
        dateKey,
        hits: 1,
        lastPath: safePath,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    // Non-critical analytics endpoint should never break UX
    return NextResponse.json({ ok: true });
  }
}
