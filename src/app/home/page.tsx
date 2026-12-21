import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { calculateRating } from "@/lib/utils";
import Link from "next/link";
import PostCard from "@/components/posts/PostCard";
import Avatar from "@/components/ui/Avatar";
import NewBuzzButton from "@/components/posts/NewBuzzButton";
import ScoreDisplay from "@/components/profile/ScoreDisplay";
import HomeDualFeed from "@/components/home/HomeDualFeed";
import { Gamepad2, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AuthenticatedHomePage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    redirect("/login");
  }

  // Fetch all home feed data in a parallel batch (eliminates serial DB waterfalls)
  const [userGreenVotes, userRedVotes, userSecretLovers, peerUsers, posts] =
    await Promise.all([
      prisma.vote.count({ where: { targetUserId: currentUser.id, type: "GREEN" } }),
      prisma.vote.count({ where: { targetUserId: currentUser.id, type: "RED" } }),
      prisma.secretLover.count({ where: { recipientId: currentUser.id } }),
      prisma.user.findMany({
        where: {
          status: "ACTIVE",
          role: "STUDENT",
          id: { not: currentUser.id },
          profile: { isPublic: true },
        },
        take: 4,
        include: {
          profile: true,
          votesReceived: {
            select: { type: true },
          },
          _count: { select: { secretLoversReceived: true } },
        },
      }),
      prisma.post.findMany({
        where: { isHidden: false },
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          poll: {
            include: {
              options: {
                include: {
                  _count: { select: { votes: true } },
                },
              },
            },
          },
          reactions: {
            select: { emojiType: true },
          },
          _count: {
            select: {
              comments: { where: { isHidden: false } },
              reactions: true,
            },
          },
        },
      }),
    ]);

  // Scope user-specific reaction and poll-vote lookups strictly to the 10 fetched posts/polls
  const fetchedPostIds = posts.map((p) => p.id);
  const fetchedPollIds = posts
    .map((p) => p.poll?.id)
    .filter((id): id is string => Boolean(id));

  const [userVotes, userReactions] = await Promise.all([
    fetchedPollIds.length > 0
      ? prisma.pollVote.findMany({
          where: { userId: currentUser.id, pollId: { in: fetchedPollIds } },
          select: { pollId: true, pollOptionId: true },
        })
      : Promise.resolve([]),
    fetchedPostIds.length > 0
      ? prisma.postReaction.findMany({
          where: { userId: currentUser.id, postId: { in: fetchedPostIds } },
          select: { postId: true, emojiType: true },
        })
      : Promise.resolve([]),
  ]);

  const userRating = calculateRating(userGreenVotes, userRedVotes);

  const suggestedStudents = peerUsers.map((u) => {
    let green = 0;
    let red = 0;
    for (const v of u.votesReceived) {
      if (v.type === "GREEN") green++;
      else if (v.type === "RED") red++;
    }
    const rating = calculateRating(green, red);

    // Format short department (e.g. "Electronics", "IT", "CSE")
    let shortDept = "Student";
    if (u.profile?.department) {
      if (u.profile.department.toLowerCase().includes("computer") || u.profile.department.toLowerCase().includes("cse")) {
        shortDept = "CSE";
      } else if (u.profile.department.toLowerCase().includes("electronic") || u.profile.department.toLowerCase().includes("ece")) {
        shortDept = "Electronics";
      } else if (u.profile.department.toLowerCase().includes("information") || u.profile.department.toLowerCase().includes("it")) {
        shortDept = "IT";
      } else if (u.profile.department.toLowerCase().includes("mechanical")) {
        shortDept = "Mechanical";
      } else if (u.profile.department.toLowerCase().includes("civil")) {
        shortDept = "Civil";
      } else if (u.profile.department.toLowerCase().includes("electrical")) {
        shortDept = "Electrical";
      } else {
        shortDept = u.profile.department.split(" ")[0];
      }
    }

    const shortYear = u.profile?.academicYear
      ? u.profile.academicYear.replace("Year", "").trim()
      : "";

    return {
      id: u.id,
      username: u.username,
      displayName: u.profile?.displayName || u.username,
      department: shortDept,
      academicYear: shortYear ? `${shortYear}` : "",
      avatarUrl: u.profile?.avatarUrl,
      greenCount: rating.greenVotes,
    };
  });

  const deckCards = peerUsers.map((u, idx) => {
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
      college: u.profile?.college || "Hive Member",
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

  const userPollVotesMap: Record<string, string> = {};
  const userReactionsMap: Record<string, string[]> = {};
  for (const pv of userVotes) userPollVotesMap[pv.pollId] = pv.pollOptionId;
  for (const pr of userReactions) {
    if (!userReactionsMap[pr.postId]) userReactionsMap[pr.postId] = [];
    userReactionsMap[pr.postId].push(pr.emojiType);
  }

  const formattedPosts = posts.map((post) => {
    const reactionCounts: Record<string, number> = {
      FIRE: 0,
      LOVE: 0,
      HAHA: 0,
      LAUGH: 0,
      SKULL: 0,
      HEART: 0,
      EYES: 0,
    };
    for (const r of post.reactions) {
      if (r.emojiType === "LAUGH" || r.emojiType === "HAHA") {
        reactionCounts.HAHA++;
        reactionCounts.LAUGH++;
      } else if (r.emojiType === "HEART" || r.emojiType === "LOVE") {
        reactionCounts.LOVE++;
        reactionCounts.HEART++;
      } else if (reactionCounts[r.emojiType] !== undefined) {
        reactionCounts[r.emojiType]++;
      }
    }

    let pollData = null;
    if (post.poll) {
      const totalPollVotes = post.poll.options.reduce((sum, opt) => sum + opt._count.votes, 0);
      pollData = {
        id: post.poll.id,
        question: post.poll.question,
        expiresAt: post.poll.expiresAt.toISOString(),
        isExpired: new Date() > post.poll.expiresAt,
        totalVotes: totalPollVotes,
        userSelectedOptionId: userPollVotesMap[post.poll.id] || null,
        options: post.poll.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          votesCount: opt._count.votes,
          percentage: totalPollVotes > 0 ? Math.round((opt._count.votes / totalPollVotes) * 100) : 0,
        })),
      };
    }

    return {
      id: post.id,
      content: post.content,
      createdAt: post.createdAt.toISOString(),
      isAnonymous: true,
      author: {
        isAnonymous: true,
        label: "Anonymous Student",
        badge: "Campus",
      },
      commentsCount: post._count.comments,
      reactionsCount: post._count.reactions,
      reactionCounts,
      userReactions: userReactionsMap[post.id] || [],
      poll: pollData,
    };
  });

  const firstName = currentUser.profile?.displayName?.split(" ")[0] || currentUser.username;
  const fullName = currentUser.profile?.displayName || currentUser.username;
  const shortUserDept = currentUser.profile?.department
    ? currentUser.profile.department.includes("Computer") ? "CSE" : currentUser.profile.department.split(" ")[0]
    : "Student";
  const userYear = currentUser.profile?.academicYear || "Student";

  return (
    <div className="w-full">
      {/* DESKTOP THREE-COLUMN LAYOUT (>= 1024px) */}
      <div className="hidden lg:flex justify-center gap-16 px-14 pt-12 max-w-[1280px] mx-auto">
        {/* LEFT COLUMN: 230px (Profile mini-card + campus score + admirers) */}
        <aside className="w-[230px] shrink-0 flex flex-col">
          {/* Profile mini-card */}
          <Link href={`/u/${currentUser.username}`} className="group block">
            <Avatar
              name={fullName}
              username={currentUser.username}
              src={currentUser.profile?.avatarUrl}
              size="lg"
              className="mb-3.5 transition-transform group-hover:scale-105"
            />
            <h2 className="font-sora font-semibold text-lg text-text leading-tight group-hover:text-primary transition-colors">
              {fullName}
            </h2>
            <p className="text-xs text-muted mt-1 leading-normal">
              @{currentUser.username} · {shortUserDept} · {userYear}
            </p>
          </Link>

          {/* Hairline Divider */}
          <div className="hairline-b my-6" />

          {/* Campus Score Block */}
          <ScoreDisplay
            greenPercentage={userRating.greenPercentage}
            greenVotes={userRating.greenVotes}
            redVotes={userRating.redVotes}
            totalVotes={userRating.totalVotes}
            isUnrated={userRating.isUnrated}
            size="sidebar"
          />

          {/* Hairline Divider */}
          <div className="hairline-b my-6" />

          {/* Secret Admirers Block */}
          <div className="flex items-start gap-3">
            <span className="font-sora font-light text-4xl text-coral leading-none tabular-nums">
              {userSecretLovers}
            </span>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-text leading-tight">
                Secret Admirers
              </span>
              <span className="text-[11px] text-muted leading-tight mt-0.5">
                keeping an eye out
              </span>
            </div>
          </div>
        </aside>

        {/* CENTRE COLUMN: 600px (Feed / Content) */}
        <section className="w-[600px] shrink-0 min-w-0">
          {/* Eyebrow Label */}
          <span className="eyebrow text-primary block mb-2">
            MULTI-CAMPUS FEED
          </span>

          {/* Hero Greeting */}
          <h1 className="font-sora font-light text-[46px] leading-[1.1] tracking-[-0.04em] text-text mb-8">
            Hey, <span className="font-semibold">{firstName}.</span>
          </h1>

          {/* Hairline Divider before feed */}
          <div className="hairline-b mb-7" />

          {/* Dual Feed / Deck Container */}
          <HomeDualFeed initialCards={deckCards} posts={formattedPosts} />
        </section>

        {/* RIGHT COLUMN: 230px (New Hive Buzz CTA + Buggy Blitz + Suggested Students) */}
        <aside className="w-[230px] shrink-0 flex flex-col">
          {/* Primary CTA pill button */}
          <NewBuzzButton />

          {/* Buggy Blitz Arcade Launch Card — never eagerly prefetch heavy 3D /race bundle */}
          <Link
            prefetch={false}
            href="/race"
            className="mt-4 group rounded-2xl border border-border bg-surface-elevated p-4 hover:border-amber-400/60 transition-all block relative overflow-hidden"
          >
            <div className="flex items-center justify-between text-amber-500 dark:text-amber-400 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider">
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Arcade · 4 Tracks</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="font-display font-bold text-sm text-text">
              Buggy Blitz Race
            </p>
            <p className="text-[11px] text-muted mt-0.5 leading-snug">
              Race friends live or challenge AI bots solo.
            </p>
          </Link>

          {/* Suggested Students */}
          <div className="mt-9">
            <span className="eyebrow flex items-center gap-1.5 mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
              <span>SUGGESTED STUDENTS</span>
            </span>

            <div className="flex flex-col gap-4">
              {suggestedStudents.map((student) => (
                <Link
                  key={student.id}
                  href={`/u/${student.username}`}
                  className="flex items-center justify-between group py-1"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <Avatar
                        name={student.displayName}
                        username={student.username}
                        src={student.avatarUrl}
                        size="sm"
                      />
                      <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-green ring-2 ring-bg" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-sora font-semibold text-xs text-text truncate group-hover:text-primary transition-colors">
                        {student.displayName}
                      </p>
                      <p className="text-[11px] text-muted truncate">
                        {student.department} {student.academicYear ? `· ${student.academicYear}` : ""}
                      </p>
                    </div>
                  </div>

                  {student.greenCount > 0 && (
                    <span className="font-sora font-medium text-xs text-green tabular-nums shrink-0 ml-2">
                      {student.greenCount}
                    </span>
                  )}
                </Link>
              ))}
            </div>

            {/* Link to Leaderboard */}
            <Link
              prefetch={process.env.NODE_ENV === "production"}
              href="/leaderboard"
              className="text-primary hover:underline text-xs font-medium block mt-7 transition-colors"
            >
              View campus leaderboard
            </Link>
          </div>
        </aside>
      </div>

      {/* MOBILE SINGLE COLUMN LAYOUT (< 1024px) */}
      <div className="lg:hidden max-w-xl mx-auto px-5 py-6">
        {/* Eyebrow Label */}
        <span className="eyebrow text-primary block mb-1">
          MULTI-CAMPUS FEED
        </span>

        {/* Hero Greeting */}
        <h1 className="font-sora font-light text-[34px] leading-[1.15] tracking-[-0.04em] text-text mb-5">
          Hey, <span className="font-semibold">{firstName}.</span>
        </h1>

        {/* Compact Mobile Score Block */}
        <div className="hairline rounded-2xl p-4 bg-soft/30 mb-6">
          <div className="flex items-baseline justify-between mb-1.5">
            <span className="eyebrow">YOUR REPUTATION</span>
            {userRating.totalVotes > 0 ? (
              <div className="flex items-baseline gap-0.5">
                <span className="font-sora font-light text-2xl text-text tabular-nums">
                  {userRating.greenPercentage}
                </span>
                <span className="font-sora text-sm text-green">%</span>
              </div>
            ) : (
              <span className="text-xs text-muted">Unrated yet</span>
            )}
          </div>
          <div className="w-full h-[3px] rounded-full overflow-hidden flex bg-border my-2">
            {userRating.totalVotes > 0 && (
              <>
                <div
                  style={{ width: `${userRating.greenPercentage}%` }}
                  className="h-full bg-green rounded-l-full"
                />
                <div
                  style={{ width: `${100 - userRating.greenPercentage}%` }}
                  className="h-full bg-coral rounded-r-full"
                />
              </>
            )}
          </div>
          <div className="flex justify-between text-[11px] text-muted">
            <span>{userRating.greenVotes} Green Flags</span>
            <span>{userSecretLovers} Secret Admirers</span>
          </div>
        </div>

        {/* Mobile Buggy Blitz Quick Launch — never eagerly prefetch heavy 3D /race bundle */}
        <Link
          prefetch={false}
          href="/race"
          className="mb-6 rounded-2xl border border-border bg-surface-elevated p-4 flex items-center justify-between gap-3 hover:border-amber-400/60 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm text-text">
                Buggy Blitz · 4 Tracks
              </p>
              <p className="text-xs text-muted truncate">
                Landscape fullscreen racing · solo or live rooms
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
        </Link>

        {/* Suggested Students Horizontal Scroll on Mobile */}
        {suggestedStudents.length > 0 && (
          <div className="mb-6">
            <span className="eyebrow block mb-2.5">DISCOVER PEERS</span>
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-5 px-5 no-scrollbar">
              {suggestedStudents.map((student) => (
                <Link
                  key={student.id}
                  href={`/u/${student.username}`}
                  className="hairline rounded-xl p-3 bg-surface-elevated flex items-center gap-2.5 shrink-0 min-w-[170px]"
                >
                  <Avatar
                    name={student.displayName}
                    username={student.username}
                    src={student.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="font-sora font-semibold text-xs text-text truncate">
                      {student.displayName}
                    </p>
                    <p className="text-[10px] text-muted truncate">
                      {student.department}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Hairline Divider before feed */}
        <div className="hairline-b mb-6" />

        {/* Mobile Dual Feed / Deck Container */}
        <HomeDualFeed initialCards={deckCards} posts={formattedPosts} />
      </div>
    </div>
  );
}
