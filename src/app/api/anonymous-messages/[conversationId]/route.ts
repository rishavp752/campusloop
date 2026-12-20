import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

// GET: Fetch conversation messages
export async function GET(
  req: Request,
  { params }: { params: { conversationId: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { conversationId } = params;
    if (!conversationId || typeof conversationId !== "string") {
      return NextResponse.json({ error: "Invalid conversation ID" }, { status: 400 });
    }

    const convo = await prisma.anonymousConversation.findUnique({
      where: { id: conversationId },
      include: {
        recipient: {
          select: {
            id: true,
            username: true,
            profile: {
              select: {
                displayName: true,
                avatarUrl: true,
                department: true,
              },
            },
          },
        },
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!convo) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const isInitiator = convo.senderId === user.id;
    const isRecipient = convo.recipientId === user.id;

    if (!isInitiator && !isRecipient) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Format messages: never reveal senderId to recipient!
    const formattedMessages = convo.messages.map((m) => {
      const isMine = isInitiator ? m.isFromInitiator : !m.isFromInitiator;
      return {
        id: m.id,
        content: m.content,
        createdAt: m.createdAt,
        isMine,
        senderLabel: isMine
          ? "You"
          : isInitiator
          ? convo.recipient.profile?.displayName || convo.recipient.username
          : convo.senderAlias,
      };
    });

    const partner = isInitiator
      ? {
          id: convo.recipient.id,
          username: convo.recipient.username,
          displayName: convo.recipient.profile?.displayName || convo.recipient.username,
          avatarUrl: convo.recipient.profile?.avatarUrl,
          department: convo.recipient.profile?.department,
          isAnonymous: false,
        }
      : {
          id: "anonymous",
          username: convo.senderAlias,
          displayName: convo.senderAlias,
          avatarUrl: null,
          department: "Anonymous Student",
          isAnonymous: true,
        };

    return NextResponse.json({
      conversation: {
        id: convo.id,
        role: isInitiator ? "INITIATOR" : "RECIPIENT",
        partner,
        senderAlias: convo.senderAlias,
        status: convo.status,
        isUnlocked: convo.isUnlocked,
        senderMessageCount: convo.senderMessageCount,
        recipientMessageCount: convo.recipientMessageCount,
        myMessageCount: isInitiator ? convo.senderMessageCount : convo.recipientMessageCount,
        otherMessageCount: isInitiator ? convo.recipientMessageCount : convo.senderMessageCount,
        myConsent: isInitiator ? convo.senderConsent : convo.recipientConsent,
        otherConsent: isInitiator ? convo.recipientConsent : convo.senderConsent,
        hasDeclined: convo.senderDeclined || convo.recipientDeclined,
        createdAt: convo.createdAt,
        updatedAt: convo.updatedAt,
      },
      messages: formattedMessages,
    });
  } catch (error) {
    console.error("GET [conversationId] error:", error);
    return NextResponse.json(
      { error: "Failed to load conversation" },
      { status: 500 }
    );
  }
}

// POST: Send a message in an existing conversation
export async function POST(
  req: Request,
  { params }: { params: { conversationId: string } }
) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { conversationId } = params;
    if (!conversationId || typeof conversationId !== "string") {
      return NextResponse.json({ error: "Invalid conversation ID" }, { status: 400 });
    }

    const body = await safeParseJson<{ content?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { content } = body;

    if (!content || typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ error: "Message content cannot be empty" }, { status: 400 });
    }

    const trimmedContent = content.trim();
    if (trimmedContent.length > 1000) {
      return NextResponse.json({ error: "Message is too long (max 1000 characters)" }, { status: 400 });
    }

    const convo = await prisma.anonymousConversation.findUnique({
      where: { id: conversationId },
    });

    if (!convo) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const isInitiator = convo.senderId === user.id;
    const isRecipient = convo.recipientId === user.id;

    if (!isInitiator && !isRecipient) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (convo.status === "ENDED" || convo.status === "BLOCKED") {
      return NextResponse.json(
        { error: "This conversation has ended and no further messages can be sent." },
        { status: 400 }
      );
    }

    const targetUserId = isInitiator ? convo.recipientId : convo.senderId;

    // Check target status and both anonymous & regular blocks
    const [targetUser, isAnonBlocked, isUserBlocked] = await Promise.all([
      prisma.user.findUnique({ where: { id: targetUserId }, select: { status: true } }),
      prisma.anonymousBlock.findFirst({
        where: {
          OR: [
            { blockerId: targetUserId, blockedId: user.id },
            { blockerId: user.id, blockedId: targetUserId },
          ],
        },
      }),
      prisma.block.findFirst({
        where: {
          OR: [
            { blockerId: targetUserId, blockedId: user.id },
            { blockerId: user.id, blockedId: targetUserId },
          ],
        },
      }),
    ]);

    if (!targetUser || targetUser.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "This conversation is no longer available." },
        { status: 403 }
      );
    }

    if (isAnonBlocked || isUserBlocked) {
      return NextResponse.json(
        { error: "Unable to send messages in this conversation." },
        { status: 403 }
      );
    }

    // Atomically enforce initial 2-message limit server-side unless unlocked!
    const newMsg = await prisma.$transaction(async (tx) => {
      const reserved = await tx.anonymousConversation.updateMany({
        where: {
          id: convo.id,
          status: "ACTIVE",
          OR: isInitiator
            ? [{ isUnlocked: true }, { senderMessageCount: { lt: 2 } }]
            : [{ isUnlocked: true }, { recipientMessageCount: { lt: 2 } }],
        },
        data: {
          senderMessageCount: isInitiator ? { increment: 1 } : undefined,
          recipientMessageCount: isRecipient ? { increment: 1 } : undefined,
          updatedAt: new Date(),
        },
      });

      if (reserved.count === 0) {
        return null;
      }

      const msg = await tx.anonymousMessage.create({
        data: {
          conversationId: convo.id,
          senderId: user.id,
          isFromInitiator: isInitiator,
          content: trimmedContent,
        },
      });

      // Notify recipient
      await tx.notification.create({
        data: {
          userId: targetUserId,
          type: "ANONYMOUS_MESSAGE",
          title: isInitiator ? "New Anonymous Message 🤫" : "Reply from Anonymous Conversation 💬",
          message: isInitiator
            ? `New anonymous message: "${trimmedContent.slice(0, 50)}..."`
            : `Someone replied to your anonymous conversation: "${trimmedContent.slice(0, 50)}..."`,
          link: "/messages?tab=anonymous",
        },
      });

      return msg;
    });

    if (!newMsg) {
      return NextResponse.json(
        {
          error:
            "Initial message limit reached (2/2). Both participants must agree to continue before sending more messages.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      message: {
        id: newMsg.id,
        content: newMsg.content,
        createdAt: newMsg.createdAt,
        isMine: true,
        senderLabel: "You",
      },
    });
  } catch (error) {
    console.error("POST [conversationId] error:", error);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 }
    );
  }
}
