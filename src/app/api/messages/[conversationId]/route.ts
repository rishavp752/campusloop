import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export async function GET(
  req: Request,
  { params }: { params: { conversationId: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: params.conversationId },
      include: {
        userA: {
          select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true, department: true } } },
        },
        userB: {
          select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true, department: true } } },
        },
      },
    });

    if (
      !conversation ||
      (conversation.userAId !== currentUser.id && conversation.userBId !== currentUser.id)
    ) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const peer = conversation.userAId === currentUser.id ? conversation.userB : conversation.userA;

    // Check if blocked
    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: currentUser.id, blockedId: peer.id },
          { blockerId: peer.id, blockedId: currentUser.id },
        ],
      },
    });

    // Mark unread messages sent by peer as read
    await prisma.message.updateMany({
      where: {
        conversationId: conversation.id,
        senderId: peer.id,
        isRead: false,
      },
      data: { isRead: true },
    });

    const messages = await prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: "asc" },
      take: 100,
    });

    return NextResponse.json({
      conversationId: conversation.id,
      peer: {
        id: peer.id,
        username: peer.username,
        displayName: peer.profile?.displayName || peer.username,
        avatarUrl: peer.profile?.avatarUrl,
        department: peer.profile?.department,
      },
      isBlocked: !!block,
      messages: messages.map((m) => ({
        id: m.id,
        content: m.content,
        createdAt: m.createdAt,
        isSender: m.senderId === currentUser.id,
        isRead: m.isRead,
      })),
    });
  } catch (error) {
    console.error("Conversation GET error:", error);
    return NextResponse.json({ error: "Failed to fetch conversation." }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: { conversationId: string } }
) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{ content?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    const { content } = body;
    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }

    if (content.trim().length > 1500) {
      return NextResponse.json({ error: "Message is too long." }, { status: 400 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: params.conversationId },
    });

    if (
      !conversation ||
      (conversation.userAId !== currentUser.id && conversation.userBId !== currentUser.id)
    ) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const peerId = conversation.userAId === currentUser.id ? conversation.userBId : conversation.userAId;

    const peerUser = await prisma.user.findUnique({
      where: { id: peerId },
      select: { status: true },
    });
    if (!peerUser || peerUser.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "This student account is currently unavailable." },
        { status: 403 }
      );
    }

    // Check if connected
    const connection = await prisma.connection.findFirst({
      where: {
        OR: [
          { userAId: currentUser.id, userBId: peerId },
          { userAId: peerId, userBId: currentUser.id },
        ],
      },
    });

    if (!connection) {
      return NextResponse.json(
        { error: "You can only message students who have accepted your connection request." },
        { status: 403 }
      );
    }

    // Check if blocked
    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: currentUser.id, blockedId: peerId },
          { blockerId: peerId, blockedId: currentUser.id },
        ],
      },
    });

    if (block) {
      return NextResponse.json(
        { error: "Cannot send messages to a blocked student." },
        { status: 403 }
      );
    }

    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderId: currentUser.id,
          content: content.trim(),
        },
      });
      await tx.conversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date() },
      });
      return created;
    });

    // Fire-and-forget notification so sending stays instant
    const preview = content.trim().slice(0, 90);
    const senderLabel = currentUser.profile?.displayName || `@${currentUser.username}`;
    prisma.notification
      .findFirst({
        where: {
          userId: peerId,
          type: "DIRECT_MESSAGE",
          isRead: false,
          link: `/messages?tab=conversations&id=${conversation.id}`,
        },
        select: { id: true },
      })
      .then((existing) => {
        if (existing) {
          return prisma.notification.update({
            where: { id: existing.id },
            data: {
              title: `New message from ${senderLabel}`,
              message: preview,
              createdAt: new Date(),
            },
          });
        }
        return prisma.notification.create({
          data: {
            userId: peerId,
            type: "DIRECT_MESSAGE",
            title: `New message from ${senderLabel}`,
            message: preview,
            link: `/messages?tab=conversations&id=${conversation.id}`,
          },
        });
      })
      .catch((err) => console.error("DM notification error:", err));

    return NextResponse.json({
      success: true,
      message: {
        id: message.id,
        content: message.content,
        createdAt: message.createdAt,
        isSender: true,
        isRead: false,
      },
    });
  } catch (error) {
    console.error("Message send error:", error);
    return NextResponse.json({ error: "Failed to send message." }, { status: 500 });
  }
}
