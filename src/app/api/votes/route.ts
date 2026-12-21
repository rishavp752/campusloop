import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateRating } from "@/lib/utils";
import { safeParseJson, verifySameOrigin } from "@/lib/security";
import { invalidateServerCache } from "@/lib/server-cache";

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Authentication required to cast flags." },
        { status: 401 }
      );
    }

    const body = await safeParseJson<{
      targetUserId?: unknown;
      targetUsername?: unknown;
      type?: unknown;
    }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const targetUserId = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
    const targetUsername = typeof body.targetUsername === "string" ? body.targetUsername.trim().toLowerCase() : "";
    const type = body.type;

    if (!type || (type !== "GREEN" && type !== "RED")) {
      return NextResponse.json(
        { error: "Vote type must be either 'GREEN' or 'RED'." },
        { status: 400 }
      );
    }

    if (!targetUserId && !targetUsername) {
      return NextResponse.json({ error: "Target student is required." }, { status: 400 });
    }

    // Find target user
    const targetUser = await prisma.user.findFirst({
      where: targetUserId ? { id: targetUserId } : { username: targetUsername },
    });

    if (!targetUser || targetUser.status === "SUSPENDED") {
      return NextResponse.json({ error: "Target student not found." }, { status: 404 });
    }

    // Prevent self-voting!
    if (currentUser.id === targetUser.id) {
      return NextResponse.json(
        { error: "You cannot give a flag to your own profile." },
        { status: 400 }
      );
    }

    // Check block status & existing vote in parallel
    const [block, existingVote] = await Promise.all([
      prisma.block.findFirst({
        where: {
          OR: [
            { blockerId: currentUser.id, blockedId: targetUser.id },
            { blockerId: targetUser.id, blockedId: currentUser.id },
          ],
        },
      }),
      prisma.vote.findUnique({
        where: {
          voterId_targetUserId: {
            voterId: currentUser.id,
            targetUserId: targetUser.id,
          },
        },
      }),
    ]);

    if (block) {
      return NextResponse.json(
        { error: "Unable to vote on this student's profile." },
        { status: 403 }
      );
    }

    let userVote: "GREEN" | "RED" | null = null;

    if (existingVote) {
      if (existingVote.type === type) {
        // Toggle OFF (unvote)
        await prisma.vote.deleteMany({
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
      // Create new vote (handle concurrent double-click)
      let created = false;
      try {
        await prisma.vote.create({
          data: {
            voterId: currentUser.id,
            targetUserId: targetUser.id,
            type,
          },
        });
        created = true;
      } catch (err: any) {
        if (err?.code === "P2002") {
          await prisma.vote.updateMany({
            where: { voterId: currentUser.id, targetUserId: targetUser.id },
            data: { type },
          });
        } else {
          throw err;
        }
      }
      userVote = type;

      // Create anonymous notification without blocking the vote response
      if (created) {
        const notifData =
          type === "GREEN"
            ? {
                userId: targetUser.id,
                type: "GREEN_FLAG",
                title: "New Green Flag! 💚",
                message: "Someone on campus gave you a Green Flag! Your campus score is rising.",
                link: `/u/${targetUser.username}`,
              }
            : {
                userId: targetUser.id,
                type: "RED_FLAG",
                title: "New Red Flag 🚩",
                message: "Someone on campus gave you a Red Flag.",
                link: `/u/${targetUser.username}`,
              };
        void prisma.notification.create({ data: notifData }).catch(() => {});
      }
    }

    // Calculate updated counts
    const [greenCount, redCount] = await Promise.all([
      prisma.vote.count({ where: { targetUserId: targetUser.id, type: "GREEN" } }),
      prisma.vote.count({ where: { targetUserId: targetUser.id, type: "RED" } }),
    ]);

    const rating = calculateRating(greenCount, redCount);
    invalidateServerCache("discover:");
    invalidateServerCache("leaderboard:");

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
