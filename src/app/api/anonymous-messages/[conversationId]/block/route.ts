import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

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

    const otherUserId = isInitiator ? convo.recipientId : convo.senderId;

    await prisma.$transaction(async (tx) => {
      // Create block if not existing
      await tx.anonymousBlock.upsert({
        where: {
          blockerId_blockedId: {
            blockerId: user.id,
            blockedId: otherUserId,
          },
        },
        create: {
          blockerId: user.id,
          blockedId: otherUserId,
        },
        update: {},
      });

      // Update conversation status
      await tx.anonymousConversation.update({
        where: { id: convo.id },
        data: {
          status: "BLOCKED",
          updatedAt: new Date(),
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Anonymous user blocked. This conversation has been terminated.",
    });
  } catch (error) {
    console.error("POST block error:", error);
    return NextResponse.json(
      { error: "Failed to block anonymous conversation" },
      { status: 500 }
    );
  }
}
