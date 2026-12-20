import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

// DELETE: Delete a group message based on role hierarchy & clear pin if needed
export async function DELETE(
  req: Request,
  { params }: { params: { groupId: string; messageId: string } }
) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const [group, myMembership, msg] = await Promise.all([
      prisma.group.findUnique({
        where: { id: params.groupId },
        select: { id: true, pinnedMessageId: true },
      }),
      prisma.groupMember.findUnique({
        where: {
          groupId_userId: { groupId: params.groupId, userId: user.id },
        },
      }),
      prisma.groupMessage.findFirst({
        where: { id: params.messageId, groupId: params.groupId },
      }),
    ]);

    if (!group) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }
    if (!myMembership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
    if (!msg) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    const isMine = msg.senderId === user.id;
    let allowed = false;

    if (myMembership.role === "OWNER") {
      allowed = true;
    } else if (myMembership.role === "ADMIN") {
      if (isMine) {
        allowed = true;
      } else {
        const senderMembership = await prisma.groupMember.findUnique({
          where: {
            groupId_userId: { groupId: params.groupId, userId: msg.senderId },
          },
          select: { role: true },
        });
        // Admins can delete messages from regular members (or users who already left), not from Owner or fellow Admins
        if (!senderMembership || senderMembership.role === "MEMBER") {
          allowed = !msg.isSystem;
        }
      }
    } else if (isMine && !msg.isSystem) {
      allowed = true;
    }

    if (!allowed) {
      return NextResponse.json(
        { error: "You do not have permission to delete this message." },
        { status: 403 }
      );
    }

    await prisma.$transaction(async (tx) => {
      if (group.pinnedMessageId === msg.id) {
        await tx.group.update({
          where: { id: group.id },
          data: { pinnedMessageId: null },
        });
      }
      await tx.groupMessage.delete({ where: { id: msg.id } });
    });

    return NextResponse.json({
      success: true,
      unpinned: group.pinnedMessageId === msg.id,
      message: "Message deleted.",
    });
  } catch (error) {
    console.error("Group message DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete message." }, { status: 500 });
  }
}
