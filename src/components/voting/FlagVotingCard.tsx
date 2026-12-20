"use client";

import React, { useState } from "react";
import confetti from "canvas-confetti";
import { Flag, Sparkles, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import { motion } from "framer-motion";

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleVote = async (type: "GREEN" | "RED") => {
    if (!user) {
      setErrorMsg("Please sign in with your CampusLoop account to cast a flag.");
      return;
    }
    if (isSelf) {
      setErrorMsg("You cannot vote on your own profile.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    // Confetti on Green Flag
    if (type === "GREEN" && userVote !== "GREEN") {
      try {
        confetti({
          particleCount: 45,
          spread: 60,
          origin: { y: 0.7 },
          colors: ["#34D399", "#A78BFA", "#FB7185", "#FFFFFF"],
        });
      } catch {}
    }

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
      if (!res.ok) {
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
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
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
            <motion.span
              key={stats.greenPercentage}
              initial={{ opacity: 0.8, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              className="font-sora font-light text-[68px] md:text-[76px] tracking-[-0.05em] leading-none text-text tabular-nums"
            >
              {stats.greenPercentage}
            </motion.span>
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
            <motion.div
              animate={{ width: `${stats.greenPercentage}%` }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="h-full bg-green rounded-l-full"
            />
            <motion.div
              animate={{ width: `${stats.redPercentage}%` }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="h-full bg-coral rounded-r-full"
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
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => handleVote("GREEN")}
              disabled={isSubmitting}
              className={`flex items-center justify-center gap-2 py-3 px-5 rounded-full font-sans text-sm font-medium transition-all border ${
                userVote === "GREEN"
                  ? "bg-green border-green text-white shadow-sm"
                  : "border-green/50 text-green hover:bg-green/10 bg-transparent"
              }`}
            >
              <Flag className={`w-4 h-4 ${userVote === "GREEN" ? "fill-current" : ""}`} />
              <span>{userVote === "GREEN" ? "Green Flagged" : "Green Flag"}</span>
            </motion.button>

            {/* Red Flag Button */}
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => handleVote("RED")}
              disabled={isSubmitting}
              className={`flex items-center justify-center gap-2 py-3 px-5 rounded-full font-sans text-sm font-medium transition-all border ${
                userVote === "RED"
                  ? "bg-coral border-coral text-white shadow-sm"
                  : "border-coral/50 text-coral hover:bg-coral/10 bg-transparent"
              }`}
            >
              <Flag className={`w-4 h-4 ${userVote === "RED" ? "fill-current" : ""}`} />
              <span>{userVote === "RED" ? "Red Flagged" : "Red Flag"}</span>
            </motion.button>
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
