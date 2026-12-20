import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";
import {
  sanitizeAccentColor,
  sanitizeSlowMode,
  sendGroupInvitations,
} from "@/lib/groups";

export const dynamic = "force-dynamic";

// GET: List groups the current user is a member of + pending invitations for the current user
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const [memberships, pendingInvites] = await Promise.all([
      prisma.groupMember.findMany({
        where: { userId: user.id },
        include: {
          group: {
            include: {
              _count: {
                select: {
                  members: true,
                  invitations: { where: { status: "PENDING" } },
                },
              },
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1,
                include: {
                  sender: {
                    select: {
                      username: true,
                      profile: { select: { displayName: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      prisma.groupInvitation.findMany({
        where: { inviteeId: user.id, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        include: {
          inviter: {
            select: {
              id: true,
              username: true,
              profile: { select: { displayName: true, avatarUrl: true } },
            },
          },
          group: {
            select: {
              id: true,
              name: true,
              description: true,
              accentColor: true,
              onlyAdminsMessage: true,
              _count: { select: { members: true } },
            },
          },
        },
      }),
    ]);

    const groups = memberships
      .map((m) => {
        const lastMsg = m.group.messages[0] || null;
        return {
          id: m.group.id,
          name: m.group.name,
          description: m.group.description || "",
          accentColor: m.group.accentColor,
          ownerId: m.group.ownerId,
          myRole: m.role,
          isMuted: m.isMuted,
          allowMembersInvite: m.group.allowMembersInvite,
          onlyAdminsMessage: m.group.onlyAdminsMessage,
          slowModeSeconds: m.group.slowModeSeconds,
          membersCount: m.group._count.members,
          pendingInvitesCount: m.group._count.invitations,
          lastMessage: lastMsg
            ? {
                content: lastMsg.content,
                isSystem: lastMsg.isSystem,
                senderName: lastMsg.sender.profile?.displayName || lastMsg.sender.username,
                createdAt: lastMsg.createdAt,
              }
            : null,
          updatedAt: m.group.updatedAt,
        };
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const invitations = pendingInvites.map((inv) => ({
      id: inv.id,
      groupId: inv.group.id,
      groupName: inv.group.name,
      groupDescription: inv.group.description || "",
      accentColor: inv.group.accentColor,
      onlyAdminsMessage: inv.group.onlyAdminsMessage,
      membersCount: inv.group._count.members,
      inviter: {
        id: inv.inviter.id,
        username: inv.inviter.username,
        displayName: inv.inviter.profile?.displayName || inv.inviter.username,
        avatarUrl: inv.inviter.profile?.avatarUrl || null,
      },
      createdAt: inv.createdAt,
    }));

    return NextResponse.json({ groups, invitations });
  } catch (error) {
    console.error("Groups GET error:", error);
    return NextResponse.json({ error: "Failed to load groups." }, { status: 500 });
  }
}

// POST: Create a new private group (creator is OWNER; invited users only receive PENDING invitations)
export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{
      name?: unknown;
      description?: unknown;
      accentColor?: unknown;
      allowMembersInvite?: unknown;
      onlyAdminsMessage?: unknown;
      slowModeSeconds?: unknown;
      inviteUserIds?: unknown;
    }>(req);

    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const name = safeTrim(body.name, 60);
    if (name.length < 2) {
      return NextResponse.json(
        { error: "Group name must be at least 2 characters." },
        { status: 400 }
      );
    }

    const description = safeTrim(body.description, 300) || null;
    const accentColor = sanitizeAccentColor(body.accentColor);
    const allowMembersInvite = Boolean(body.allowMembersInvite);
    const onlyAdminsMessage = Boolean(body.onlyAdminsMessage);
    const slowModeSeconds = sanitizeSlowMode(body.slowModeSeconds);
    const inviteUserIds = Array.isArray(body.inviteUserIds)
      ? body.inviteUserIds.filter((id): id is string => typeof id === "string")
      : [];

    const group = await prisma.$transaction(async (tx) => {
      const created = await tx.group.create({
        data: {
          name,
          description,
          accentColor,
          ownerId: user.id,
          allowMembersInvite,
          onlyAdminsMessage,
          slowModeSeconds,
        },
      });

      await tx.groupMember.create({
        data: {
          groupId: created.id,
          userId: user.id,
          role: "OWNER",
        },
      });

      await tx.groupMessage.create({
        data: {
          groupId: created.id,
          senderId: user.id,
          isSystem: true,
          content: `@${user.username} created the private group "${name}".`,
        },
      });

      return created;
    });

    // Send strictly consent-based PENDING invitations (never auto-add!)
    const { invitedCount } = await sendGroupInvitations({
      groupId: group.id,
      groupName: group.name,
      inviterId: user.id,
      inviterUsername: user.username,
      targetUserIds: inviteUserIds,
    });

    return NextResponse.json({
      success: true,
      groupId: group.id,
      invitedCount,
      message:
        invitedCount > 0
          ? `Group created! Sent ${invitedCount} invitation${invitedCount === 1 ? "" : "s"} — they join only after accepting.`
          : "Private group created successfully.",
    });
  } catch (error) {
    console.error("Groups POST error:", error);
    return NextResponse.json({ error: "Failed to create group." }, { status: 500 });
  }
}
