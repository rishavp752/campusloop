import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    // Pending requests received
    const pendingRequests = await prisma.connectionRequest.findMany({
      where: { receiverId: currentUser.id, status: "PENDING" },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            profile: {
              select: {
                displayName: true,
                avatarUrl: true,
                department: true,
                academicYear: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Active connections
    const connections = await prisma.connection.findMany({
      where: {
        OR: [{ userAId: currentUser.id }, { userBId: currentUser.id }],
      },
      include: {
        userA: {
          select: {
            id: true,
            username: true,
            profile: { select: { displayName: true, avatarUrl: true, department: true } },
          },
        },
        userB: {
          select: {
            id: true,
            username: true,
            profile: { select: { displayName: true, avatarUrl: true, department: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formattedConnections = connections.map((c) => {
      const peer = c.userAId === currentUser.id ? c.userB : c.userA;
      return {
        id: c.id,
        connectedAt: c.createdAt,
        peer: {
          id: peer.id,
          username: peer.username,
          displayName: peer.profile?.displayName || peer.username,
          avatarUrl: peer.profile?.avatarUrl,
          department: peer.profile?.department,
        },
      };
    });

    const formattedRequests = pendingRequests.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      sender: {
        id: r.sender.id,
        username: r.sender.username,
        displayName: r.sender.profile?.displayName || r.sender.username,
        avatarUrl: r.sender.profile?.avatarUrl,
        department: r.sender.profile?.department,
        academicYear: r.sender.profile?.academicYear,
      },
    }));

    return NextResponse.json({
      pendingRequests: formattedRequests,
      connections: formattedConnections,
    });
  } catch (error) {
    console.error("Connections GET error:", error);
    return NextResponse.json({ error: "Failed to fetch connections." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{ peerId?: unknown }>(req);
    if (!body || typeof body.peerId !== "string" || !body.peerId.trim()) {
      return NextResponse.json({ error: "Peer ID required." }, { status: 400 });
    }
    const peerId = body.peerId.trim();

    const userAId = currentUser.id < peerId ? currentUser.id : peerId;
    const userBId = currentUser.id < peerId ? peerId : currentUser.id;

    // Delete mutual connection
    await prisma.connection.deleteMany({
      where: {
        userAId,
        userBId,
      },
    });

    return NextResponse.json({ success: true, message: "Connection severed successfully." });
  } catch (error) {
    console.error("Connections DELETE error:", error);
    return NextResponse.json({ error: "Failed to disconnect." }, { status: 500 });
  }
}
