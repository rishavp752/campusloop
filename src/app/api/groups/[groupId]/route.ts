import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";
import { sanitizeAccentColor, sanitizeSlowMode } from "@/lib/groups";

export const dynamic = "force-dynamic";

// GET: Retrieve full group details (STRICTLY members only!)
export async function GET(
  _req: Request,
  { params }: { params: { groupId: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const membership = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId: params.groupId,
          userId: user.id,
        },
      },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "Access denied. You must accept an invitation to view this private group." },
        { status: 403 }
      );
    }

    const isPrivileged = membership.role === "OWNER" || membership.role === "ADMIN";

    const [group, members, messages, pendingInvites] = await Promise.all([
      prisma.group.findUnique({ where: { id: params.groupId } }),
      prisma.groupMember.findMany({
        where: { groupId: params.groupId },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              lastSeenAt: true,
              profile: {
                select: {
                  displayName: true,
                  avatarUrl: true,
                  college: true,
                  department: true,
                },
              },
            },
          },
        },
      }),
      prisma.groupMessage.findMany({
        where: { groupId: params.groupId },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          sender: {
            select: {
              id: true,
              username: true,
              profile: { select: { displayName: true, avatarUrl: true } },
            },
          },
        },
      }),
      isPrivileged || false
        ? prisma.groupInvitation.findMany({
            where: { groupId: params.groupId, status: "PENDING" },
            orderBy: { createdAt: "desc" },
            include: {
              invitee: {
                select: {
                  id: true,
                  username: true,
                  profile: { select: { displayName: true, avatarUrl: true } },
                },
              },
              inviter: { select: { username: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    if (!group) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }

    const pinnedMessage = group.pinnedMessageId
      ? await prisma.groupMessage.findFirst({
          where: { id: group.pinnedMessageId, groupId: group.id },
          include: {
            sender: {
              select: {
                username: true,
                profile: { select: { displayName: true } },
              },
            },
          },
        })
      : null;

    const roleOrder: Record<string, number> = { OWNER: 0, ADMIN: 1, MEMBER: 2 };
    const memberRoleMap = new Map(members.map((m) => [m.userId, m.role]));
    const onlineCutoff = Date.now() - 5 * 60 * 1000;

    return NextResponse.json({
      group: {
        id: group.id,
        name: group.name,
        description: group.description || "",
        accentColor: group.accentColor,
        ownerId: group.ownerId,
        allowMembersInvite: group.allowMembersInvite,
        onlyAdminsMessage: group.onlyAdminsMessage,
        slowModeSeconds: group.slowModeSeconds,
        pinnedMessageId: group.pinnedMessageId,
        pinnedMessage: pinnedMessage
          ? {
              id: pinnedMessage.id,
              content: pinnedMessage.content,
              senderName:
                pinnedMessage.sender.profile?.displayName || pinnedMessage.sender.username,
              createdAt: pinnedMessage.createdAt,
            }
          : null,
        myRole: membership.role,
        myMuted: membership.isMuted,
        myLastMessageAt: membership.lastMessageAt,
        createdAt: group.createdAt,
      },
      members: members
        .map((m) => ({
          id: m.id,
          userId: m.user.id,
          username: m.user.username,
          displayName: m.user.profile?.displayName || m.user.username,
          avatarUrl: m.user.profile?.avatarUrl || null,
          college: m.user.profile?.college || "",
          role: m.role,
          isMuted: m.isMuted,
          isOnline: Boolean(m.user.lastSeenAt && m.user.lastSeenAt.getTime() >= onlineCutoff),
          joinedAt: m.joinedAt,
        }))
        .sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9)),
      invitations: pendingInvites.map((inv) => ({
        id: inv.id,
        inviteeId: inv.invitee.id,
        username: inv.invitee.username,
        displayName: inv.invitee.profile?.displayName || inv.invitee.username,
        avatarUrl: inv.invitee.profile?.avatarUrl || null,
        inviterUsername: inv.inviter.username,
        createdAt: inv.createdAt,
      })),
      messages: messages.reverse().map((msg) => ({
        id: msg.id,
        content: msg.content,
        isSystem: msg.isSystem,
        createdAt: msg.createdAt,
        isMine: msg.senderId === user.id,
        sender: {
          id: msg.sender.id,
          username: msg.sender.username,
          displayName: msg.sender.profile?.displayName || msg.sender.username,
          avatarUrl: msg.sender.profile?.avatarUrl || null,
          role: memberRoleMap.get(msg.senderId) || "MEMBER",
        },
      })),
    });
  } catch (error) {
    console.error("Group detail GET error:", error);
    return NextResponse.json({ error: "Failed to fetch group." }, { status: 500 });
  }
}

