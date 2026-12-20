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

    const body = await safeParseJson<{ targetUserId?: unknown }>(req);
    if (!body || typeof body.targetUserId !== "string" || !body.targetUserId.trim()) {
      return NextResponse.json({ error: "Target student ID required." }, { status: 400 });
    }
    const targetUserId = body.targetUserId.trim();

    if (currentUser.id === targetUserId) {
      return NextResponse.json({ error: "Cannot connect with yourself." }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: { profile: true },
    });

    if (!targetUser || targetUser.status === "SUSPENDED") {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    // Check if either user has blocked the other
    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: currentUser.id, blockedId: targetUser.id },
          { blockerId: targetUser.id, blockedId: currentUser.id },
        ],
      },
    });
    if (block) {
      return NextResponse.json({ error: "Unable to send a connection request to this student." }, { status: 403 });
    }

    // Check if already connected
    const existingConnection = await prisma.connection.findFirst({
      where: {
        OR: [
          { userAId: currentUser.id, userBId: targetUser.id },
          { userAId: targetUser.id, userBId: currentUser.id },
        ],
      },
    });

    if (existingConnection) {
      return NextResponse.json({ error: "Already connected with this student." }, { status: 400 });
    }

    // Check if target already sent a pending request to currentUser
    const reverseReq = await prisma.connectionRequest.findUnique({
      where: {
        senderId_receiverId: {
          senderId: targetUser.id,
          receiverId: currentUser.id,
        },
      },
    });
    if (reverseReq && reverseReq.status === "PENDING") {
      return NextResponse.json({
        success: true,
        message: "This student already sent you a request — check your Messages tab to accept it.",
        status: "PENDING_RECEIVED",
      });
    }

    // Check existing request
    const existingReq = await prisma.connectionRequest.findUnique({
      where: {
        senderId_receiverId: {
          senderId: currentUser.id,
          receiverId: targetUser.id,
        },
      },
    });

    if (existingReq) {
      if (existingReq.status === "PENDING") {
        return NextResponse.json({
          success: true,
          message: "Connection request already pending.",
          status: "PENDING_SENT",
        });
      }
      // Re-send if previously rejected
      await prisma.connectionRequest.update({
        where: { id: existingReq.id },
        data: { status: "PENDING" },
      });
    } else {
      try {
        await prisma.connectionRequest.create({
          data: {
            senderId: currentUser.id,
            receiverId: targetUser.id,
            status: "PENDING",
          },
        });
      } catch (err: any) {
        if (err?.code === "P2002") {
          return NextResponse.json({
            success: true,
            message: "Connection request already pending.",
            status: "PENDING_SENT",
          });
        }
        throw err;
      }
    }

    // Notify receiver
    await prisma.notification.create({
      data: {
        userId: targetUser.id,
        type: "CONNECTION_REQUEST",
        title: "New Connection Request",
        message: `${currentUser.profile?.displayName || currentUser.username} sent you a connection request.`,
        link: "/messages",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Connection request sent.",
      status: "PENDING_SENT",
    });
  } catch (error) {
    console.error("Connection request error:", error);
    return NextResponse.json({ error: "Failed to send request." }, { status: 500 });
  }
}
