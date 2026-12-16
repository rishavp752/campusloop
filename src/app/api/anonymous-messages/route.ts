import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET: Retrieve all anonymous conversations for current user
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const convos = await prisma.anonymousConversation.findMany({
      where: {
        OR: [{ senderId: user.id }, { recipientId: user.id }],
      },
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
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Format safe response: recipient MUST NOT see sender identity!
    const formatted = convos.map((c) => {
      const isInitiator = c.senderId === user.id;
      const lastMsg = c.messages[0] || null;

      if (isInitiator) {
        return {
          id: c.id,
          role: "INITIATOR" as const,
          partner: {
            id: c.recipient.id,
            username: c.recipient.username,
            displayName: c.recipient.profile?.displayName || c.recipient.username,
            avatarUrl: c.recipient.profile?.avatarUrl,
            department: c.recipient.profile?.department,
            isAnonymous: false,
          },
          senderAlias: c.senderAlias,
          status: c.status,
          isUnlocked: c.isUnlocked,
          myMessageCount: c.senderMessageCount,
          otherMessageCount: c.recipientMessageCount,
          myConsent: c.senderConsent,
          otherConsent: c.recipientConsent,
          hasDeclined: c.senderDeclined || c.recipientDeclined,
          lastMessage: lastMsg
            ? {
                content: lastMsg.content,
                createdAt: lastMsg.createdAt,
                isMine: lastMsg.isFromInitiator,
              }
            : null,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        };
      } else {
        return {
          id: c.id,
          role: "RECIPIENT" as const,
          partner: {
            id: "anonymous",
            username: c.senderAlias,
            displayName: c.senderAlias,
            avatarUrl: `https://api.dicebear.com/7.x/bottts/svg?seed=${c.id}`,
            department: "Anonymous Student",
            isAnonymous: true,
          },
          senderAlias: c.senderAlias,
          status: c.status,
          isUnlocked: c.isUnlocked,
          myMessageCount: c.recipientMessageCount,
          otherMessageCount: c.senderMessageCount,
          myConsent: c.recipientConsent,
          otherConsent: c.senderConsent,
          hasDeclined: c.senderDeclined || c.recipientDeclined,
          lastMessage: lastMsg
            ? {
                content: lastMsg.content,
                createdAt: lastMsg.createdAt,
                isMine: !lastMsg.isFromInitiator,
              }
            : null,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        };
      }
    });

    return NextResponse.json({ conversations: formatted });
  } catch (error) {
    console.error("GET anonymous-messages error:", error);
    return NextResponse.json(
      { error: "Failed to load anonymous conversations" },
      { status: 500 }
    );
  }
}

// POST: Start a new anonymous conversation
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { targetUserId, initialMessage, senderAlias } = body;

    if (!targetUserId || typeof targetUserId !== "string") {
      return NextResponse.json({ error: "Target student is required" }, { status: 400 });
    }

    if (!initialMessage || typeof initialMessage !== "string" || !initialMessage.trim()) {
      return NextResponse.json({ error: "Message content cannot be empty" }, { status: 400 });
    }

    if (initialMessage.trim().length > 1000) {
      return NextResponse.json({ error: "Message is too long (max 1000 characters)" }, { status: 400 });
    }

    if (user.id === targetUserId) {
      return NextResponse.json(
        { error: "You cannot start an anonymous conversation with yourself" },
        { status: 400 }
      );
    }

    // Check if target user exists and allows anonymous messages
    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: { settings: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Target student not found" }, { status: 404 });
    }

    if (targetUser.settings && targetUser.settings.allowAnonymousMessages === false) {
      return NextResponse.json(
        { error: "This student has opted out of receiving anonymous messages" },
        { status: 403 }
      );
    }

    // Check for anonymous block
    const isBlocked = await prisma.anonymousBlock.findFirst({
      where: {
        OR: [
          { blockerId: targetUserId, blockedId: user.id },
          { blockerId: user.id, blockedId: targetUserId },
        ],
      },
    });

    if (isBlocked) {
      return NextResponse.json(
        { error: "Unable to send anonymous message to this student" },
        { status: 403 }
      );
    }

    // Check if an active conversation already exists between these two
    let conversation = await prisma.anonymousConversation.findUnique({
      where: {
        senderId_recipientId: {
          senderId: user.id,
          recipientId: targetUserId,
        },
      },
    });

    const chosenAlias = senderAlias?.trim() || "Secret Admirer";

    if (conversation) {
      if (conversation.status === "ENDED" || conversation.status === "BLOCKED") {
        return NextResponse.json(
          { error: "This anonymous conversation has already ended" },
          { status: 400 }
        );
      }

      // Check message limit if not unlocked
      if (!conversation.isUnlocked && conversation.senderMessageCount >= 2) {
        return NextResponse.json(
          {
            error:
              "Initial message limit reached (2/2). Both participants must agree to continue before sending more messages.",
          },
          { status: 403 }
        );
      }

      // Append message to existing convo
      const newMsg = await prisma.$transaction(async (tx) => {
        const msg = await tx.anonymousMessage.create({
          data: {
            conversationId: conversation!.id,
            senderId: user.id,
            isFromInitiator: true,
            content: initialMessage.trim(),
          },
        });

        await tx.anonymousConversation.update({
          where: { id: conversation!.id },
          data: {
            senderMessageCount: { increment: 1 },
            updatedAt: new Date(),
          },
        });

        await tx.notification.create({
          data: {
            userId: targetUserId,
            type: "ANONYMOUS_MESSAGE",
            title: "New Anonymous Message 🤫",
            message: `You received an anonymous message from "${conversation!.senderAlias}".`,
            link: "/messages?tab=anonymous",
          },
        });

        return msg;
      });

      return NextResponse.json({
        success: true,
        conversationId: conversation.id,
        message: newMsg,
      });
    }

    // Create new conversation with initial message
    const result = await prisma.$transaction(async (tx) => {
      const convo = await tx.anonymousConversation.create({
        data: {
          senderId: user.id,
          recipientId: targetUserId,
          senderAlias: chosenAlias,
          senderMessageCount: 1,
          recipientMessageCount: 0,
          status: "ACTIVE",
          isUnlocked: false,
        },
      });

      const msg = await tx.anonymousMessage.create({
        data: {
          conversationId: convo.id,
          senderId: user.id,
          isFromInitiator: true,
          content: initialMessage.trim(),
        },
      });

      await tx.notification.create({
        data: {
          userId: targetUserId,
          type: "ANONYMOUS_MESSAGE",
          title: "New Anonymous Message 🤫",
          message: `Someone sent you an anonymous message: "${initialMessage.trim().slice(0, 60)}..."`,
          link: "/messages?tab=anonymous",
        },
      });

      return { convo, msg };
    });

    return NextResponse.json({
      success: true,
      conversationId: result.convo.id,
      message: result.msg,
    });
  } catch (error) {
    console.error("POST anonymous-messages error:", error);
    return NextResponse.json(
      { error: "Failed to send anonymous message" },
      { status: 500 }
    );
  }
}