// PATCH: Update Telegram-style group settings, info, or pin/unpin message (OWNER / ADMIN only)
export async function PATCH(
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

    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: params.groupId, userId: user.id } },
    });
    if (!membership || (membership.role !== "OWNER" && membership.role !== "ADMIN")) {
      return NextResponse.json(
        { error: "Only the group owner or admins can change group controls." },
        { status: 403 }
      );
    }

    const body = await safeParseJson<{
      name?: unknown;
      description?: unknown;
      accentColor?: unknown;
      allowMembersInvite?: unknown;
      onlyAdminsMessage?: unknown;
      slowModeSeconds?: unknown;
      pinnedMessageId?: unknown;
    }>(req);

    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const existing = await prisma.group.findUnique({ where: { id: params.groupId } });
    if (!existing) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }

    const updateData: Record<string, any> = {};
    const notices: string[] = [];

    if (body.name !== undefined) {
      const cleanName = safeTrim(body.name, 60);
      if (cleanName.length < 2) {
        return NextResponse.json({ error: "Group name must be at least 2 characters." }, { status: 400 });
      }
      if (cleanName !== existing.name) {
        updateData.name = cleanName;
        notices.push(`@${user.username} renamed the group to "${cleanName}".`);
      }
    }

    if (body.description !== undefined) {
      updateData.description = safeTrim(body.description, 300) || null;
    }

    if (body.accentColor !== undefined) {
      updateData.accentColor = sanitizeAccentColor(body.accentColor);
    }

    if (typeof body.allowMembersInvite === "boolean" && body.allowMembersInvite !== existing.allowMembersInvite) {
      updateData.allowMembersInvite = body.allowMembersInvite;
      notices.push(
        body.allowMembersInvite
          ? `@${user.username} allowed members to send invitations.`
          : `@${user.username} restricted invitations to admins only.`
      );
    }

    if (typeof body.onlyAdminsMessage === "boolean" && body.onlyAdminsMessage !== existing.onlyAdminsMessage) {
      updateData.onlyAdminsMessage = body.onlyAdminsMessage;
      notices.push(
        body.onlyAdminsMessage
          ? `@${user.username} enabled announcement mode (only admins can message).`
          : `@${user.username} enabled messaging for all members.`
      );
    }

    if (body.slowModeSeconds !== undefined) {
      const nextSlow = sanitizeSlowMode(body.slowModeSeconds);
      if (nextSlow !== existing.slowModeSeconds) {
        updateData.slowModeSeconds = nextSlow;
        notices.push(
          nextSlow > 0
            ? `@${user.username} set slow mode to ${nextSlow}s.`
            : `@${user.username} turned off slow mode.`
        );
      }
    }

    if (body.pinnedMessageId !== undefined) {
      if (body.pinnedMessageId === null || body.pinnedMessageId === "") {
        updateData.pinnedMessageId = null;
        if (existing.pinnedMessageId) {
          notices.push(`@${user.username} unpinned the message.`);
        }
      } else if (typeof body.pinnedMessageId === "string") {
        const msg = await prisma.groupMessage.findFirst({
          where: { id: body.pinnedMessageId, groupId: existing.id },
          select: { id: true, content: true },
        });
        if (!msg) {
          return NextResponse.json({ error: "Message not found in this group." }, { status: 404 });
        }
        updateData.pinnedMessageId = msg.id;
        notices.push(`@${user.username} pinned a message.`);
      }
    }

    const updated = await prisma.group.update({
      where: { id: existing.id },
      data: updateData,
    });

    for (const content of notices) {
      await prisma.groupMessage.create({
        data: {
          groupId: existing.id,
          senderId: user.id,
          isSystem: true,
          content,
        },
      });
    }

    return NextResponse.json({
      success: true,
      group: updated,
      message: "Group settings updated.",
    });
  } catch (error) {
    console.error("Group PATCH error:", error);
    return NextResponse.json({ error: "Failed to update group settings." }, { status: 500 });
  }
}

// DELETE: Permanently delete group (OWNER only)
export async function DELETE(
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

    const group = await prisma.group.findUnique({ where: { id: params.groupId } });
    if (!group) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }

    if (group.ownerId !== user.id) {
      return NextResponse.json(
        { error: "Only the group creator/owner can delete this group." },
        { status: 403 }
      );
    }

    await prisma.group.delete({ where: { id: group.id } });
    return NextResponse.json({ success: true, message: "Group deleted." });
  } catch (error) {
    console.error("Group DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete group." }, { status: 500 });
  }
}
