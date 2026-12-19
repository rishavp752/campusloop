import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const tab = searchParams.get("tab") || "latest"; // "latest" | "trending" | "polls"
    const currentUser = await getCurrentUser();

    let whereClause: any = { isHidden: false };
    if (tab === "polls") {
      whereClause.poll = { isNot: null };
    }

    let orderBy: any = { createdAt: "desc" };

    const posts = await prisma.post.findMany({
      where: whereClause,
      orderBy,
      take: 40,
      include: {
        poll: {
          include: {
            options: {
              include: {
                _count: {
                  select: { votes: true },
                },
              },
            },
          },
        },
        _count: {
          select: {
            comments: { where: { isHidden: false } },
            reactions: true,
          },
        },
        reactions: true,
      },
    });

    // Check user's reactions & poll votes if logged in
    let userPollVotesMap: Record<string, string> = {};
    let userReactionsMap: Record<string, string[]> = {};

    if (currentUser) {
      const [userVotes, userReactions] = await Promise.all([
        prisma.pollVote.findMany({
          where: { userId: currentUser.id },
        }),
        prisma.postReaction.findMany({
          where: { userId: currentUser.id },
        }),
      ]);

      for (const pv of userVotes) {
        userPollVotesMap[pv.pollId] = pv.pollOptionId;
      }
      for (const pr of userReactions) {
        if (!userReactionsMap[pr.postId]) userReactionsMap[pr.postId] = [];
        userReactionsMap[pr.postId].push(pr.emojiType);
      }
    }

    // Format posts safely hiding author identity
    const formatted = posts.map((post) => {
      // Calculate reaction counts by emoji
      const reactionCounts: Record<string, number> = {
        FIRE: 0,
        LOVE: 0,
        HAHA: 0,
        LAUGH: 0,
        SKULL: 0,
        HEART: 0,
        EYES: 0,
      };

      for (const r of post.reactions) {
        if (reactionCounts[r.emojiType] !== undefined) {
          reactionCounts[r.emojiType]++;
        }
        if (r.emojiType === "LAUGH") reactionCounts.HAHA++;
        else if (r.emojiType === "HEART") reactionCounts.LOVE++;
      }

      let pollData = null;
      if (post.poll) {
        const totalPollVotes = post.poll.options.reduce(
          (sum, opt) => sum + opt._count.votes,
          0
        );

        pollData = {
          id: post.poll.id,
          question: post.poll.question,
          expiresAt: post.poll.expiresAt,
          isExpired: new Date() > post.poll.expiresAt,
          totalVotes: totalPollVotes,
          userSelectedOptionId: userPollVotesMap[post.poll.id] || null,
          options: post.poll.options.map((opt) => ({
            id: opt.id,
            text: opt.text,
            votesCount: opt._count.votes,
            percentage:
              totalPollVotes > 0
                ? Math.round((opt._count.votes / totalPollVotes) * 100)
                : 0,
          })),
        };
      }

      return {
        id: post.id,
        content: post.content,
        createdAt: post.createdAt,
        isAnonymous: true,
        author: {
          isAnonymous: true,
          label: "Anonymous Student",
          badge: "Campus Student",
        },
        commentsCount: post._count.comments,
        reactionsCount: post._count.reactions,
        reactionCounts,
        userReactions: userReactionsMap[post.id] || [],
        poll: pollData,
      };
    });

    // If trending, sort by engagement score (reactions + comments + poll votes)
    if (tab === "trending") {
      formatted.sort((a, b) => {
        const scoreA =
          a.reactionsCount * 2 +
          a.commentsCount * 3 +
          (a.poll ? a.poll.totalVotes : 0);
        const scoreB =
          b.reactionsCount * 2 +
          b.commentsCount * 3 +
          (b.poll ? b.poll.totalVotes : 0);
        return scoreB - scoreA;
      });
    }

    return NextResponse.json({ posts: formatted });
  } catch (error) {
    console.error("Posts GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch posts." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Only signed-in students can publish posts." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { content, poll } = body;

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json(
        { error: "Post content cannot be empty." },
        { status: 400 }
      );
    }

    if (content.trim().length > 2000) {
      return NextResponse.json(
        { error: "Post exceeds the 2,000 character limit." },
        { status: 400 }
      );
    }

    let pollCreateData = undefined;
    if (poll) {
      if (!poll.question || typeof poll.question !== "string") {
        return NextResponse.json(
          { error: "Poll question is required." },
          { status: 400 }
        );
      }

      if (!Array.isArray(poll.options) || poll.options.length < 2 || poll.options.length > 4) {
        return NextResponse.json(
          { error: "Polls must have between 2 and 4 options." },
          { status: 400 }
        );
      }

      const validOptions = poll.options
        .map((opt: any) => (typeof opt === "string" ? opt.trim() : ""))
        .filter((t: string) => t.length > 0);

      if (validOptions.length < 2) {
        return NextResponse.json(
          { error: "Please provide at least 2 valid poll options." },
          { status: 400 }
        );
      }

      const days = Number(poll.durationDays) || 7;
      const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

      pollCreateData = {
        question: poll.question.trim(),
        expiresAt,
        options: {
          create: validOptions.map((text: string) => ({ text })),
        },
      };
    }

    const post = await prisma.post.create({
      data: {
        authorId: currentUser.id,
        content: content.trim(),
        isAnonymous: true,
        ...(pollCreateData && {
          poll: {
            create: pollCreateData,
          },
        }),
      },
      include: {
        poll: {
          include: {
            options: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Anonymous post published successfully.",
      postId: post.id,
    });
  } catch (error) {
    console.error("Post creation error:", error);
    return NextResponse.json(
      { error: "Failed to publish post." },
      { status: 500 }
    );
  }
}
