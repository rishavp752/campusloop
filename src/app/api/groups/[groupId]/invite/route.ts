import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";
import { sendGroupInvitations } from "@/lib/groups";

export const dynamic = "force-dynamic";

// POST: Send consent-only PENDING invitations (never auto-adds!)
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

    const [group, membership] = await Promise.all([
      prisma.group.findUnique({
        where: { id: params.groupId },
        select: { id: true, name: true, allowMembersInvite: true },
      }),
      prisma.groupMember.findUnique({
        where: {
          groupId_userId: { groupId: params.groupId, userId: user.id },
        },
      }),
    ]);

    if (!group) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }
    if (!membership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const isPrivileged = membership.role === "OWNER" || membership.role === "ADMIN";
    if (!isPrivileged && !group.allowMembersInvite) {
      return NextResponse.json(
        { error: "Only the group owner or admins can invite people to this group." },
        { status: 403 }
      );
    }

    const body = await safeParseJson<{ userIds?: unknown; username?: unknown }>(req);
    const targetUserIds: string[] = [];

    if (Array.isArray(body?.userIds)) {
      for (const id of body.userIds) {
        if (typeof id === "string" && id.trim()) {
          targetUserIds.push(id.trim());
        }
      }
    }

    if (typeof body?.username === "string") {
      const cleanUsername = safeTrim(body.username, 40).replace(/^@/, "").toLowerCase();
      if (cleanUsername) {
        const target = await prisma.user.findUnique({
          where: { username: cleanUsername },
          select: { id: true, status: true },
        });
        if (!target || target.status !== "ACTIVE") {
          return NextResponse.json({ error: `User @${cleanUsername} not found.` }, { status: 404 });
        }
        targetUserIds.push(target.id);
      }
    }

    if (targetUserIds.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one friend to invite." },
        { status: 400 }
      );
    }

    const result = await sendGroupInvitations({
      groupId: group.id,
      groupName: group.name,
      inviterId: user.id,
      inviterUsername: user.username,
      targetUserIds,
    });

    if (result.invitedCount === 0) {
      return NextResponse.json(
        { error: "Selected users are already in the group or cannot be invited." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      ...result,
      message: `Sent ${result.invitedCount} invitation${result.invitedCount > 1 ? "s" : ""}. They will join only after accepting.`,
    });
  } catch (error) {
    console.error("Group invite POST error:", error);
    return NextResponse.json({ error: "Failed to send invitations." }, { status: 500 });
  }
}

// DELETE: Revoke a pending invitation (OWNER/ADMIN or original inviter)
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

    const url = new URL(req.url);
    let inviteId = url.searchParams.get("inviteId") || "";
    if (!inviteId) {
      const body = await safeParseJson<{ inviteId?: unknown }>(req);
      if (typeof body?.inviteId === "string") inviteId = body.inviteId.trim();
    }

    if (!inviteId) {
      return NextResponse.json({ error: "inviteId is required." }, { status: 400 });
    }

    const [membership, invite] = await Promise.all([
      prisma.groupMember.findUnique({
        where: { groupId_userId: { groupId: params.groupId, userId: user.id } },
      }),
      prisma.groupInvitation.findFirst({
        where: { id: inviteId, groupId: params.groupId, status: "PENDING" },
      }),
    ]);

    if (!membership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
    if (!invite) {
      return NextResponse.json({ error: "Pending invitation not found." }, { status: 404 });
    }

    const isPrivileged = membership.role === "OWNER" || membership.role === "ADMIN";
    if (!isPrivileged && invite.inviterId !== user.id) {
      return NextResponse.json(
        { error: "You do not have permission to revoke this invitation." },
        { status: 403 }
      );
    }

    await prisma.groupInvitation.delete({ where: { id: invite.id } });
    return NextResponse.json({ success: true, message: "Invitation revoked." });
  } catch (error) {
    console.error("Group invite DELETE error:", error);
    return NextResponse.json({ error: "Failed to revoke invitation." }, { status: 500 });
  }
}
