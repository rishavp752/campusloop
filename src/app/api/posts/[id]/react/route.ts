import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";
import { invalidateServerCache } from "@/lib/server-cache";

// Serialize concurrent toggles for the same (postId, userId, emojiType)
// so SQLite never emits P2002 or SQLITE_BUSY under rapid clicks.
const reactionLocks = new Map<string, Promise<unknown>>();

async function withReactionLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = reactionLocks.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(fn);
  reactionLocks.set(key, next);
  try {
    return await next;
  } finally {
    if (reactionLocks.get(key) === next) {
      reactionLocks.delete(key);
    }
  }
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await safeParseJson<{ emojiType?: unknown; type?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const rawEmoji = body.emojiType ?? body.type;
    const emojiType = typeof rawEmoji === "string" ? rawEmoji.toUpperCase() : "";
    const validEmojis = ["FIRE", "LOVE", "HAHA", "LAUGH", "SKULL", "HEART", "EYES"];
    if (!validEmojis.includes(emojiType)) {
      return NextResponse.json({ error: "Invalid reaction." }, { status: 400 });
    }

    const post = await prisma.post.findUnique({
      where: { id: params.id },
      select: { id: true, isHidden: true },
    });
    if (!post || post.isHidden) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const lockKey = `${post.id}:${currentUser.id}:${emojiType}`;
    const userHasReacted = await withReactionLock(lockKey, async () => {
      const deleted = await prisma.postReaction.deleteMany({
        where: {
          postId: post.id,
          userId: currentUser.id,
          emojiType,
        },
      });
      if (deleted.count > 0) {
        return false;
      }
      await prisma.postReaction.upsert({
        where: {
          postId_userId_emojiType: {
            postId: post.id,
            userId: currentUser.id,
            emojiType,
          },
        },
        create: {
          postId: post.id,
          userId: currentUser.id,
          emojiType,
        },
        update: {},
      });
      return true;
    });

    // Get fresh reaction counts for this post
    const allReactions = await prisma.postReaction.findMany({
      where: { postId: post.id },
    });

    const reactionCounts: Record<string, number> = {
      FIRE: 0,
      LOVE: 0,
      HAHA: 0,
      LAUGH: 0,
      SKULL: 0,
      HEART: 0,
      EYES: 0,
    };
    const userReactions: string[] = [];

    for (const r of allReactions) {
      if (r.emojiType === "LAUGH" || r.emojiType === "HAHA") {
        reactionCounts.HAHA++;
        reactionCounts.LAUGH++;
      } else if (r.emojiType === "HEART" || r.emojiType === "LOVE") {
        reactionCounts.LOVE++;
        reactionCounts.HEART++;
      } else if (reactionCounts[r.emojiType] !== undefined) {
        reactionCounts[r.emojiType]++;
      }
      if (r.userId === currentUser.id) {
        userReactions.push(r.emojiType);
      }
    }

    invalidateServerCache("posts:");

    return NextResponse.json({
      success: true,
      userHasReacted,
      reactionCounts,
      userReactions,
      totalReactions: allReactions.length,
    });
  } catch (error) {
    console.error("React error:", error);
    return NextResponse.json({ error: "Failed to react." }, { status: 500 });
  }
}
