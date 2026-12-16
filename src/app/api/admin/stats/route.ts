import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Access denied. Administrator privileges required." }, { status: 403 });
    }

    const [
      totalUsers,
      totalPosts,
      totalVotes,
      totalSecretLovers,
      pendingReports,
      activeInvites,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.post.count(),
      prisma.vote.count(),
      prisma.secretLover.count(),
      prisma.report.count({ where: { status: "PENDING" } }),
      prisma.invitationCode.count({ where: { isUsed: false, isRevoked: false } }),
      prisma.moderationAuditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { admin: { select: { username: true } } },
      }),
    ]);

    return NextResponse.json({
      stats: {
        totalUsers,
        totalPosts,
        totalVotes,
        totalSecretLovers,
        pendingReports,
        activeInvites,
      },
      recentLogs: recentAuditLogs,
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    return NextResponse.json({ error: "Failed to fetch admin stats." }, { status: 500 });
  }
}
