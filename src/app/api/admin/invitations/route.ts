import { NextResponse } from "next/server";
import { getCurrentUser, generateInviteCode } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const invitations = await prisma.invitationCode.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        usedBy: {
          select: {
            username: true,
            profile: { select: { displayName: true } },
          },
        },
        createdBy: {
          select: { username: true },
        },
      },
    });

    return NextResponse.json({
      invitations: invitations.map((inv) => ({
        id: inv.id,
        code: inv.code,
        note: inv.note,
        isUsed: inv.isUsed,
        isRevoked: inv.isRevoked,
        createdAt: inv.createdAt,
        usedAt: inv.usedAt,
        usedByUsername: inv.usedBy?.username,
        usedByDisplayName: inv.usedBy?.profile?.displayName,
        createdByUsername: inv.createdBy.username,
      })),
    });
  } catch (error) {
    console.error("Invitations GET error:", error);
    return NextResponse.json({ error: "Failed to fetch invitations." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const body = await req.json();
    const { action, count = 1, note = "Standard batch", inviteId } = body;

    if (action === "REVOKE") {
      if (!inviteId) {
        return NextResponse.json({ error: "Invite ID required." }, { status: 400 });
      }
      const updated = await prisma.invitationCode.update({
        where: { id: inviteId },
        data: { isRevoked: true },
      });

      await prisma.moderationAuditLog.create({
        data: {
          adminId: currentUser.id,
          action: "REVOKE_INVITE",
          targetType: "INVITATION",
          targetId: inviteId,
          reason: "Admin revoked unused code",
        },
      });

      return NextResponse.json({ success: true, invitation: updated });
    }

    // Generate codes
    const numToGenerate = Math.min(Math.max(1, Number(count) || 1), 20);
    const generatedCodes: string[] = [];

    for (let i = 0; i < numToGenerate; i++) {
      let code = generateInviteCode("LOOP");
      // Ensure unique in loop
      const exists = await prisma.invitationCode.findUnique({ where: { code } });
      if (exists) code = generateInviteCode("LOOP");

      await prisma.invitationCode.create({
        data: {
          code,
          note: note?.trim() || "Batch invite",
          createdById: currentUser.id,
        },
      });
      generatedCodes.push(code);
    }

    return NextResponse.json({
      success: true,
      message: `Generated ${numToGenerate} invitation codes.`,
      codes: generatedCodes,
    });
  } catch (error) {
    console.error("Invitations POST error:", error);
    return NextResponse.json({ error: "Failed to process invitation." }, { status: 500 });
  }
}
