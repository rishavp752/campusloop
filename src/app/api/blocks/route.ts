import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { targetUserId } = await req.json();
    if (!targetUserId || targetUserId === currentUser.id) {
      return NextResponse.json({ error: "Invalid target user." }, { status: 400 });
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
      await prisma.block.delete({
        where: { id: existingBlock.id },
      });
      isBlocked = false;
    } else {
      // Block
      await prisma.block.create({
        data: {
          blockerId: currentUser.id,
          blockedId: targetUserId,
        },
      });
      isBlocked = true;
    }

    return NextResponse.json({ success: true, isBlocked });
  } catch (error) {
    console.error("Block error:", error);
    return NextResponse.json({ error: "Failed to update block status." }, { status: 500 });
  }
}
