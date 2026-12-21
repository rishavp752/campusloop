import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

// POST: Send a message in a private group (unfiltered, enforces mute, announcement mode & slow mode)
export async function POST(
  req: Request,
  { params }: { params: { groupId: string } }
) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const [group, membership] = await Promise.all([
      prisma.group.findUnique({
        where: { id: params.groupId },
        select: {
          id: true,
          name: true,
          onlyAdminsMessage: true,
          slowModeSeconds: true,
        },
      }),
      prisma.groupMember.findUnique({
        where: {
          groupId_userId: {
            groupId: params.groupId,
            userId: user.id,
          },
        },
      }),
    ]);

    if (!group) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }

    if (!membership) {
      return NextResponse.json(
        { error: "Access denied. You must accept an invitation to message in this group." },
        { status: 403 }
      );
    }

    if (membership.isMuted) {
      return NextResponse.json(
        { error: "You have been muted by an admin in this group." },
        { status: 403 }
      );
    }

    const isPrivileged = membership.role === "OWNER" || membership.role === "ADMIN";
    if (group.onlyAdminsMessage && !isPrivileged) {
      return NextResponse.json(
        { error: "Announcement mode is active. Only the owner and admins can send messages." },
        { status: 403 }
      );
    }

    if (!isPrivileged && group.slowModeSeconds > 0 && membership.lastMessageAt) {
      const elapsedSec = (Date.now() - membership.lastMessageAt.getTime()) / 1000;
      if (elapsedSec < group.slowModeSeconds) {
        const retryAfterSec = Math.max(1, Math.ceil(group.slowModeSeconds - elapsedSec));
        return NextResponse.json(
          {
            error: `Slow mode is active. Please wait ${retryAfterSec}s before sending another message.`,
            retryAfterSec,
          },
          { status: 429 }
        );
      }
    }

    const body = await safeParseJson<{ content?: unknown }>(req);
    const content = safeTrim(body?.content, 2000);
    if (!content) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }

    const now = new Date();
    // Private group chats remain intentionally unfiltered (per user policy).
    const [message] = await prisma.$transaction([
      prisma.groupMessage.create({
        data: {
          groupId: group.id,
          senderId: user.id,
          content,
          isSystem: false,
        },
        include: {
          sender: {
            select: {
              id: true,
              username: true,
              profile: { select: { displayName: true, avatarUrl: true } },
            },
          },
        },
      }),
      prisma.groupMember.update({
        where: { id: membership.id },
        data: { lastMessageAt: now },
      }),
      prisma.group.update({
        where: { id: group.id },
        data: { updatedAt: now },
      }),
    ]);

    // Fire-and-forget group message notifications (collapse duplicate unread per group)
    const senderLabel = message.sender.profile?.displayName || `@${message.sender.username}`;
    const preview = content.slice(0, 90);
    prisma.groupMember
      .findMany({
        where: { groupId: group.id, userId: { not: user.id } },
        select: { userId: true },
      })
      .then(async (members) => {
        if (members.length === 0) return;
        const memberIds = members.map((m) => m.userId);
        const existingUnread = await prisma.notification.findMany({
          where: {
            userId: { in: memberIds },
            type: "GROUP_MESSAGE",
            isRead: false,
            link: `/groups`,
            title: { contains: group.name },
          },
          select: { id: true, userId: true },
        });
        const existingSet = new Set(existingUnread.map((n) => n.userId));
        if (existingUnread.length > 0) {
          await prisma.notification.updateMany({
            where: { id: { in: existingUnread.map((n) => n.id) } },
            data: {
              message: `${senderLabel}: ${preview}`,
              createdAt: new Date(),
            },
          });
        }
        const toCreate = memberIds.filter((uid) => !existingSet.has(uid));
        if (toCreate.length > 0) {
          await prisma.notification.createMany({
            data: toCreate.map((uid) => ({
              userId: uid,
              type: "GROUP_MESSAGE",
              title: `${group.name}`,
              message: `${senderLabel}: ${preview}`,
              link: "/groups",
            })),
          });
        }
      })
      .catch((err) => console.error("Group msg notification error:", err));

    return NextResponse.json(
      {
        success: true,
        message: {
          id: message.id,
          content: message.content,
          isSystem: message.isSystem,
          createdAt: message.createdAt,
          isMine: true,
          sender: {
            id: message.sender.id,
            username: message.sender.username,
            displayName: message.sender.profile?.displayName || message.sender.username,
            avatarUrl: message.sender.profile?.avatarUrl || null,
            role: membership.role,
          },
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Group message POST error:", error);
    return NextResponse.json({ error: "Failed to send message." }, { status: 500 });
  }
}
