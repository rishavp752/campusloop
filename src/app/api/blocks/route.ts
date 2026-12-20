import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{ targetUserId?: unknown }>(req);
    if (!body || typeof body.targetUserId !== "string" || !body.targetUserId.trim()) {
      return NextResponse.json({ error: "Invalid target user." }, { status: 400 });
    }
    const targetUserId = body.targetUserId.trim();

    if (targetUserId === currentUser.id) {
      return NextResponse.json({ error: "Invalid target user." }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });
    if (!targetUser) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const existingBlock = await prisma.block.findUnique({
      where: {
        blockerId_blockedId: {
          blockerId: currentUser.id,
          blockedId: targetUserId,
        },
      },
    });

    let isBlocked = false;
    if (existingBlock) {
      // Unblock
      await prisma.block.deleteMany({
        where: { id: existingBlock.id },
      });
      isBlocked = false;
    } else {
      // Block (handle concurrent double-click)
      try {
        await prisma.block.create({
          data: {
            blockerId: currentUser.id,
            blockedId: targetUserId,
          },
        });
      } catch (err: any) {
        if (err?.code !== "P2002") throw err;
      }
      isBlocked = true;
    }

    return NextResponse.json({ success: true, isBlocked });
  } catch (error) {
    console.error("Block error:", error);
    return NextResponse.json({ error: "Failed to update block status." }, { status: 500 });
  }
}
