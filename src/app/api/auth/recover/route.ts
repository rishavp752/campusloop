import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, hashRecoveryKey } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { username, recoveryKey, newPassword } = body;

    if (!username || !recoveryKey || !newPassword) {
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

    const cleanUsername = String(username).trim().toLowerCase().replace(/^@/, "");
    const user = await prisma.user.findUnique({
      where: { username: cleanUsername },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid username or recovery key." },
        { status: 400 }
      );
    }

    const inputRecoveryHash = hashRecoveryKey(recoveryKey);
    if (inputRecoveryHash !== user.recoveryKeyHash) {
      return NextResponse.json(
        { error: "Invalid username or recovery key." },
        { status: 400 }
      );
    }

    // Hash new password
    const newPasswordHash = await hashPassword(newPassword);

    // Update password and invalidate all active sessions
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash },
      }),
      prisma.session.deleteMany({
        where: { userId: user.id },
      }),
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
