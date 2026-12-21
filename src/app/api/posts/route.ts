import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, safeTrim, verifySameOrigin } from "@/lib/security";
import { maskProfanity } from "@/lib/profanity";
import { getServerCached, setServerCached, invalidateServerCache } from "@/lib/server-cache";

export const dynamic = "force-dynamic";

interface CachedPost {
  id: string;
  content: string;
  createdAt: Date | string;
  isAnonymous: boolean;
  author: {
    isAnonymous: boolean;
    label: string;
    badge: string;
  };
  commentsCount: number;
  reactionsCount: number;
  reactionCounts: Record<string, number>;
  poll: {
    id: string;
    question: string;
    expiresAt: Date | string;
    isExpired: boolean;
    totalVotes: number;
    options: {
      id: string;
      text: string;
      votesCount: number;
      percentage: number;
    }[];
  } | null;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const tab = searchParams.get("tab") || "latest"; // "latest" | "trending" | "polls"
    const cacheKey = `posts:${tab}`;

    const currentUserPromise = getCurrentUser();
    let basePosts = getServerCached<CachedPost[]>(cacheKey);

    if (!basePosts) {
      const whereClause: any = { isHidden: false };
      if (tab === "polls") {
        whereClause.poll = { isNot: null };
      }

      const posts = await prisma.post.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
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
          reactions: {
            select: { emojiType: true },
          },
        },
      });

      basePosts = posts.map((post) => {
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
          if (r.emojiType === "LAUGH" || r.emojiType === "HAHA") {
            reactionCounts.HAHA++;
            reactionCounts.LAUGH++;
          } else if (r.emojiType === "HEART" || r.emojiType === "LOVE") {
            reactionCounts.LOVE++;
            reactionCounts.HEART++;
          } else if (reactionCounts[r.emojiType] !== undefined) {
            reactionCounts[r.emojiType]++;
          }
        }

        let pollData = null;
        if (post.poll) {
          const totalPollVotes = post.poll.options.reduce(
            (sum, opt) => sum + opt._count.votes,
            0
          );

          pollData = {
            id: post.poll.id,
            question: maskProfanity(post.poll.question).text,
            expiresAt: post.poll.expiresAt,
            isExpired: new Date() > post.poll.expiresAt,
            totalVotes: totalPollVotes,
            options: post.poll.options.map((opt) => ({
              id: opt.id,
              text: maskProfanity(opt.text).text,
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
          content: maskProfanity(post.content).text,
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
          poll: pollData,
        };
      });

      if (tab === "trending") {
        basePosts.sort((a, b) => {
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

      setServerCached(cacheKey, basePosts, 10_000);
    }

    const currentUser = await currentUserPromise;

    let userPollVotesMap: Record<string, string> = {};
    let userReactionsMap: Record<string, string[]> = {};

    if (currentUser && basePosts.length > 0) {
      const postIds = basePosts.map((p) => p.id);
      const pollIds = basePosts
        .map((p) => p.poll?.id)
        .filter((id): id is string => Boolean(id));

      const [userVotes, userReactions] = await Promise.all([
        pollIds.length > 0
          ? prisma.pollVote.findMany({
              where: { userId: currentUser.id, pollId: { in: pollIds } },
              select: { pollId: true, pollOptionId: true },
            })
          : Promise.resolve([]),
        prisma.postReaction.findMany({
          where: { userId: currentUser.id, postId: { in: postIds } },
          select: { postId: true, emojiType: true },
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

    const nowMs = Date.now();
    const formatted = basePosts.map((post) => ({
      ...post,
      userReactions: userReactionsMap[post.id] || [],
      poll: post.poll
        ? {
            ...post.poll,
            isExpired: nowMs > new Date(post.poll.expiresAt).getTime(),
            userSelectedOptionId: userPollVotesMap[post.poll.id] || null,
          }
        : null,
    }));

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
    if (!verifySameOrigin(req)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Only signed-in students can publish posts." },
        { status: 401 }
      );
    }

    // Emergency pause check controlled by campus admins
    const pausedSetting = await prisma.systemSetting.findUnique({
      where: { key: "anon_posting_paused" },
    });
    if (pausedSetting?.value === "true" && currentUser.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Public anonymous posting is temporarily paused by campus moderators." },
        { status: 503 }
      );
    }

    const body = await safeParseJson<{ content?: unknown; poll?: any }>(req);
    if (!body) {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }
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

    const maskedPost = maskProfanity(content.trim());
    let totalMasked = maskedPost.maskedCount;
    const cleanContent = maskedPost.text;

    let pollCreateData = undefined;
    if (poll) {
      if (typeof poll !== "object" || Array.isArray(poll)) {
        return NextResponse.json(
          { error: "Invalid poll format." },
          { status: 400 }
        );
      }

      const cleanQuestionRaw = safeTrim(poll.question, 150);
      if (!cleanQuestionRaw) {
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

      const validOptionsRaw = poll.options
        .map((opt: unknown) => safeTrim(opt, 80))
        .filter((t: string) => t.length > 0);

      if (validOptionsRaw.length < 2) {
        return NextResponse.json(
          { error: "Please provide at least 2 valid poll options." },
          { status: 400 }
        );
      }

      const maskedQuestion = maskProfanity(cleanQuestionRaw);
      totalMasked += maskedQuestion.maskedCount;
      const validOptions = validOptionsRaw.map((text: string) => {
        const res = maskProfanity(text);
        totalMasked += res.maskedCount;
        return res.text;
      });

      const rawDays = Number(poll.durationDays);
      const days = Number.isFinite(rawDays) ? Math.min(Math.max(1, Math.floor(rawDays)), 30) : 7;
      const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

      pollCreateData = {
        question: maskedQuestion.text,
        expiresAt,
        options: {
          create: validOptions.map((text: string) => ({ text })),
        },
      };
    }

    const post = await prisma.post.create({
      data: {
        authorId: currentUser.id,
        content: cleanContent,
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

    invalidateServerCache("posts:");

    return NextResponse.json({
      success: true,
      censored: totalMasked > 0,
      message:
        totalMasked > 0
          ? "Post published (inappropriate words were hidden as *******)."
          : "Anonymous post published successfully.",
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
