import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

type MemberAction =
  | "PROMOTE"
  | "DEMOTE"
  | "MUTE"
  | "UNMUTE"
  | "REMOVE"
  | "KICK"
  | "TRANSFER_OWNER"
  | "LEAVE";

// POST: Telegram-style member management (promote, demote, mute, unmute, kick, transfer ownership, leave)
export async function POST(
  req: Request,
  { params }: { params: { groupId: string } }
) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{ action?: unknown; targetUserId?: unknown }>(req);
    const action = typeof body?.action === "string" ? body.action.trim().toUpperCase() as MemberAction : null;
    const targetUserId = typeof body?.targetUserId === "string" ? body.targetUserId.trim() : "";

    const validActions: MemberAction[] = [
      "PROMOTE",
      "DEMOTE",
      "MUTE",
      "UNMUTE",
      "REMOVE",
      "KICK",
      "TRANSFER_OWNER",
      "LEAVE",
    ];
    if (!action || !validActions.includes(action)) {
      return NextResponse.json({ error: "Invalid member action." }, { status: 400 });
    }

    const [group, myMembership] = await Promise.all([
      prisma.group.findUnique({ where: { id: params.groupId } }),
      prisma.groupMember.findUnique({
        where: { groupId_userId: { groupId: params.groupId, userId: user.id } },
      }),
    ]);

    if (!group) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }
    if (!myMembership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    // Handle LEAVE self
    if (action === "LEAVE") {
      const memberCount = await prisma.groupMember.count({
        where: { groupId: group.id },
      });

      if (myMembership.role === "OWNER" && memberCount > 1) {
        return NextResponse.json(
          {
            error:
              "Transfer ownership to another member before leaving, or delete the group.",
          },
          { status: 400 }
        );
      }

      if (memberCount <= 1) {
        await prisma.group.delete({ where: { id: group.id } });
        return NextResponse.json({
          success: true,
          groupDeleted: true,
          message: "You left the group and it was removed since no members remained.",
        });
      }

      await prisma.$transaction([
        prisma.groupMessage.create({
          data: {
            groupId: group.id,
            senderId: user.id,
            isSystem: true,
            content: `@${user.username} left the group.`,
          },
        }),
        prisma.groupMember.delete({ where: { id: myMembership.id } }),
      ]);

      return NextResponse.json({ success: true, message: "You left the group." });
    }

    // All other actions require a target user different from self
    if (!targetUserId || targetUserId === user.id) {
      return NextResponse.json({ error: "Please select a valid target member." }, { status: 400 });
    }

    const targetMembership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: group.id, userId: targetUserId } },
      include: { user: { select: { id: true, username: true } } },
    });

    if (!targetMembership) {
      return NextResponse.json({ error: "Member not found in this group." }, { status: 404 });
    }

    const targetUsername = targetMembership.user.username;
    const isOwner = myMembership.role === "OWNER";
    const isAdmin = myMembership.role === "ADMIN";

    if (action === "PROMOTE") {
      if (!isOwner) {
        return NextResponse.json({ error: "Only the group owner can promote admins." }, { status: 403 });
      }
      if (targetMembership.role === "ADMIN") {
        return NextResponse.json({ error: `@${targetUsername} is already an admin.` }, { status: 400 });
      }
      await prisma.$transaction([
        prisma.groupMember.update({
          where: { id: targetMembership.id },
          data: { role: "ADMIN", isMuted: false },
        }),
        prisma.groupMessage.create({
          data: {
            groupId: group.id,
            senderId: user.id,
            isSystem: true,
            content: `@${user.username} promoted @${targetUsername} to Admin.`,
          },
        }),
      ]);
      return NextResponse.json({ success: true, message: `@${targetUsername} promoted to Admin.` });
    }

    if (action === "DEMOTE") {
      if (!isOwner) {
        return NextResponse.json({ error: "Only the group owner can demote admins." }, { status: 403 });
      }
      if (targetMembership.role !== "ADMIN") {
        return NextResponse.json({ error: `@${targetUsername} is not an admin.` }, { status: 400 });
      }
      await prisma.$transaction([
        prisma.groupMember.update({
          where: { id: targetMembership.id },
          data: { role: "MEMBER" },
        }),
        prisma.groupMessage.create({
          data: {
            groupId: group.id,
            senderId: user.id,
            isSystem: true,
            content: `@${user.username} removed admin role from @${targetUsername}.`,
          },
        }),
      ]);
      return NextResponse.json({ success: true, message: `@${targetUsername} is now a Member.` });
    }

    if (action === "TRANSFER_OWNER") {
      if (!isOwner) {
        return NextResponse.json({ error: "Only the group owner can transfer ownership." }, { status: 403 });
      }
      await prisma.$transaction([
        prisma.group.update({
          where: { id: group.id },
          data: { ownerId: targetUserId },
        }),
        prisma.groupMember.update({
          where: { id: targetMembership.id },
          data: { role: "OWNER", isMuted: false },
        }),
        prisma.groupMember.update({
          where: { id: myMembership.id },
          data: { role: "ADMIN" },
        }),
        prisma.groupMessage.create({
          data: {
            groupId: group.id,
            senderId: user.id,
            isSystem: true,
            content: `@${user.username} transferred group ownership to @${targetUsername}.`,
          },
        }),
      ]);
      return NextResponse.json({
        success: true,
        message: `Ownership transferred to @${targetUsername}.`,
      });
    }

    // MUTE / UNMUTE / REMOVE / KICK
    const canModerateTarget =
      (isOwner && targetMembership.role !== "OWNER") ||
      (isAdmin && targetMembership.role === "MEMBER");

    if (!canModerateTarget) {
      return NextResponse.json(
        { error: "You do not have permission to manage this member." },
        { status: 403 }
      );
    }

    if (action === "MUTE" || action === "UNMUTE") {
      const nextMuted = action === "MUTE";
      await prisma.$transaction([
        prisma.groupMember.update({
          where: { id: targetMembership.id },
          data: { isMuted: nextMuted },
        }),
        prisma.groupMessage.create({
          data: {
            groupId: group.id,
            senderId: user.id,
            isSystem: true,
            content: nextMuted
              ? `@${user.username} muted @${targetUsername}.`
              : `@${user.username} unmuted @${targetUsername}.`,
          },
        }),
      ]);
      return NextResponse.json({
        success: true,
        message: nextMuted ? `@${targetUsername} muted.` : `@${targetUsername} unmuted.`,
      });
    }

    // REMOVE or KICK
    await prisma.$transaction([
      prisma.groupMessage.create({
        data: {
          groupId: group.id,
          senderId: user.id,
          isSystem: true,
          content: `@${user.username} removed @${targetUsername} from the group.`,
        },
      }),
      prisma.groupMember.delete({ where: { id: targetMembership.id } }),
    ]);

    return NextResponse.json({
      success: true,
      message: `@${targetUsername} removed from the group.`,
    });
  } catch (error) {
    console.error("Group member action POST error:", error);
    return NextResponse.json({ error: "Failed to update group member." }, { status: 500 });
  }
}
