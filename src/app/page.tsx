import React from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateRating } from "@/lib/utils";
import LandingShowcase from "@/components/landing/LandingShowcase";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const currentUser = await getCurrentUser();
  if (currentUser) {
    redirect("/home");
  }

  const topUsers = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      role: "STUDENT",
      profile: { isPublic: true },
    },
    take: 3,
    include: {
      profile: true,
      votesReceived: {
        select: { type: true },
      },
      _count: {
        select: {
          secretLoversReceived: true,
        },
      },
    },
  });

  const featuredStudents = topUsers.map((u) => {
    let green = 0;
    let red = 0;
    for (const v of u.votesReceived) {
      if (v.type === "GREEN") green++;
      else if (v.type === "RED") red++;
    }
    const rating = calculateRating(green, red);
    let interests: string[] = [];
    try {
      interests = JSON.parse(u.profile?.interests || "[]");
    } catch {}

    return {
      id: u.id,
      username: u.username,
      displayName: u.profile?.displayName || u.username,
      bio: u.profile?.bio,
      college: u.profile?.college || "Hive Member",
      department: u.profile?.department,
      academicYear: u.profile?.academicYear,
      avatarUrl: u.profile?.avatarUrl,
      greenCount: rating.greenVotes,
      redCount: rating.redVotes,
      greenPercentage: rating.greenPercentage,
      totalVotes: rating.totalVotes,
      secretLoverCount: u._count.secretLoversReceived,
      statusText: rating.statusText,
      interests,
    };
  });

  return <LandingShowcase featuredStudents={featuredStudents} />;
}
