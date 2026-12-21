import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeParseJson, verifySameOrigin } from "@/lib/security";
import { invalidateServerCache } from "@/lib/server-cache";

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

    const body = await safeParseJson<{ pollOptionId?: unknown; optionId?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    const rawOptionId = body.pollOptionId ?? body.optionId;
    const pollOptionId = typeof rawOptionId === "string" ? rawOptionId.trim() : "";

    if (!pollOptionId) {
      return NextResponse.json({ error: "Option ID required." }, { status: 400 });
    }

    const post = await prisma.post.findUnique({
      where: { id: params.id },
      include: {
        poll: {
          include: {
            options: true,
          },
        },
      },
    });

    if (!post || post.isHidden || !post.poll) {
      return NextResponse.json({ error: "Poll not found." }, { status: 404 });
    }

    if (new Date() > post.poll.expiresAt) {
      return NextResponse.json({ error: "This poll has ended." }, { status: 400 });
    }

    const optionExists = post.poll.options.some((opt) => opt.id === pollOptionId);
    if (!optionExists) {
      return NextResponse.json({ error: "Invalid option." }, { status: 400 });
    }

    // Atomically record or switch vote without triggering unique constraint errors
    await prisma.pollVote.upsert({
      where: {
        pollId_userId: {
          pollId: post.poll.id,
          userId: currentUser.id,
        },
      },
      create: {
        pollId: post.poll.id,
        pollOptionId,
        userId: currentUser.id,
      },
      update: {
        pollOptionId,
      },
    });

    invalidateServerCache("posts:");

    // Calculate updated poll results
    const updatedOptions = await prisma.pollOption.findMany({
      where: { pollId: post.poll.id },
      include: {
        _count: {
          select: { votes: true },
        },
      },
    });

    const totalVotes = updatedOptions.reduce(
      (sum, opt) => sum + opt._count.votes,
      0
    );

    const formattedOptions = updatedOptions.map((opt) => ({
      id: opt.id,
      text: opt.text,
      votesCount: opt._count.votes,
      percentage:
        totalVotes > 0 ? Math.round((opt._count.votes / totalVotes) * 100) : 0,
    }));

    return NextResponse.json({
      success: true,
      selectedOptionId: pollOptionId,
      totalVotes,
      options: formattedOptions,
      poll: {
        id: post.poll.id,
        question: post.poll.question,
        expiresAt: post.poll.expiresAt,
        isExpired: new Date() > post.poll.expiresAt,
        totalVotes,
        userSelectedOptionId: pollOptionId,
        options: formattedOptions,
      },
    });
  } catch (error) {
    console.error("Poll vote error:", error);
    return NextResponse.json({ error: "Failed to cast poll vote." }, { status: 500 });
  }
}
