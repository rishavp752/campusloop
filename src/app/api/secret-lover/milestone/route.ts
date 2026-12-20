import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getEligibleMilestone, getCurrentMilestoneTier } from "@/lib/admirer-milestones";
import { safeParseJson, verifySameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const count = await prisma.secretLover.count({
      where: { recipientId: user.id },
    });

    const eligibleMilestone = getEligibleMilestone(
      count,
      user.lastAcknowledgedAdmirerMilestone || 0
    );
    const currentTier = getCurrentMilestoneTier(count);

    return NextResponse.json({
      count,
      eligibleMilestone,
      currentTier,
      lastAcknowledged: user.lastAcknowledgedAdmirerMilestone || 0,
    });
  } catch (error) {
    console.error("Admirer milestone GET error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await safeParseJson<{ milestone?: unknown }>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const { milestone } = body;

    if (typeof milestone !== "number" || !Number.isInteger(milestone) || milestone <= 0) {
      return NextResponse.json({ error: "Invalid milestone number" }, { status: 400 });
    }

    // Authoritative server check: recipient count MUST be at least the milestone
    const count = await prisma.secretLover.count({
      where: { recipientId: user.id },
    });

    if (count < milestone) {
      return NextResponse.json({ error: "Milestone not yet achieved" }, { status: 400 });
    }

    const currentAcknowledged = user.lastAcknowledgedAdmirerMilestone || 0;
    if (milestone <= currentAcknowledged) {
      return NextResponse.json({ success: true, acknowledged: currentAcknowledged });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastAcknowledgedAdmirerMilestone: milestone,
      },
    });

    return NextResponse.json({ success: true, acknowledged: milestone });
  } catch (error) {
    console.error("Admirer milestone POST error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
