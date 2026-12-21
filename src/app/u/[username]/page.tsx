import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateRating, formatRelativeTime } from "@/lib/utils";
import { sanitizeHttpUrl } from "@/lib/security";
import FlagVotingCard from "@/components/voting/FlagVotingCard";
import SecretLoverButton from "@/components/voting/SecretLoverButton";
import Avatar from "@/components/ui/Avatar";
import Link from "next/link";
import {
  Calendar,
  GraduationCap,
  Building,
  Edit3,
  Github,
  Linkedin,
  Instagram,
  Twitter,
  ArrowLeft,
  Lock,
  Camera,
} from "lucide-react";
import ProfileConnectButton from "./ProfileConnectButton";
import AnonymousMessageButton from "./AnonymousMessageButton";

export const dynamic = "force-dynamic";

export default async function UserProfilePage({
  params,
}: {
  params: { username: string };
}) {
  const username = params.username.toLowerCase();
  const currentUser = await getCurrentUser();

  const user = await prisma.user.findUnique({
    where: { username },
    include: {
      profile: true,
      comments: {
        where: { isHidden: false },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          content: true,
          createdAt: true,
        },
      },
    },
  });

  if (!user || user.status === "SUSPENDED") {
    notFound();
  }

  const isSelf = currentUser?.id === user.id;

  // Counts
  const [greenCount, redCount, secretLoverCount] = await Promise.all([
    prisma.vote.count({ where: { targetUserId: user.id, type: "GREEN" } }),
    prisma.vote.count({ where: { targetUserId: user.id, type: "RED" } }),
    prisma.secretLover.count({ where: { recipientId: user.id } }),
  ]);

  const rating = calculateRating(greenCount, redCount);

  let initialUserVote: "GREEN" | "RED" | null = null;
  let initialHasSentSecretLover = false;
  let connectionStatus: "NONE" | "PENDING_SENT" | "PENDING_RECEIVED" | "CONNECTED" = "NONE";

  if (currentUser && !isSelf) {
    const [vote, secretLover, connection, sentReq, recReq] = await Promise.all([
      prisma.vote.findUnique({
        where: {
          voterId_targetUserId: {
            voterId: currentUser.id,
            targetUserId: user.id,
          },
        },
      }),
      prisma.secretLover.findUnique({
        where: {
          senderId_recipientId: {
            senderId: currentUser.id,
            recipientId: user.id,
          },
        },
      }),
      prisma.connection.findFirst({
        where: {
          OR: [
            { userAId: currentUser.id, userBId: user.id },
            { userAId: user.id, userBId: currentUser.id },
          ],
        },
      }),
      prisma.connectionRequest.findUnique({
        where: {
          senderId_receiverId: {
            senderId: currentUser.id,
            receiverId: user.id,
          },
        },
      }),
      prisma.connectionRequest.findUnique({
        where: {
          senderId_receiverId: {
            senderId: user.id,
            receiverId: currentUser.id,
          },
        },
      }),
    ]);

    if (vote) initialUserVote = vote.type as "GREEN" | "RED";
    if (secretLover) initialHasSentSecretLover = true;

    if (connection) {
      connectionStatus = "CONNECTED";
    } else if (sentReq && sentReq.status === "PENDING") {
      connectionStatus = "PENDING_SENT";
    } else if (recReq && recReq.status === "PENDING") {
      connectionStatus = "PENDING_RECEIVED";
    }
  }

  // Parse arrays
  let interests: string[] = [];
  let skills: string[] = [];
  let socials: Record<string, string> = {};

  try {
    interests = JSON.parse(user.profile?.interests || "[]");
  } catch {}
  try {
    skills = JSON.parse(user.profile?.skills || "[]");
  } catch {}
  try {
    const rawSocials = JSON.parse(user.profile?.socialLinks || "{}");
    if (rawSocials && typeof rawSocials === "object" && !Array.isArray(rawSocials)) {
      for (const key of ["github", "linkedin", "instagram", "twitter"]) {
        const clean = sanitizeHttpUrl(rawSocials[key]);
        if (clean) socials[key] = clean;
      }
    }
  } catch {}

  const showDept = user.profile?.showDepartment ?? true;
  const showYear = user.profile?.showYear ?? true;
  const showInterests = user.profile?.showInterests ?? true;
  const showSkills = user.profile?.showSkills ?? true;
  const showSocials = user.profile?.showSocials ?? true;

  const displayName = user.profile?.displayName || user.username;
  const college = user.profile?.college || "Hive Member";
  const dept = user.profile?.department || "Student";
  const year = user.profile?.academicYear || "Student";
  const joinDate = new Date(user.createdAt).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  return (
    <div className="max-w-3xl mx-auto px-6 md:px-14 py-8 md:py-12 flex flex-col gap-10">
      {/* Top Breadcrumb */}
      <div>
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Directory</span>
        </Link>
      </div>

      {/* ================= GENEROUS TOP BLOCK ================= */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {/* 96px Avatar */}
            {isSelf ? (
              <Link href="/settings" className="relative group cursor-pointer" title="Change profile photo">
                <Avatar
                  name={displayName}
                  username={user.username}
                  src={user.profile?.avatarUrl}
                  size="hero"
                  className="w-24 h-24 text-2xl shrink-0 group-hover:ring-2 group-hover:ring-primary/40 transition-all"
                />
                <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity backdrop-blur-[1px]">
                  <Camera className="w-5 h-5 mb-0.5" />
                  <span className="text-[10px] font-medium">Edit</span>
                </div>
              </Link>
            ) : (
              <Avatar
                name={displayName}
                username={user.username}
                src={user.profile?.avatarUrl}
                size="hero"
                className="w-24 h-24 text-2xl shrink-0"
              />
            )}
            <div className="min-w-0">
              <h1 className="font-sora font-semibold text-2xl md:text-[32px] text-text leading-tight">
                {displayName}
              </h1>
              <p className="text-sm text-muted mt-0.5">@{user.username}</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {isSelf ? (
              <Link
                href="/settings"
                className="px-6 py-2.5 rounded-full border border-border hover:border-primary text-text text-sm font-medium transition-colors inline-flex items-center gap-2"
              >
                <Edit3 className="w-4 h-4 stroke-[2]" />
                <span>Edit Profile</span>
              </Link>
            ) : (
              <>
                <ProfileConnectButton
                  targetUserId={user.id}
                  targetUsername={user.username}
                  initialStatus={connectionStatus}
                  isAuthenticated={!!currentUser}
                />
                <AnonymousMessageButton
                  targetUserId={user.id}
                  targetUsername={user.username}
                  targetDisplayName={displayName}
                  isAuthenticated={!!currentUser}
                />
              </>
            )}
          </div>
        </div>

        {/* Metadata Row: Department / Year / Join Date */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          {(showDept || isSelf) && (
            <>
              <span>{dept}</span>
              <span>·</span>
            </>
          )}
          {(showYear || isSelf) && (
            <>
              <span>{year}</span>
              <span>·</span>
            </>
          )}
          <span>{college}</span>
          <span>·</span>
          <span>Joined {joinDate}</span>
        </div>

        {/* Bio: Inter 16px */}
        {user.profile?.bio && (
          <p className="font-sans text-[16px] text-text/90 leading-relaxed max-w-2xl">
            {user.profile.bio}
          </p>
        )}

        {/* Interests as soft chips & Skills as outlined chips */}
        {(((showInterests || isSelf) && interests.length > 0) ||
          ((showSkills || isSelf) && skills.length > 0)) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(showInterests || isSelf) &&
              interests.map((item, idx) => (
                <span
                  key={idx}
                  className="bg-soft text-text text-xs px-3 py-1 rounded-full font-sans"
                >
                  #{item}
                </span>
              ))}
            {(showSkills || isSelf) &&
              skills.map((item, idx) => (
                <span
                  key={idx}
                  className="border border-border text-muted text-xs px-3 py-1 rounded-full font-sans"
                >
                  {item}
                </span>
              ))}
          </div>
        )}

        {/* Social Links as icon buttons */}
        {(showSocials || isSelf) && Object.keys(socials).length > 0 && (
          <div className="flex items-center gap-3 pt-1">
            {socials.github && (
              <a
                href={socials.github}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted hover:text-text hover:border-text transition-colors"
                aria-label="GitHub"
              >
                <Github className="w-4 h-4" />
              </a>
            )}
            {socials.linkedin && (
              <a
                href={socials.linkedin}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted hover:text-text hover:border-text transition-colors"
                aria-label="LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </a>
            )}
            {socials.instagram && (
              <a
                href={socials.instagram}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted hover:text-text hover:border-text transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
            )}
            {socials.twitter && (
              <a
                href={socials.twitter}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted hover:text-text hover:border-text transition-colors"
                aria-label="Twitter / X"
              >
                <Twitter className="w-4 h-4" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Hairline Divider */}
      <div className="hairline-b" />

      {/* ================= CAMPUS RECOGNITION SECTION ================= */}
      <section className="space-y-3">
        <FlagVotingCard
          targetUserId={user.id}
          targetUsername={user.username}
          initialStats={{
            totalVotes: rating.totalVotes,
            greenVotes: rating.greenVotes,
            redVotes: rating.redVotes,
            greenPercentage: rating.greenPercentage,
            redPercentage: rating.redPercentage,
            statusText: rating.statusText,
            isUnrated: rating.isUnrated,
          }}
          initialUserVote={initialUserVote}
          isSelf={isSelf}
        />
      </section>

      {/* Hairline Divider */}
      <div className="hairline-b" />

      {/* ================= SECRET ADMIRERS BLOCK ================= */}
      <section className="space-y-2">
        <span className="eyebrow block">SECRET ADMIRATION</span>
        <SecretLoverButton
          targetUserId={user.id}
          initialCount={secretLoverCount}
          initialHasSent={initialHasSentSecretLover}
          isSelf={isSelf}
          displayVariant="full"
        />
        <div className="flex items-center gap-1.5 text-xs text-muted pt-2">
          <Lock className="w-3.5 h-3.5 stroke-[2]" />
          <span>Sender identities are never shown to anyone.</span>
        </div>
      </section>

      {/* Hairline Divider */}
      <div className="hairline-b" />

      {/* ================= RECENT ACTIVITY (Hairline list) ================= */}
      <section className="space-y-4">
        <span className="eyebrow block">RECENT PUBLIC ACTIVITY</span>
        {user.comments.length === 0 ? (
          <p className="text-xs text-muted py-4">No recent public contributions.</p>
        ) : (
          <div className="divide-y divide-border/60">
            {user.comments.map((c) => (
              <div key={c.id} className="py-3.5 space-y-1">
                <p className="text-sm text-text leading-relaxed font-sans">{c.content}</p>
                <p className="text-[11px] text-muted">
                  Commented on campus discussion · {formatRelativeTime(c.createdAt)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
