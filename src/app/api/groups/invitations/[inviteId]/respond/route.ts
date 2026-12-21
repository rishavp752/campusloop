import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export async function POST(
  req: Request,
  { params }: { params: { inviteId: string } }
) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{ action?: unknown }>(req);
    const action = typeof body?.action === "string" ? body.action.toUpperCase() : "";
    if (action !== "ACCEPT" && action !== "DECLINE" && action !== "IGNORE") {
      return NextResponse.json({ error: "Invalid action. Choose ACCEPT or DECLINE." }, { status: 400 });
    }

    const invite = await prisma.groupInvitation.findUnique({
      where: { id: params.inviteId },
      include: { group: { select: { id: true, name: true } } },
    });

    if (!invite) {
      return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
    }

    if (invite.inviteeId !== user.id) {
      return NextResponse.json({ error: "This invitation does not belong to you." }, { status: 403 });
    }

    if (invite.status !== "PENDING") {
      return NextResponse.json({ error: "This invitation has already been handled." }, { status: 409 });
    }

    if (action === "DECLINE" || action === "IGNORE") {
      const updated = await prisma.groupInvitation.updateMany({
        where: { id: invite.id, inviteeId: user.id, status: "PENDING" },
        data: { status: "DECLINED", respondedAt: new Date() },
      });
      if (updated.count === 0) {
        return NextResponse.json({ error: "This invitation has already been handled." }, { status: 409 });
      }
      return NextResponse.json({
        success: true,
        status: "DECLINED",
        message: `Ignored invitation to "${invite.group.name}".`,
      });
    }

    // ACCEPT: Atomically mark accepted, upsert membership, post join system message
    const accepted = await prisma.$transaction(async (tx) => {
      const updateRes = await tx.groupInvitation.updateMany({
        where: { id: invite.id, inviteeId: user.id, status: "PENDING" },
        data: { status: "ACCEPTED", respondedAt: new Date() },
      });
      if (updateRes.count === 0) return false;

      await tx.groupMember.upsert({
        where: {
          groupId_userId: {
            groupId: invite.groupId,
            userId: user.id,
          },
        },
        create: {
          groupId: invite.groupId,
          userId: user.id,
          role: "MEMBER",
        },
        update: {},
      });

      await tx.groupMessage.create({
        data: {
          groupId: invite.groupId,
          senderId: user.id,
          isSystem: true,
          content: `@${user.username} accepted the invite and joined the group.`,
        },
      });

      await tx.group.update({
        where: { id: invite.groupId },
        data: { updatedAt: new Date() },
      });

      return true;
    });

    if (!accepted) {
      return NextResponse.json({ error: "This invitation has already been handled." }, { status: 409 });
    }

    prisma.notification
      .create({
        data: {
          userId: invite.inviterId,
          type: "GROUP_INVITE_ACCEPTED",
          title: "Group Invite Accepted",
          message: `@${user.username} joined "${invite.group.name}".`,
          link: "/groups",
        },
      })
      .catch((err) => console.error("Invite accept notification error:", err));

    return NextResponse.json({
      success: true,
      status: "ACCEPTED",
      groupId: invite.groupId,
      message: `Joined "${invite.group.name}"!`,
    });
  } catch (error) {
    console.error("Group invite respond error:", error);
    return NextResponse.json({ error: "Failed to respond to invitation." }, { status: 500 });
  }
}
