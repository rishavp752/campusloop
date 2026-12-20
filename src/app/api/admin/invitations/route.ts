import { NextResponse } from "next/server";
import { getCurrentUser, generateInviteCode } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";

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
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const body = await safeParseJson<{
      action?: unknown;
      count?: unknown;
      note?: unknown;
      inviteId?: unknown;
    }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const action = body.action === undefined ? "GENERATE" : body.action;
    if (action !== "GENERATE" && action !== "REVOKE") {
      return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
    }

    if (action === "REVOKE") {
      if (typeof body.inviteId !== "string" || !body.inviteId.trim()) {
        return NextResponse.json({ error: "Invite ID required." }, { status: 400 });
      }
      const inviteId = body.inviteId.trim();

      const existing = await prisma.invitationCode.findUnique({ where: { id: inviteId } });
      if (!existing) {
        return NextResponse.json({ error: "Invitation code not found." }, { status: 404 });
      }
      if (existing.isUsed) {
        return NextResponse.json({ error: "Used invitation codes cannot be revoked." }, { status: 409 });
      }
      if (existing.isRevoked) {
        return NextResponse.json({ error: "Invitation code is already revoked." }, { status: 409 });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const inv = await tx.invitationCode.update({
          where: { id: inviteId },
          data: { isRevoked: true },
        });

        await tx.moderationAuditLog.create({
          data: {
            adminId: currentUser.id,
            action: "REVOKE_INVITE",
            targetType: "INVITATION",
            targetId: inviteId,
            reason: "Admin revoked unused code",
          },
        });

        return inv;
      });

      return NextResponse.json({ success: true, invitation: updated });
    }

    // Generate codes
    const rawCount = Number(body.count ?? 1);
    const numToGenerate = Number.isFinite(rawCount) ? Math.min(Math.max(1, Math.floor(rawCount)), 20) : 1;
    const cleanNote = safeTrim(body.note, 100) || "Batch invite";
    const generatedCodes: string[] = [];

    for (let i = 0; i < numToGenerate; i++) {
      let created = false;
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateInviteCode("LOOP");
        try {
          await prisma.invitationCode.create({
            data: {
              code,
              note: cleanNote,
              createdById: currentUser.id,
            },
          });
          generatedCodes.push(code);
          created = true;
          break;
        } catch (err: any) {
          if (err?.code === "P2002") continue;
          throw err;
        }
      }
      if (!created) {
        return NextResponse.json({ error: "Failed to generate a unique invitation code." }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Generated ${generatedCodes.length} invitation codes.`,
      codes: generatedCodes,
    });
  } catch (error) {
    console.error("Invitations POST error:", error);
    return NextResponse.json({ error: "Failed to process invitation." }, { status: 500 });
  }
}
