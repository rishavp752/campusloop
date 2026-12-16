import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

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
          avatarUrl: `https://api.dicebear.com/7.x/bottts/svg?seed=${convo.id}`,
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
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { conversationId } = params;
    const body = await req.json();
    const { content } = body;

    if (!content || typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ error: "Message content cannot be empty" }, { status: 400 });
    }

    if (content.trim().length > 1000) {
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

    // Enforce initial 2-message limit strictly server-side unless unlocked!
    if (!convo.isUnlocked) {
      if (isInitiator && convo.senderMessageCount >= 2) {
        return NextResponse.json(
          {
            error:
              "Initial message limit reached (2/2). Both participants must agree to continue before sending more messages.",
          },
          { status: 403 }
        );
      }

      if (isRecipient && convo.recipientMessageCount >= 2) {
        return NextResponse.json(
          {
            error:
              "Initial message limit reached (2/2). Both participants must agree to continue before sending more messages.",
          },
          { status: 403 }
        );
      }
    }

    // Create message and increment count
    const targetUserId = isInitiator ? convo.recipientId : convo.senderId;

    const newMsg = await prisma.$transaction(async (tx) => {
      const msg = await tx.anonymousMessage.create({
        data: {
          conversationId: convo.id,
          senderId: user.id,
          isFromInitiator: isInitiator,
          content: content.trim(),
        },
      });

      await tx.anonymousConversation.update({
        where: { id: convo.id },
        data: {
          senderMessageCount: isInitiator ? { increment: 1 } : undefined,
          recipientMessageCount: isRecipient ? { increment: 1 } : undefined,
          updatedAt: new Date(),
        },
      });

      // Notify recipient
      await tx.notification.create({
        data: {
          userId: targetUserId,
          type: "ANONYMOUS_MESSAGE",
          title: isInitiator ? "New Anonymous Message 🤫" : "Reply from Anonymous Conversation 💬",
          message: isInitiator
            ? `New anonymous message: "${content.trim().slice(0, 50)}..."`
            : `Someone replied to your anonymous conversation: "${content.trim().slice(0, 50)}..."`,
          link: "/messages?tab=anonymous",
        },
      });

      return msg;
    });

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
