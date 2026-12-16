import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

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

    if (action === "DECLINE") {
      const updated = await prisma.anonymousConversation.update({
        where: { id: convo.id },
        data: {
          status: "ENDED",
          senderDeclined: isInitiator ? true : undefined,
          recipientDeclined: isRecipient ? true : undefined,
          updatedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        status: updated.status,
        hasDeclined: true,
        message: "You declined to continue. This anonymous chat is now closed.",
      });
    }

    // action === "CONTINUE"
    const willInitiatorConsent = isInitiator ? true : convo.senderConsent;
    const willRecipientConsent = isRecipient ? true : convo.recipientConsent;
    const shouldUnlock = willInitiatorConsent && willRecipientConsent;

    const updated = await prisma.anonymousConversation.update({
      where: { id: convo.id },
      data: {
        senderConsent: isInitiator ? true : undefined,
        recipientConsent: isRecipient ? true : undefined,
        isUnlocked: shouldUnlock,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      myConsent: true,
      otherConsent: isInitiator ? updated.recipientConsent : updated.senderConsent,
      isUnlocked: updated.isUnlocked,
      status: updated.status,
      message: shouldUnlock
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
