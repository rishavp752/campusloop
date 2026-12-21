import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { calculateRating } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q")?.toLowerCase().trim() || "";
    const college = searchParams.get("college")?.trim() || "";
    const department = searchParams.get("department") || "";
    const academicYear = searchParams.get("year") || "";

    const users = await prisma.user.findMany({
      where: {
        status: "ACTIVE",
        role: "STUDENT",
        profile: {
          isPublic: true,
          ...(college && { college: { contains: college } }),
          ...(department && { department }),
          ...(academicYear && { academicYear }),
        },
      },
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
      take: 60,
    });

    const students = users
      .map((u) => {
        let greenCount = 0;
        let redCount = 0;
        for (const v of u.votesReceived) {
          if (v.type === "GREEN") greenCount++;
          else if (v.type === "RED") redCount++;
        }

        const rating = calculateRating(greenCount, redCount);

        let parsedInterests: string[] = [];
        let parsedSkills: string[] = [];
        try {
          parsedInterests = JSON.parse(u.profile?.interests || "[]");
        } catch {}
        try {
          parsedSkills = JSON.parse(u.profile?.skills || "[]");
        } catch {}

        return {
          id: u.id,
          username: u.username,
          displayName: u.profile?.displayName || u.username,
          bio: u.profile?.bio,
          college: u.profile?.college || "CampusLoop Member",
          department: u.profile?.department,
          academicYear: u.profile?.academicYear,
          interests: parsedInterests,
          skills: parsedSkills,
          avatarUrl: u.profile?.avatarUrl,
          greenCount: rating.greenVotes,
          redCount: rating.redVotes,
          greenPercentage: rating.greenPercentage,
          totalVotes: rating.totalVotes,
          secretLoverCount: u._count.secretLoversReceived,
          statusText: rating.statusText,
        };
      })
      .filter((s) => {
        if (!query) return true;
        const haystack = `${s.username} ${s.displayName} ${s.college} ${s.bio || ""} ${s.department} ${s.interests.join(" ")} ${s.skills.join(" ")}`.toLowerCase();
        return haystack.includes(query);
      });

    return NextResponse.json(
      { students },
      { headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60" } }
    );
  } catch (error) {
    console.error("Discover API error:", error);
    return NextResponse.json({ error: "Failed to discover students." }, { status: 500 });
  }
}
