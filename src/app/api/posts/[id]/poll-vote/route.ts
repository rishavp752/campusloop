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

    const { pollOptionId } = await req.json();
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

    if (!post || !post.poll) {
      return NextResponse.json({ error: "Poll not found." }, { status: 404 });
    }

    if (new Date() > post.poll.expiresAt) {
      return NextResponse.json({ error: "This poll has ended." }, { status: 400 });
    }

    const optionExists = post.poll.options.some((opt) => opt.id === pollOptionId);
    if (!optionExists) {
      return NextResponse.json({ error: "Invalid option." }, { status: 400 });
    }

    // Check if user already voted in this poll
    const existingVote = await prisma.pollVote.findUnique({
      where: {
        pollId_userId: {
          pollId: post.poll.id,
          userId: currentUser.id,
        },
      },
    });

    if (existingVote) {
      if (existingVote.pollOptionId === pollOptionId) {
        return NextResponse.json(
          { error: "You already voted for this option." },
          { status: 400 }
        );
      }
      // Switch vote
      await prisma.pollVote.update({
        where: { id: existingVote.id },
        data: { pollOptionId },
      });
    } else {
      await prisma.pollVote.create({
        data: {
          pollId: post.poll.id,
          pollOptionId,
          userId: currentUser.id,
        },
      });
    }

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

    return NextResponse.json({
      success: true,
      selectedOptionId: pollOptionId,
      totalVotes,
      options: updatedOptions.map((opt) => ({
        id: opt.id,
        text: opt.text,
        votesCount: opt._count.votes,
        percentage:
          totalVotes > 0 ? Math.round((opt._count.votes / totalVotes) * 100) : 0,
      })),
    });
  } catch (error) {
    console.error("Poll vote error:", error);
    return NextResponse.json({ error: "Failed to cast poll vote." }, { status: 500 });
  }
}
