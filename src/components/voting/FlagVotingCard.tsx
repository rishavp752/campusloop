"use client";

import React, { useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Flag, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { calculateRating } from "@/lib/utils";

interface FlagVotingCardProps {
  targetUserId: string;
  targetUsername: string;
  initialStats: {
    totalVotes: number;
    greenVotes: number;
    redVotes: number;
    greenPercentage: number;
    redPercentage: number;
    statusText: string;
    isUnrated: boolean;
  };
  initialUserVote: "GREEN" | "RED" | null;
  isSelf: boolean;
}

export default function FlagVotingCard({
  targetUserId,
  targetUsername,
  initialStats,
  initialUserVote,
  isSelf,
}: FlagVotingCardProps) {
  const { user } = useAuth();
  const [stats, setStats] = useState(initialStats);
  const [userVote, setUserVote] = useState<"GREEN" | "RED" | null>(initialUserVote);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const handleVote = async (type: "GREEN" | "RED") => {
    if (!user) {
      setErrorMsg("Please sign in with your Hive account to cast a flag.");
      return;
    }
    if (isSelf) {
      setErrorMsg("You cannot vote on your own profile.");
      return;
    }

    setErrorMsg(null);

    const prevVote = userVote;
    const prevStats = stats;

    // Optimistic next state (0ms visual feedback)
    const nextVote: "GREEN" | "RED" | null = prevVote === type ? null : type;
    let nextGreen = prevStats.greenVotes;
    let nextRed = prevStats.redVotes;

    if (prevVote === "GREEN") nextGreen = Math.max(0, nextGreen - 1);
    if (prevVote === "RED") nextRed = Math.max(0, nextRed - 1);
    if (nextVote === "GREEN") nextGreen += 1;
    if (nextVote === "RED") nextRed += 1;

    const nextStats = calculateRating(nextGreen, nextRed);
    setUserVote(nextVote);
    setStats(nextStats);

    if (nextVote === "GREEN") {
      try {
        confetti({
          particleCount: 40,
          spread: 58,
          origin: { y: 0.7 },
          colors: ["#34D399", "#A78BFA", "#FB7185", "#FFFFFF"],
        });
      } catch {}
    }

    const seq = ++requestSeqRef.current;

    try {
      const res = await fetch("/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId,
          targetUsername,
          type,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (seq !== requestSeqRef.current) return;

      if (!res.ok) {
        setUserVote(prevVote);
        setStats(prevStats);
        setErrorMsg(data.error || "Failed to submit vote.");
      } else {
        setUserVote(data.userVote);
        setStats({
          totalVotes: data.totalVotes,
          greenVotes: data.greenVotes,
          redVotes: data.redVotes,
          greenPercentage: data.greenPercentage,
          redPercentage: data.redPercentage,
          statusText: data.statusText,
          isUnrated: data.isUnrated,
        });
      }
    } catch {
      if (seq !== requestSeqRef.current) return;
      setUserVote(prevVote);
      setStats(prevStats);
      setErrorMsg("Network error. Please try again.");
    }
  };

  return (
    <div className="py-6 flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <span className="eyebrow">CAMPUS RECOGNITION</span>
        {stats.statusText && (
          <span className="text-xs font-medium text-muted">
            {stats.statusText}
          </span>
        )}
      </div>

      {/* Giant Score Number */}
      <div className="flex items-baseline gap-1">
        {stats.isUnrated ? (
          <span className="font-sora font-light text-4xl text-muted tracking-tight">
            Unrated
          </span>
        ) : (
          <>
            <span className="font-sora font-light text-[68px] md:text-[76px] tracking-[-0.05em] leading-none text-text tabular-nums transition-opacity duration-150">
              {stats.greenPercentage}
            </span>
            <span className="font-sora font-normal text-[28px] md:text-[32px] text-green leading-none">
              %
            </span>
          </>
        )}
      </div>

      {/* 4px Rounded Percentage Bar */}
      <div className="w-full h-[4px] rounded-full overflow-hidden flex bg-soft my-1">
        {stats.totalVotes === 0 ? (
          <div className="h-full w-full bg-soft" />
        ) : (
          <>
            <div
              style={{ width: `${stats.greenPercentage}%` }}
              className="h-full bg-green rounded-l-full transition-[width] duration-300 ease-out"
            />
            <div
              style={{ width: `${stats.redPercentage}%` }}
              className="h-full bg-coral rounded-r-full transition-[width] duration-300 ease-out"
            />
          </>
        )}
      </div>

      {/* Labels */}
      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          <strong className="text-text font-medium tabular-nums">{stats.greenVotes}</strong> Green Flags
        </span>
        <span>
          <strong className="text-text font-medium tabular-nums">{stats.totalVotes}</strong> total votes
        </span>
        <span>
          <strong className="text-text font-medium tabular-nums">{stats.redVotes}</strong> Red
        </span>
      </div>

      {/* Action Voting Buttons for other users' profiles */}
      {!isSelf ? (
        <div className="flex flex-col gap-3 pt-2">
          <div className="grid grid-cols-2 gap-3.5">
            {/* Green Flag Button */}
            <button
              type="button"
              onClick={() => handleVote("GREEN")}
              className={`flex items-center justify-center gap-2 py-3 px-5 rounded-full font-sans text-sm font-medium transition-all duration-150 active:scale-95 border select-none ${
                userVote === "GREEN"
                  ? "bg-green border-green text-white shadow-sm"
                  : "border-green/50 text-green hover:bg-green/10 bg-transparent"
              }`}
            >
              <Flag className={`w-4 h-4 ${userVote === "GREEN" ? "fill-current" : ""}`} />
              <span>{userVote === "GREEN" ? "Green Flagged" : "Green Flag"}</span>
            </button>

            {/* Red Flag Button */}
            <button
              type="button"
              onClick={() => handleVote("RED")}
              className={`flex items-center justify-center gap-2 py-3 px-5 rounded-full font-sans text-sm font-medium transition-all duration-150 active:scale-95 border select-none ${
                userVote === "RED"
                  ? "bg-coral border-coral text-white shadow-sm"
                  : "border-coral/50 text-coral hover:bg-coral/10 bg-transparent"
              }`}
            >
              <Flag className={`w-4 h-4 ${userVote === "RED" ? "fill-current" : ""}`} />
              <span>{userVote === "RED" ? "Red Flagged" : "Red Flag"}</span>
            </button>
          </div>

          <p className="text-[11px] text-center text-muted">
            Tap a selected flag to remove your vote. Voter identities are always 100% anonymous.
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-center text-muted pt-2 border-t border-border">
          This is your personal campus score based on anonymous feedback from peers.
        </p>
      )}

      {/* Error Message */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-coral/10 border border-coral/30 flex items-center gap-2 text-coral text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
