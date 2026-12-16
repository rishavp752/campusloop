import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { targetUserId } = await req.json();
    if (!targetUserId) {
      return NextResponse.json({ error: "Target student ID required." }, { status: 400 });
    }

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
        return NextResponse.json({ message: "Connection request already pending." });
      }
      // Re-send if previously rejected
      await prisma.connectionRequest.update({
        where: { id: existingReq.id },
        data: { status: "PENDING" },
      });
    } else {
      await prisma.connectionRequest.create({
        data: {
          senderId: currentUser.id,
          receiverId: targetUser.id,
          status: "PENDING",
        },
      });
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
