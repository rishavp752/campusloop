import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, hashRecoveryKey, dummyPasswordVerify } from "@/lib/auth";
import { safeEqualHex, safeParseJson, verifySameOrigin } from "@/lib/security";
import {
  getClientIp,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit,
} from "@/lib/rateLimit";

const RECOVER_USER_OPTS = {
  maxAttempts: 5,
  windowMs: 30 * 60 * 1000, // 30 minutes
  lockMs: 30 * 60 * 1000,
};

const RECOVER_IP_OPTS = {
  maxAttempts: 10,
  windowMs: 30 * 60 * 1000,
  lockMs: 30 * 60 * 1000,
};

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const body = await safeParseJson(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const { username, recoveryKey, newPassword } = body;

    if (
      typeof username !== "string" ||
      typeof recoveryKey !== "string" ||
      typeof newPassword !== "string" ||
      !username.trim() ||
      !recoveryKey.trim() ||
      !newPassword
    ) {
      return NextResponse.json(
        { error: "Username, Recovery Key, and new password are required." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }
    if (newPassword.length > 128) {
      return NextResponse.json(
        { error: "New password cannot exceed 128 characters." },
        { status: 400 }
      );
    }

    const cleanUsername = username.trim().toLowerCase().replace(/^@/, "");
    const ip = getClientIp(req);
    const ipKey = `recover-ip:${ip}`;
    const userKey = `recover-user:${cleanUsername}:${ip}`;

    const [ipLimit, userLimit] = await Promise.all([
      checkRateLimit(ipKey),
      checkRateLimit(userKey),
    ]);
    if (!ipLimit.allowed || !userLimit.allowed) {
      const waitSec = Math.max(ipLimit.retryAfterSec, userLimit.retryAfterSec);
      const waitMin = Math.max(1, Math.ceil(waitSec / 60));
      return NextResponse.json(
        {
          error: `Too many recovery attempts. Please wait ${waitMin} minute${waitMin === 1 ? "" : "s"} and try again.`,
        },
        { status: 429, headers: { "Retry-After": String(waitSec) } }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username: cleanUsername },
    });

    if (!user) {
      await dummyPasswordVerify(recoveryKey);
      await Promise.all([
        recordFailedAttempt(userKey, RECOVER_USER_OPTS),
        recordFailedAttempt(ipKey, RECOVER_IP_OPTS),
      ]);
      return NextResponse.json(
        { error: "Invalid username or recovery key." },
        { status: 400 }
      );
    }

    const inputRecoveryHash = hashRecoveryKey(recoveryKey);
    if (!safeEqualHex(inputRecoveryHash, user.recoveryKeyHash)) {
      await Promise.all([
        recordFailedAttempt(userKey, RECOVER_USER_OPTS),
        recordFailedAttempt(ipKey, RECOVER_IP_OPTS),
      ]);
      return NextResponse.json(
        { error: "Invalid username or recovery key." },
        { status: 400 }
      );
    }

    // Hash new password
    const newPasswordHash = await hashPassword(newPassword);

    // Update password, invalidate all active sessions, and clear lockouts
    await Promise.all([
      prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { passwordHash: newPasswordHash },
        });
        await tx.session.deleteMany({
          where: { userId: user.id },
        });
      }),
      clearRateLimit(userKey),
      clearRateLimit(`login-user:${cleanUsername}:${ip}`),
    ]);

    return NextResponse.json({
      success: true,
      message: "Password reset successful! You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("Recovery error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while resetting your password." },
      { status: 500 }
    );
  }
}
