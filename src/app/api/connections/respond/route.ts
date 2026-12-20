import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{ requestId?: unknown; action?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    const requestId = typeof body.requestId === "string" ? body.requestId.trim() : "";
    const action = typeof body.action === "string" ? body.action : "";

    if (!requestId || (action !== "ACCEPT" && action !== "REJECT")) {
      return NextResponse.json({ error: "Valid request ID and action required." }, { status: 400 });
    }

    const request = await prisma.connectionRequest.findUnique({
      where: { id: requestId },
      include: {
        sender: {
          select: { id: true, username: true, profile: { select: { displayName: true } } },
        },
      },
    });

    if (!request || request.receiverId !== currentUser.id) {
      return NextResponse.json({ error: "Connection request not found." }, { status: 404 });
    }

    if (request.status !== "PENDING") {
      return NextResponse.json({ error: "This connection request has already been handled." }, { status: 409 });
    }

    if (action === "REJECT") {
      const updated = await prisma.connectionRequest.updateMany({
        where: { id: request.id, status: "PENDING" },
        data: { status: "REJECTED" },
      });
      if (updated.count === 0) {
        return NextResponse.json({ error: "This connection request has already been handled." }, { status: 409 });
      }
      return NextResponse.json({ success: true, action: "REJECTED" });
    }

    // Check if either user blocked the other before accepting
    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: currentUser.id, blockedId: request.senderId },
          { blockerId: request.senderId, blockedId: currentUser.id },
        ],
      },
    });
    if (block) {
      return NextResponse.json({ error: "Cannot accept a request from a blocked student." }, { status: 403 });
    }

    const userAId = request.senderId < currentUser.id ? request.senderId : currentUser.id;
    const userBId = request.senderId < currentUser.id ? currentUser.id : request.senderId;

    const accepted = await prisma.$transaction(async (tx) => {
      // Atomically claim PENDING request
      const updateRes = await tx.connectionRequest.updateMany({
        where: { id: request.id, status: "PENDING" },
        data: { status: "ACCEPTED" },
      });
      if (updateRes.count === 0) return false;

      // Create mutual connection
      await tx.connection.upsert({
        where: {
          userAId_userBId: { userAId, userBId },
        },
        create: { userAId, userBId },
        update: {},
      });

      // Create or get conversation
      await tx.conversation.upsert({
        where: {
          userAId_userBId: { userAId, userBId },
        },
        create: { userAId, userBId },
        update: {},
      });

      // Notify original sender that request was accepted
      await tx.notification.create({
        data: {
          userId: request.senderId,
          type: "CONNECTION_ACCEPTED",
          title: "Connection Accepted! 🎉",
          message: `${currentUser.profile?.displayName || currentUser.username} accepted your connection. You can now chat!`,
          link: "/messages",
        },
      });
      return true;
    });

    if (!accepted) {
      return NextResponse.json({ error: "This connection request has already been handled." }, { status: 409 });
    }

    return NextResponse.json({ success: true, action: "ACCEPTED" });
  } catch (error) {
    console.error("Connection respond error:", error);
    return NextResponse.json({ error: "Failed to respond." }, { status: 500 });
  }
}
