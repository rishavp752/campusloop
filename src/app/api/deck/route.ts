import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateRating } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    // Get IDs of users current user has already voted on
    const existingVotes = await prisma.vote.findMany({
      where: { voterId: currentUser.id },
      select: { targetUserId: true },
    });
    const votedUserIds = new Set(existingVotes.map((v) => v.targetUserId));
    votedUserIds.add(currentUser.id);

    // Fetch peers
    const peers = await prisma.user.findMany({
      where: {
        status: "ACTIVE",
        role: "STUDENT",
        id: { notIn: Array.from(votedUserIds) },
        profile: { isPublic: true },
      },
      take: 30,
      orderBy: { createdAt: "desc" },
      include: {
        profile: true,
        votesReceived: true,
        _count: { select: { secretLoversReceived: true } },
      },
    });

    // If all unvoted peers are exhausted, fall back to other active peers
    const finalPeers = peers.length > 0 ? peers : await prisma.user.findMany({
      where: {
        status: "ACTIVE",
        role: "STUDENT",
        id: { not: currentUser.id },
        profile: { isPublic: true },
      },
      take: 20,
      include: {
        profile: true,
        votesReceived: true,
        _count: { select: { secretLoversReceived: true } },
      },
    });

    const cards = finalPeers.map((u, idx) => {
      let green = 0;
      let red = 0;
      for (const v of u.votesReceived) {
        if (v.type === "GREEN") green++;
        else if (v.type === "RED") red++;
      }
      const rating = calculateRating(green, red);

      let interests: string[] = [];
      let skills: string[] = [];
      try {
        if (u.profile?.interests) interests = JSON.parse(u.profile.interests);
        if (u.profile?.skills) skills = JSON.parse(u.profile.skills);
      } catch {}

      return {
        id: u.id,
        username: u.username,
        displayName: u.profile?.displayName || u.username,
        bio: u.profile?.bio || "",
        college: u.profile?.college || "CampusLoop Member",
        department: u.profile?.department || "Student",
        academicYear: u.profile?.academicYear || "Student",
        avatarUrl: u.profile?.avatarUrl,
        greenFlags: green,
        redFlags: red,
        greenPercentage: rating.greenPercentage,
        interests: Array.isArray(interests) ? interests : [],
        skills: Array.isArray(skills) ? skills : [],
        rank: idx + 1,
      };
    });

    return NextResponse.json({ cards });
  } catch (error) {
    console.error("Deck fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch deck" }, { status: 500 });
  }
}
