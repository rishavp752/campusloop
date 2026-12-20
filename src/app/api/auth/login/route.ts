import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword, dummyPasswordVerify, createSession } from "@/lib/auth";
import { safeParseJson, verifySameOrigin } from "@/lib/security";
import {
  getClientIp,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit,
} from "@/lib/rateLimit";

const USER_LOCK_OPTS = {
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000, // 15 minutes
  lockMs: 15 * 60 * 1000,   // 15 minute lockout
};

const IP_LOCK_OPTS = {
  maxAttempts: 15,
  windowMs: 15 * 60 * 1000,
  lockMs: 15 * 60 * 1000,
};

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const body = await safeParseJson<{ username?: unknown; password?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const { username, password } = body;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    if (username.length > 64 || password.length > 128) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const cleanUsername = username.trim().toLowerCase().replace(/^@/, "");
    const ip = getClientIp(req);
    const ipKey = `login-ip:${ip}`;
    const userIpKey = `login-user:${cleanUsername}:${ip}`;

    // Check brute-force locks before running scrypt
    const [ipLimit, userLimit] = await Promise.all([
      checkRateLimit(ipKey),
      checkRateLimit(userIpKey),
    ]);

    if (!ipLimit.allowed || !userLimit.allowed) {
      const waitSec = Math.max(ipLimit.retryAfterSec, userLimit.retryAfterSec);
      const waitMin = Math.max(1, Math.ceil(waitSec / 60));
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Account sign-in is temporarily locked for ${waitMin} minute${waitMin === 1 ? "" : "s"}.`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(waitSec),
            "Cache-Control": "no-store, max-age=0",
          },
        }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username: cleanUsername },
      include: {
        profile: true,
      },
    });

    if (!user) {
      // Constant-time dummy scrypt to prevent username enumeration via timing
      await dummyPasswordVerify(password);
      await Promise.all([
        recordFailedAttempt(userIpKey, USER_LOCK_OPTS),
        recordFailedAttempt(ipKey, IP_LOCK_OPTS),
      ]);
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      const [userRes, ipRes] = await Promise.all([
        recordFailedAttempt(userIpKey, USER_LOCK_OPTS),
        recordFailedAttempt(ipKey, IP_LOCK_OPTS),
      ]);

      if (userRes.locked || ipRes.locked) {
        const waitSec = Math.max(userRes.retryAfterSec, ipRes.retryAfterSec);
        const waitMin = Math.max(1, Math.ceil(waitSec / 60));
        return NextResponse.json(
          {
            error: `Too many wrong passwords. Sign-in locked for ${waitMin} minute${waitMin === 1 ? "" : "s"} to protect your account.`,
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(waitSec),
              "Cache-Control": "no-store, max-age=0",
            },
          }
        );
      }

      const left = userRes.remainingAttempts;
      return NextResponse.json(
        {
          error:
            left <= 2
              ? `Invalid username or password. ${left} attempt${left === 1 ? "" : "s"} left before a 15-minute lock.`
              : "Invalid username or password.",
        },
        { status: 401, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    if (user.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "This account has been suspended by campus moderators." },
        { status: 403, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // Clear failed attempts on successful login & set session cookie
    await Promise.all([
      clearRateLimit(userIpKey),
      clearRateLimit(ipKey),
      createSession(user.id),
    ]);

    return NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          status: user.status,
          collegeMembershipStatus: user.collegeMembershipStatus,
          createdAt: user.createdAt,
          displayName: user.profile?.displayName,
          avatarUrl: user.profile?.avatarUrl,
          profile: user.profile,
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during login." },
      { status: 500 }
    );
  }
}
