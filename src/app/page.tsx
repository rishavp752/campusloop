import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { prisma } from "@/lib/db";
import { ArrowRight, Shield, Heart, Trophy, Flag, Sparkles } from "lucide-react";
import ProfileCard from "@/components/profile/ProfileCard";
import { calculateRating } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  // Fetch top 3 student profiles for showcase
  const topUsers = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      role: "STUDENT",
      profile: { isPublic: true },
    },
    take: 3,
    include: {
      profile: true,
      votesReceived: true,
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

  return (
    <div className="w-full max-w-5xl mx-auto px-6 md:px-14 py-12 md:py-20 flex flex-col items-center text-center">
      {/* Top Eyebrow */}
      <span className="eyebrow text-primary mb-3">
        ASANSOL ENGINEERING COLLEGE
      </span>

      {/* Hero Title */}
      <h1 className="font-sora font-light text-4xl sm:text-5xl md:text-6xl lg:text-7xl leading-[1.08] tracking-[-0.04em] text-text max-w-3xl">
        Your campus. <br />
        Your people. <span className="font-semibold text-primary">Your world.</span>
      </h1>

      {/* Subtitle */}
      <p className="font-sans text-muted text-base md:text-lg max-w-xl mt-6 leading-relaxed">
        The calm, authentic social network built for students of Asansol Engineering College. Discover peers, cast green flags, and chat in total confidence.
      </p>

      {/* Primary Actions */}
      <div className="flex items-center gap-3.5 mt-8 flex-wrap justify-center">
        <Link
          href="/signup"
          className="px-7 py-3.5 rounded-full bg-primary text-on-primary font-sans font-medium text-sm hover:bg-primary-hover shadow-sm transition-all"
        >
          Join Your Campus
        </Link>
        <Link
          href="/explore"
          className="px-6 py-3.5 rounded-full border border-border text-text hover:border-primary/40 font-sans font-medium text-sm transition-colors"
        >
          Explore AEC Directory
        </Link>
      </div>

      {/* Hairline Divider */}
      <div className="w-full hairline-b my-16 md:my-20" />

      {/* Feature Pillars (Editorial 3-column Minimal) */}
      <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8 text-left">
        <div className="space-y-2">
          <div className="w-8 h-8 rounded-full bg-green/10 text-green flex items-center justify-center mb-4">
            <Flag className="w-4 h-4 stroke-[2]" />
          </div>
          <h2 className="font-sora font-semibold text-base text-text">
            Green Flag Reputation
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            Constructive, anonymous peer recognition. Celebrate the helpful classmates, inspiring coders, and campus icons.
          </p>
        </div>

        <div className="space-y-2">
          <div className="w-8 h-8 rounded-full bg-soft text-primary flex items-center justify-center mb-4">
            <Shield className="w-4 h-4 stroke-[2]" />
          </div>
          <h2 className="font-sora font-semibold text-base text-text">
            Anonymous Buzz & Chat
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            Discuss campus life freely. Send 2-message anonymous notes that unlock only when both participants mutually consent.
          </p>
        </div>

        <div className="space-y-2">
          <div className="w-8 h-8 rounded-full bg-coral/10 text-coral flex items-center justify-center mb-4">
            <Heart className="w-4 h-4 stroke-[2]" />
          </div>
          <h2 className="font-sora font-semibold text-base text-text">
            Secret Admirers
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            Send tokens to students you admire from afar. Counts are celebrated at milestones while sender identities are strictly protected.
          </p>
        </div>
      </div>

      {/* Hairline Divider */}
      <div className="w-full hairline-b my-16 md:my-20" />

      {/* Featured Students Showcase */}
      <div className="w-full text-left">
        <div className="flex items-center justify-between mb-8">
          <div>
            <span className="eyebrow block">AEC STUDENT DIRECTORY</span>
            <h2 className="font-sora font-light text-2xl md:text-3xl text-text mt-1">
              Connect with classmates
            </h2>
          </div>
          <Link
            href="/explore"
            className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {featuredStudents.map((student) => (
            <ProfileCard key={student.id} student={student} />
          ))}
        </div>
      </div>

      {/* Footer Notice */}
      <footer className="w-full mt-24 pt-8 hairline-t text-xs text-muted flex flex-col sm:flex-row items-center justify-between gap-4">
        <p>
          © {new Date().getFullYear()} CampusLoop · Independently operated for students of Asansol Engineering College.
        </p>
        <div className="flex items-center gap-4">
          <Link href="/community-guidelines" className="hover:text-text transition-colors">
            Guidelines
          </Link>
          <Link href="/privacy" className="hover:text-text transition-colors">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-text transition-colors">
            Terms
          </Link>
        </div>
      </footer>
    </div>
  );
}
