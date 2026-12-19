import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    // 1. Total admirers count (identities remain strictly secret)
    const admirersCount = await prisma.secretLover.count({
      where: { recipientId: currentUser.id },
    });

    // 2. Who currentUser has sent crushes to
    const sentCrushes = await prisma.secretLover.findMany({
      where: { senderId: currentUser.id },
      include: {
        recipient: {
          include: {
            profile: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // 3. Who has sent crushes to currentUser (to check mutuals)
    const receivedCrushes = await prisma.secretLover.findMany({
      where: { recipientId: currentUser.id },
      select: { senderId: true },
    });
    const admirerIds = new Set(receivedCrushes.map((r) => r.senderId));

    // Process sent crushes and mark mutual matches
    const myCrushes = [];
    const mutualMatches = [];

    for (const sc of sentCrushes) {
      const isMutual = admirerIds.has(sc.recipientId);
      const studentData = {
        id: sc.recipient.id,
        username: sc.recipient.username,
        displayName: sc.recipient.profile?.displayName || sc.recipient.username,
        college: sc.recipient.profile?.college || "CampusLoop Member",
        department: sc.recipient.profile?.department || "Student",
        academicYear: sc.recipient.profile?.academicYear || "Student",
        avatarUrl: sc.recipient.profile?.avatarUrl,
        isMutual,
        crushedAt: sc.createdAt.toISOString(),
      };

      myCrushes.push(studentData);
      if (isMutual) {
        mutualMatches.push(studentData);
      }
    }

    return NextResponse.json({
      admirersCount,
      myCrushes,
      mutualMatches,
      lastMilestone: currentUser.lastAcknowledgedAdmirerMilestone || 0,
    });
  } catch (error) {
    console.error("Crushes GET error:", error);
    return NextResponse.json({ error: "Failed to fetch crushes" }, { status: 500 });
  }
}
