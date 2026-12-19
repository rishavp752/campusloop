import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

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
            reportsMade: true,
          },
        },
      },
    });

    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        username: u.username,
        role: u.role,
        status: u.status,
        membershipStatus: u.collegeMembershipStatus,
        createdAt: u.createdAt,
        displayName: u.profile?.displayName,
        college: u.profile?.college,
        department: u.profile?.department,
        academicYear: u.profile?.academicYear,
        avatarUrl: u.profile?.avatarUrl,
        votesCount: u._count.votesReceived,
        postsCount: u._count.posts,
      })),
    });
  } catch (error) {
    console.error("Admin users GET error:", error);
    return NextResponse.json({ error: "Failed to fetch users." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const { userId, action, reason } = await req.json(); // action: "SUSPEND" | "ACTIVATE" | "APPROVE"
    if (!userId || !action) {
      return NextResponse.json({ error: "User ID and action required." }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (action === "SUSPEND") {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: userId },
          data: { status: "SUSPENDED" },
        }),
        prisma.session.deleteMany({ where: { userId } }),
        prisma.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "SUSPEND_USER",
            targetType: "USER",
            targetId: userId,
            reason: reason || "Terms violation / campus report",
          },
        }),
      ]);
      return NextResponse.json({ success: true, status: "SUSPENDED" });
    }

    if (action === "ACTIVATE" || action === "APPROVE") {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: userId },
          data: { status: "ACTIVE", collegeMembershipStatus: "VERIFIED_STUDENT" },
        }),
        prisma.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "APPROVE_USER",
            targetType: "USER",
            targetId: userId,
            reason: reason || "Admin verified student status",
          },
        }),
      ]);
      return NextResponse.json({ success: true, status: "ACTIVE" });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("Admin user action error:", error);
    return NextResponse.json({ error: "Failed to update user." }, { status: 500 });
  }
}
