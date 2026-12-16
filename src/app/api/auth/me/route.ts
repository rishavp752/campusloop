import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }

  // Count unread notifications
  const unreadNotifications = await prisma.notification.count({
    where: { userId: user.id, isRead: false },
  });

  // Count unread messages
  // Messages in conversations where user is participant and senderId != user.id and isRead == false
  const unreadMessages = await prisma.message.count({
    where: {
      isRead: false,
      senderId: { not: user.id },
      conversation: {
        OR: [{ userAId: user.id }, { userBId: user.id }],
      },
    },
  });

  // Count pending connection requests
  const pendingRequests = await prisma.connectionRequest.count({
    where: { receiverId: user.id, status: "PENDING" },
  });

  return NextResponse.json({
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
    },
  });
}
