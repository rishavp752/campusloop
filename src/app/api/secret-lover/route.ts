import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getEligibleMilestone } from "@/lib/admirer-milestones";

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Authentication required to send a Secret Lover token." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { targetUserId, targetUsername } = body;

    const targetUser = await prisma.user.findFirst({
      where: targetUserId
        ? { id: targetUserId }
        : { username: targetUsername?.toLowerCase() },
      include: {
        settings: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Target student not found." }, { status: 404 });
    }

    if (currentUser.id === targetUser.id) {
      return NextResponse.json(
        { error: "You cannot send a secret admirer token to yourself." },
        { status: 400 }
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

    if (existingToken) {
      // Withdraw token
      await prisma.secretLover.delete({
        where: { id: existingToken.id },
      });
      hasSent = false;
    } else {
      // Send token
      await prisma.secretLover.create({
        data: {
          senderId: currentUser.id,
          recipientId: targetUser.id,
        },
      });
      hasSent = true;

      // Create anonymous notification
      await prisma.notification.create({
        data: {
          userId: targetUser.id,
          type: "SECRET_LOVER",
          title: "Secret Admirer Added 💕",
          message: "Someone on campus secretly admires you! Your secret lover count just went up.",
          link: `/u/${targetUser.username}`,
        },
      });
    }

    const secretLoverCount = await prisma.secretLover.count({
      where: { recipientId: targetUser.id },
    });

    // Check for Secret Admirer Milestone (Section 8)
    if (hasSent) {
      const eligibleMilestone = getEligibleMilestone(
        secretLoverCount,
        targetUser.lastAcknowledgedAdmirerMilestone || 0
      );
      if (eligibleMilestone) {
        await prisma.notification.create({
          data: {
            userId: targetUser.id,
            type: "ADMIRER_MILESTONE",
            title: "Secret Admirer Milestone Reached",
            message: `You reached ${eligibleMilestone} Secret Admirers! Nobody knows who. Keep glowing.`,
            link: `/u/${targetUser.username}`,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      hasSent,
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
