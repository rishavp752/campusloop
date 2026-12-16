import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { requestId, action } = await req.json(); // action: "ACCEPT" | "REJECT"
    if (!requestId || !action) {
      return NextResponse.json({ error: "Request ID and action required." }, { status: 400 });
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

    if (action === "REJECT") {
      await prisma.connectionRequest.update({
        where: { id: request.id },
        data: { status: "REJECTED" },
      });
      return NextResponse.json({ success: true, action: "REJECTED" });
    }

    if (action === "ACCEPT") {
      const userAId = request.senderId < currentUser.id ? request.senderId : currentUser.id;
      const userBId = request.senderId < currentUser.id ? currentUser.id : request.senderId;

      await prisma.$transaction(async (tx) => {
        // Update request
        await tx.connectionRequest.update({
          where: { id: request.id },
          data: { status: "ACCEPTED" },
        });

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
      });

      return NextResponse.json({ success: true, action: "ACCEPTED" });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (error) {
    console.error("Connection respond error:", error);
    return NextResponse.json({ error: "Failed to respond." }, { status: 500 });
  }
}
