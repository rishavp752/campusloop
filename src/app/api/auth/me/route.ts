import { NextResponse } from "next/server";
import { getCurrentUser, clearSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    const res = NextResponse.json(
      { user: null },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
    clearSessionCookie(res);
    return res;
  }

  const [unreadNotifications, unreadMessages, pendingRequests, pendingGroupInvites] =
    await Promise.all([
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
      prisma.message.count({
        where: {
          isRead: false,
          senderId: { not: user.id },
          conversation: {
            OR: [{ userAId: user.id }, { userBId: user.id }],
          },
        },
      }),
      prisma.connectionRequest.count({
        where: { receiverId: user.id, status: "PENDING" },
      }),
      prisma.groupInvitation.count({
        where: { inviteeId: user.id, status: "PENDING" },
      }),
    ]);

  return NextResponse.json(
    {
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        status: user.status,
        collegeMembershipStatus: user.collegeMembershipStatus,
        createdAt: user.createdAt,
        profile: user.profile,
        settings: user.settings,
      },
      counts: {
        unreadNotifications,
        unreadMessages,
        pendingRequests,
        pendingGroupInvites,
      },
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
