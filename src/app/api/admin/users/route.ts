import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";
import fs from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

const AVATAR_DIR = path.resolve(process.cwd(), "public", "uploads", "avatars");

async function safeDeleteLocalAvatar(avatarUrl: string | null | undefined) {
  if (!avatarUrl || !avatarUrl.startsWith("/uploads/avatars/")) return;
  const filename = avatarUrl.slice("/uploads/avatars/".length);
  if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes("..")) return;
  const resolved = path.resolve(AVATAR_DIR, filename);
  if (!resolved.startsWith(AVATAR_DIR + path.sep)) return;
  await fs.unlink(resolved).catch(() => {});
}

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        profile: true,
        _count: {
          select: {
            votesReceived: true,
            posts: true,
            comments: true,
            reportsMade: true,
            sessions: true,
          },
        },
      },
    });

    const onlineCutoff = Date.now() - 5 * 60 * 1000;

    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        username: u.username,
        role: u.role,
        status: u.status,
        membershipStatus: u.collegeMembershipStatus,
        createdAt: u.createdAt,
        lastSeenAt: u.lastSeenAt,
        isOnline: Boolean(u.lastSeenAt && u.lastSeenAt.getTime() >= onlineCutoff),
        displayName: u.profile?.displayName,
        bio: u.profile?.bio || "",
        college: u.profile?.college,
        department: u.profile?.department,
        academicYear: u.profile?.academicYear,
        avatarUrl: u.profile?.avatarUrl,
        votesCount: u._count.votesReceived,
        postsCount: u._count.posts,
        commentsCount: u._count.comments,
        reportsMadeCount: u._count.reportsMade,
        activeSessionsCount: u._count.sessions,
      })),
    });
  } catch (error) {
    console.error("Admin users GET error:", error);
    return NextResponse.json({ error: "Failed to fetch users." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const body = await safeParseJson<{
      userId?: unknown;
      action?: unknown;
      reason?: unknown;
      message?: unknown;
    }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const action = typeof body.action === "string" ? body.action.toUpperCase() : "";
    const cleanReason = safeTrim(body.reason, 300);
    const cleanMessage = safeTrim(body.message, 500);

    if (!userId || !action) {
      return NextResponse.json({ error: "User ID and action required." }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const isProtectedAdmin = targetUser.id === currentUser.id || targetUser.role === "ADMIN";

    if (action === "SUSPEND") {
      if (targetUser.id === currentUser.id) {
        return NextResponse.json({ error: "You cannot suspend your own admin account." }, { status: 400 });
      }
      if (targetUser.role === "ADMIN") {
        return NextResponse.json({ error: "Admin accounts cannot be suspended here." }, { status: 400 });
      }

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: { status: "SUSPENDED" },
        });
        await tx.session.deleteMany({ where: { userId } });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "SUSPEND_USER",
            targetType: "USER",
            targetId: userId,
            reason: cleanReason || `Suspended @${targetUser.username}`,
          },
        });
      });
      return NextResponse.json({ success: true, status: "SUSPENDED" });
    }

    if (action === "ACTIVATE" || action === "APPROVE") {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: { status: "ACTIVE", collegeMembershipStatus: "VERIFIED_STUDENT" },
        });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "APPROVE_USER",
            targetType: "USER",
            targetId: userId,
            reason: cleanReason || `Reactivated / verified @${targetUser.username}`,
          },
        });
      });
      return NextResponse.json({ success: true, status: "ACTIVE" });
    }

    if (action === "FORCE_LOGOUT") {
      if (isProtectedAdmin && targetUser.id !== currentUser.id) {
        return NextResponse.json({ error: "Cannot force-logout another admin account." }, { status: 400 });
      }
      const deleted = await prisma.$transaction(async (tx) => {
        const res = await tx.session.deleteMany({ where: { userId } });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "FORCE_LOGOUT",
            targetType: "USER",
            targetId: userId,
            reason: cleanReason || `Revoked ${res.count} session(s) for @${targetUser.username}`,
          },
        });
        return res.count;
      });
      return NextResponse.json({
        success: true,
        message: `Logged out @${targetUser.username} (${deleted} active session${deleted === 1 ? "" : "s"} revoked).`,
      });
    }

    if (action === "WARN") {
      if (targetUser.id === currentUser.id) {
        return NextResponse.json({ error: "Cannot send a warning to your own account." }, { status: 400 });
      }
      const alertText = cleanMessage || cleanReason;
      if (!alertText) {
        return NextResponse.json({ error: "Warning message is required." }, { status: 400 });
      }
      await prisma.$transaction(async (tx) => {
        await tx.notification.create({
          data: {
            userId,
            type: "SYSTEM",
            title: "Official Campus Moderation Warning",
            message: alertText,
            link: "/community-guidelines",
          },
        });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "WARN_USER",
            targetType: "USER",
            targetId: userId,
            reason: `Warned @${targetUser.username}: ${alertText.slice(0, 220)}`,
          },
        });
      });
      return NextResponse.json({
        success: true,
        message: `Official warning sent to @${targetUser.username}.`,
      });
    }

    if (action === "RESET_PROFILE") {
      if (isProtectedAdmin) {
        return NextResponse.json({ error: "Protected admin profiles cannot be reset here." }, { status: 400 });
      }
      const oldAvatar = targetUser.profile?.avatarUrl;
      await prisma.$transaction(async (tx) => {
        await tx.userProfile.updateMany({
          where: { userId },
          data: {
            bio: "",
            avatarUrl: null,
            socialLinks: "{}",
          },
        });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "RESET_PROFILE",
            targetType: "USER",
            targetId: userId,
            reason: cleanReason || `Cleared bio, links & avatar for @${targetUser.username}`,
          },
        });
      });
      await safeDeleteLocalAvatar(oldAvatar);
      return NextResponse.json({
        success: true,
        message: `Cleared bio, social links, and photo for @${targetUser.username}.`,
      });
    }

    if (action === "DELETE") {
      if (targetUser.id === currentUser.id) {
        return NextResponse.json({ error: "You cannot delete your own admin account." }, { status: 400 });
      }
      if (targetUser.role === "ADMIN") {
        return NextResponse.json({ error: "Admin accounts cannot be deleted here." }, { status: 400 });
      }

      const oldAvatar = targetUser.profile?.avatarUrl;
      const usernameSnapshot = targetUser.username;

      await prisma.$transaction(async (tx) => {
        // Safely unlink any invitation codes created/used by this account
        await tx.invitationCode.updateMany({
          where: { usedById: userId },
          data: { usedById: null },
        });
        await tx.invitationCode.deleteMany({
          where: { createdById: userId },
        });
        await tx.user.delete({ where: { id: userId } });
        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "DELETE_USER",
            targetType: "USER",
            targetId: userId,
            reason: cleanReason || `Permanently deleted account @${usernameSnapshot}`,
          },
        });
      });

      await safeDeleteLocalAvatar(oldAvatar);

      return NextResponse.json({
        success: true,
        deletedUserId: userId,
        message: `Account @${usernameSnapshot} permanently deleted.`,
      });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("Admin user action error:", error);
    return NextResponse.json({ error: "Failed to update user." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const body = await safeParseJson<{ userId?: unknown; reason?: unknown }>(req);
    if (!body || typeof body.userId !== "string") {
      return NextResponse.json({ error: "User ID is required." }, { status: 400 });
    }
    const proxied = new Request(req.url, {
      method: "POST",
      headers: req.headers,
      body: JSON.stringify({
        userId: body.userId,
        action: "DELETE",
        reason: body.reason,
      }),
    });
    return POST(proxied);
  } catch (error) {
    console.error("Admin user DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete user." }, { status: 500 });
  }
}
