import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getActiveLockCount } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const ONLINE_WINDOW_MS = 5 * 60 * 1000; // Active within the last 5 minutes

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Access denied. Administrator privileges required." },
        { status: 403 }
      );
    }

    const now = new Date();
    const onlineCutoff = new Date(now.getTime() - ONLINE_WINDOW_MS);
    const todayKey = now.toISOString().slice(0, 10);

    const [
      totalUsers,
      totalStudents,
      totalAdmins,
      suspendedUsers,
      totalPosts,
      hiddenPosts,
      totalVotes,
      totalSecretLovers,
      pendingReports,
      activeInvites,
      activeSessions,
      pausedSetting,
      recentAuditLogs,
      onlineUsersRaw,
      allVisitsAgg,
      uniqueVisitors,
      todayVisitsAgg,
      todayUniqueVisitors,
      blockedBruteForceCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "STUDENT" } }),
      prisma.user.count({ where: { role: "ADMIN" } }),
      prisma.user.count({ where: { status: "SUSPENDED" } }),
      prisma.post.count(),
      prisma.post.count({ where: { isHidden: true } }),
      prisma.vote.count(),
      prisma.secretLover.count(),
      prisma.report.count({ where: { status: "PENDING" } }),
      prisma.invitationCode.count({ where: { isUsed: false, isRevoked: false } }),
      prisma.session.count({ where: { expiresAt: { gt: now } } }),
      prisma.systemSetting.findUnique({ where: { key: "anon_posting_paused" } }),
      prisma.moderationAuditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { admin: { select: { username: true } } },
      }),
      prisma.user.findMany({
        where: {
          status: "ACTIVE",
          lastSeenAt: { gte: onlineCutoff },
        },
        orderBy: { lastSeenAt: "desc" },
        take: 50,
        select: {
          id: true,
          username: true,
          role: true,
          lastSeenAt: true,
          profile: {
            select: {
              displayName: true,
              college: true,
              department: true,
              avatarUrl: true,
            },
          },
        },
      }),
      prisma.siteVisit.aggregate({
        _sum: { hits: true },
      }),
      prisma.siteVisit.count(),
      prisma.siteVisit.aggregate({
        where: { dateKey: todayKey },
        _sum: { hits: true },
      }),
      prisma.siteVisit.count({
        where: { dateKey: todayKey },
      }),
      getActiveLockCount(),
    ]);

    const onlineUsers = onlineUsersRaw.map((u) => ({
      id: u.id,
      username: u.username,
      role: u.role,
      displayName: u.profile?.displayName || u.username,
      college: u.profile?.college || "",
      department: u.profile?.department || "",
      avatarUrl: u.profile?.avatarUrl || null,
      lastSeenAt: u.lastSeenAt,
    }));

    return NextResponse.json(
      {
        stats: {
          totalUsers,
          totalStudents,
          totalAdmins,
          suspendedUsers,
          onlineCount: onlineUsers.length,
          totalVisits: allVisitsAgg._sum.hits ?? 0,
          uniqueVisitors,
          todayVisits: todayVisitsAgg._sum.hits ?? 0,
          todayUniqueVisitors,
          blockedBruteForceCount,
          totalPosts,
          hiddenPosts,
          totalVotes,
          totalSecretLovers,
          pendingReports,
          activeInvites,
          activeSessions,
          anonPostingPaused: pausedSetting?.value === "true",
        },
        onlineUsers,
        recentLogs: recentAuditLogs,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Admin stats error:", error);
    return NextResponse.json({ error: "Failed to fetch admin stats." }, { status: 500 });
  }
}
