import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { emojiType } = await req.json();
    const validEmojis = ["FIRE", "LAUGH", "SKULL", "HEART", "EYES"];
    if (!validEmojis.includes(emojiType)) {
      return NextResponse.json({ error: "Invalid reaction." }, { status: 400 });
    }

    const post = await prisma.post.findUnique({
      where: { id: params.id },
    });
    if (!post || post.isHidden) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const existingReaction = await prisma.postReaction.findUnique({
      where: {
        postId_userId_emojiType: {
          postId: post.id,
          userId: currentUser.id,
          emojiType,
        },
      },
    });

    let userHasReacted = false;
    if (existingReaction) {
      await prisma.postReaction.delete({
        where: { id: existingReaction.id },
      });
      userHasReacted = false;
    } else {
      await prisma.postReaction.create({
        data: {
          postId: post.id,
          userId: currentUser.id,
          emojiType,
        },
      });
      userHasReacted = true;
    }

    // Get fresh reaction counts for this post
    const allReactions = await prisma.postReaction.findMany({
      where: { postId: post.id },
    });

    const reactionCounts: Record<string, number> = {
      FIRE: 0,
      LAUGH: 0,
      SKULL: 0,
      HEART: 0,
      EYES: 0,
    };
    for (const r of allReactions) {
      reactionCounts[r.emojiType] = (reactionCounts[r.emojiType] || 0) + 1;
    }

    return NextResponse.json({
      success: true,
      userHasReacted,
      reactionCounts,
      totalReactions: allReactions.length,
    });
  } catch (error) {
    console.error("React error:", error);
    return NextResponse.json({ error: "Failed to react." }, { status: 500 });
  }
}
