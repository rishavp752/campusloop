import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateRating } from "@/lib/utils";

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Authentication required to cast flags." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { targetUserId, targetUsername, type } = body;

    if (!type || (type !== "GREEN" && type !== "RED")) {
      return NextResponse.json(
        { error: "Vote type must be either 'GREEN' or 'RED'." },
        { status: 400 }
      );
    }

    // Find target user
    const targetUser = await prisma.user.findFirst({
      where: targetUserId
        ? { id: targetUserId }
        : { username: targetUsername?.toLowerCase() },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Target student not found." }, { status: 404 });
    }

    // Prevent self-voting!
    if (currentUser.id === targetUser.id) {
      return NextResponse.json(
        { error: "You cannot give a flag to your own profile." },
        { status: 400 }
      );
    }

    // Check existing vote
    const existingVote = await prisma.vote.findUnique({
      where: {
        voterId_targetUserId: {
          voterId: currentUser.id,
          targetUserId: targetUser.id,
        },
      },
    });

    let userVote: "GREEN" | "RED" | null = null;

    if (existingVote) {
      if (existingVote.type === type) {
        // Toggle OFF (unvote)
        await prisma.vote.delete({
          where: { id: existingVote.id },
        });
        userVote = null;
      } else {
        // Switch vote type
        await prisma.vote.update({
          where: { id: existingVote.id },
          data: { type },
        });
        userVote = type;
      }
    } else {
      // Create new vote
      await prisma.vote.create({
        data: {
          voterId: currentUser.id,
          targetUserId: targetUser.id,
          type,
        },
      });
      userVote = type;

      // Create anonymous notification for target user
      if (type === "GREEN") {
        await prisma.notification.create({
          data: {
            userId: targetUser.id,
            type: "GREEN_FLAG",
            title: "New Green Flag! 💚",
            message: "Someone on campus gave you a Green Flag! Your campus score is rising.",
            link: `/u/${targetUser.username}`,
          },
        });
      } else {
        await prisma.notification.create({
          data: {
            userId: targetUser.id,
            type: "RED_FLAG",
            title: "New Red Flag 🚩",
            message: "Someone on campus gave you a Red Flag.",
            link: `/u/${targetUser.username}`,
          },
        });
      }
    }

    // Calculate updated counts
    const greenCount = await prisma.vote.count({
      where: { targetUserId: targetUser.id, type: "GREEN" },
    });
    const redCount = await prisma.vote.count({
      where: { targetUserId: targetUser.id, type: "RED" },
    });

    const rating = calculateRating(greenCount, redCount);

    return NextResponse.json({
      success: true,
      userVote,
      ...rating,
    });
  } catch (error) {
    console.error("Vote API error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while casting your vote." },
      { status: 500 }
    );
  }
}
