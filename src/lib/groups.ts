import { prisma } from "@/lib/db";

export const ALLOWED_ACCENT_COLORS = [
  "#2541F5", // Cobalt
  "#059669", // Emerald
  "#F43F5E", // Coral
  "#7C3AED", // Violet
  "#EA580C", // Sunset
  "#0891B2", // Cyan
];

export const ALLOWED_SLOW_MODES = [0, 10, 30, 60];

export function sanitizeAccentColor(raw: unknown): string {
  if (typeof raw === "string" && ALLOWED_ACCENT_COLORS.includes(raw.trim())) {
    return raw.trim();
  }
  return ALLOWED_ACCENT_COLORS[0];
}

export function sanitizeSlowMode(raw: unknown): number {
  const n = Number(raw);
  if (Number.isFinite(n) && ALLOWED_SLOW_MODES.includes(n)) {
    return n;
  }
  return 0;
}

/**
 * Sends consent-only PENDING invitations to the specified user IDs.
 * NEVER adds users directly to GroupMember — they must explicitly Accept.
 */
export async function sendGroupInvitations(params: {
  groupId: string;
  groupName: string;
  inviterId: string;
  inviterUsername: string;
  targetUserIds: string[];
}): Promise<{ invitedCount: number; skippedCount: number }> {
  const uniqueIds = Array.from(
    new Set(
      params.targetUserIds
        .map((id) => (typeof id === "string" ? id.trim() : ""))
        .filter((id) => id && id !== params.inviterId)
    )
  ).slice(0, 25);

  if (uniqueIds.length === 0) {
    return { invitedCount: 0, skippedCount: 0 };
  }

  const [existingMembers, activeTargets, blocks] = await Promise.all([
    prisma.groupMember.findMany({
      where: { groupId: params.groupId, userId: { in: uniqueIds } },
      select: { userId: true },
    }),
    prisma.user.findMany({
      where: { id: { in: uniqueIds }, status: "ACTIVE" },
      select: { id: true },
    }),
    prisma.block.findMany({
      where: {
        OR: [
          { blockerId: params.inviterId, blockedId: { in: uniqueIds } },
          { blockerId: { in: uniqueIds }, blockedId: params.inviterId },
        ],
      },
      select: { blockerId: true, blockedId: true },
    }),
  ]);

  const memberSet = new Set(existingMembers.map((m) => m.userId));
  const activeSet = new Set(activeTargets.map((u) => u.id));
  const blockedSet = new Set<string>();
  for (const b of blocks) {
    blockedSet.add(b.blockerId === params.inviterId ? b.blockedId : b.blockerId);
  }

  let invitedCount = 0;
  let skippedCount = 0;

  for (const inviteeId of uniqueIds) {
    if (!activeSet.has(inviteeId) || memberSet.has(inviteeId) || blockedSet.has(inviteeId)) {
      skippedCount++;
      continue;
    }

    await prisma.groupInvitation.upsert({
      where: {
        groupId_inviteeId: {
          groupId: params.groupId,
          inviteeId,
        },
      },
      create: {
        groupId: params.groupId,
        inviterId: params.inviterId,
        inviteeId,
        status: "PENDING",
      },
      update: {
        inviterId: params.inviterId,
        status: "PENDING",
        respondedAt: null,
        createdAt: new Date(),
      },
    });

    await prisma.notification.create({
      data: {
        userId: inviteeId,
        type: "GROUP_INVITE",
        title: "New Group Invitation",
        message: `@${params.inviterUsername} invited you to join "${params.groupName}". Accept or ignore in Groups.`,
        link: "/groups?tab=invites",
      },
    });

    invitedCount++;
  }

  return { invitedCount, skippedCount };
}
