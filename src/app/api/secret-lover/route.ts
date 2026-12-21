import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getEligibleMilestone } from "@/lib/admirer-milestones";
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
        { error: "Authentication required to send a Secret Lover token." },
        { status: 401 }
      );
    }

    const body = await safeParseJson<{
      targetUserId?: unknown;
      targetUsername?: unknown;
    }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const targetUserId = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
    const targetUsername = typeof body.targetUsername === "string" ? body.targetUsername.trim().toLowerCase() : "";

    if (!targetUserId && !targetUsername) {
      return NextResponse.json({ error: "Target student is required." }, { status: 400 });
    }

    const targetUser = await prisma.user.findFirst({
      where: targetUserId ? { id: targetUserId } : { username: targetUsername },
      include: {
        settings: true,
      },
    });

    if (!targetUser || targetUser.status === "SUSPENDED") {
      return NextResponse.json({ error: "Target student not found." }, { status: 404 });
    }

    if (currentUser.id === targetUser.id) {
      return NextResponse.json(
        { error: "You cannot send a secret admirer token to yourself." },
        { status: 400 }
      );
    }

    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: currentUser.id, blockedId: targetUser.id },
          { blockerId: targetUser.id, blockedId: currentUser.id },
        ],
      },
    });
    if (block) {
      return NextResponse.json(
        { error: "Unable to send a secret admirer token to this student." },
        { status: 403 }
      );
    }

    if (targetUser.settings && !targetUser.settings.allowSecretLovers) {
      return NextResponse.json(
        { error: "This student has disabled secret admirer tokens." },
        { status: 400 }
      );
    }

    const existingToken = await prisma.secretLover.findUnique({
      where: {
        senderId_recipientId: {
          senderId: currentUser.id,
          recipientId: targetUser.id,
        },
      },
    });

    let hasSent = false;
    let newlyCreated = false;

    if (existingToken) {
      // Withdraw token
      await prisma.secretLover.deleteMany({
        where: { id: existingToken.id },
      });
      hasSent = false;
    } else {
      // Send token (handle concurrent double-click)
      try {
        await prisma.secretLover.create({
          data: {
            senderId: currentUser.id,
            recipientId: targetUser.id,
          },
        });
        newlyCreated = true;
      } catch (err: any) {
        if (err?.code !== "P2002") throw err;
      }
      hasSent = true;

      if (newlyCreated) {
        void prisma.notification
          .create({
            data: {
              userId: targetUser.id,
              type: "SECRET_LOVER",
              title: "Secret Admirer Added",
              message: "Someone on campus secretly admires you! Your secret lover count just went up.",
              link: `/u/${targetUser.username}`,
            },
          })
          .catch(() => {});
      }
    }

    const [secretLoverCount, reverseToken] = await Promise.all([
      prisma.secretLover.count({ where: { recipientId: targetUser.id } }),
      hasSent
        ? prisma.secretLover.findUnique({
            where: {
              senderId_recipientId: {
                senderId: targetUser.id,
                recipientId: currentUser.id,
              },
            },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    const isMutual = hasSent && !!reverseToken;

    // Check for Secret Admirer Milestone (Section 8)
    if (newlyCreated) {
      const eligibleMilestone = getEligibleMilestone(
        secretLoverCount,
        targetUser.lastAcknowledgedAdmirerMilestone || 0
      );
      if (eligibleMilestone) {
        void prisma.notification
          .create({
            data: {
              userId: targetUser.id,
              type: "ADMIRER_MILESTONE",
              title: "Secret Admirer Milestone Reached",
              message: `You reached ${eligibleMilestone} Secret Admirers! Nobody knows who. Keep glowing.`,
              link: `/u/${targetUser.username}`,
            },
          })
          .catch(() => {});
      }
    }

    invalidateServerCache("discover:");
    invalidateServerCache("leaderboard:");

    return NextResponse.json({
      success: true,
      hasSent,
      isMutual,
      secretLoverCount,
    });
  } catch (error) {
    console.error("Secret lover API error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
