import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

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

    const body = await safeParseJson<{ action?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const { action } = body;

    if (action !== "CONTINUE" && action !== "DECLINE") {
      return NextResponse.json(
        { error: "Invalid action. Must be 'CONTINUE' or 'DECLINE'." },
        { status: 400 }
      );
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
        { error: "This conversation has already ended." },
        { status: 400 }
      );
    }

    const otherUserId = isInitiator ? convo.recipientId : convo.senderId;
    const [isAnonBlocked, isUserBlocked] = await Promise.all([
      prisma.anonymousBlock.findFirst({
        where: {
          OR: [
            { blockerId: otherUserId, blockedId: user.id },
            { blockerId: user.id, blockedId: otherUserId },
          ],
        },
      }),
      prisma.block.findFirst({
        where: {
          OR: [
            { blockerId: otherUserId, blockedId: user.id },
            { blockerId: user.id, blockedId: otherUserId },
          ],
        },
      }),
    ]);

    if (isAnonBlocked || isUserBlocked) {
      return NextResponse.json(
        { error: "Unable to continue this conversation." },
        { status: 403 }
      );
    }

    if (action === "DECLINE") {
      const updated = await prisma.anonymousConversation.updateMany({
        where: { id: convo.id, status: "ACTIVE" },
        data: {
          status: "ENDED",
          senderDeclined: isInitiator ? true : undefined,
          recipientDeclined: isRecipient ? true : undefined,
          updatedAt: new Date(),
        },
      });

      if (updated.count === 0) {
        return NextResponse.json(
          { error: "This conversation has already ended." },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        status: "ENDED",
        hasDeclined: true,
        message: "You declined to continue. This anonymous chat is now closed.",
      });
    }

    // action === "CONTINUE"
    const updated = await prisma.$transaction(async (tx) => {
      const mark = await tx.anonymousConversation.updateMany({
        where: { id: convo.id, status: "ACTIVE" },
        data: {
          senderConsent: isInitiator ? true : undefined,
          recipientConsent: isRecipient ? true : undefined,
          updatedAt: new Date(),
        },
      });
      if (mark.count === 0) return null;

      const latest = await tx.anonymousConversation.findUnique({ where: { id: convo.id } });
      if (!latest) return null;

      if (latest.senderConsent && latest.recipientConsent && !latest.isUnlocked) {
        return tx.anonymousConversation.update({
          where: { id: convo.id },
          data: { isUnlocked: true, updatedAt: new Date() },
        });
      }
      return latest;
    });

    if (!updated) {
      return NextResponse.json(
        { error: "This conversation has already ended." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      myConsent: true,
      otherConsent: isInitiator ? updated.recipientConsent : updated.senderConsent,
      isUnlocked: updated.isUnlocked,
      status: updated.status,
      message: updated.isUnlocked
        ? "Both participants agreed! The conversation is now unlocked for unlimited messages."
        : "Your consent has been recorded. Waiting for the other participant to agree.",
    });
  } catch (error) {
    console.error("POST consent error:", error);
    return NextResponse.json(
      { error: "Failed to update continuation consent" },
      { status: 500 }
    );
  }
}
