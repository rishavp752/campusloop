"use client";

import React from "react";
import { motion } from "framer-motion";
import { Flag } from "lucide-react";

interface ScoreDisplayProps {
  greenPercentage: number;
  greenVotes: number;
  redVotes: number;
  totalVotes: number;
  isUnrated?: boolean;
  className?: string;
  size?: "sidebar" | "hero";
  userVote?: "GREEN" | "RED" | null;
  onVote?: (type: "GREEN" | "RED") => void;
  isSubmitting?: boolean;
  canVote?: boolean;
}

export default function ScoreDisplay({
  greenPercentage,
  greenVotes,
  redVotes,
  totalVotes,
  isUnrated = false,
  className = "",
  size = "sidebar",
  userVote = null,
  onVote,
  isSubmitting = false,
  canVote = false,
}: ScoreDisplayProps) {
  const isHero = size === "hero";

  return (
    <div className={`flex flex-col ${className}`}>
      <span className="eyebrow mb-2">CAMPUS SCORE</span>

      {/* Giant Score Number */}
      <div className="flex items-baseline gap-1 my-1">
        {isUnrated ? (
          <span className="font-sora font-light text-3xl md:text-4xl text-muted tracking-tight">
            Unrated
          </span>
        ) : (
          <>
            <motion.span
              key={greenPercentage}
              initial={{ opacity: 0.8, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              className={`font-sora font-light tracking-[-0.05em] leading-none text-text tabular-nums ${
                isHero ? "text-[64px] md:text-[84px]" : "text-[56px] md:text-[76px]"
              }`}
            >
              {greenPercentage}
            </motion.span>
            <span
              className={`font-sora font-normal text-green leading-none ${
                isHero ? "text-[28px] md:text-[36px]" : "text-[24px] md:text-[32px]"
              }`}
            >
              %
            </span>
          </>
        )}
      </div>

      {/* 4px Rounded Percentage Bar */}
      <div className="w-full h-1 md:h-[4px] rounded-full overflow-hidden flex bg-soft my-3">
        {totalVotes === 0 ? (
          <div className="h-full w-full bg-soft" />
        ) : (
          <>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${greenPercentage}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="h-full bg-green rounded-l-full"
            />
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${100 - greenPercentage}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="h-full bg-coral rounded-r-full"
            />
          </>
        )}
      </div>

      {/* Text label underneath */}
      <div className="flex items-center justify-between text-xs text-muted font-normal tracking-tight">
        <span>
          <strong className="text-text font-medium tabular-nums">{greenVotes}</strong> Green Flags
        </span>
        <span>
          <strong className="text-text font-medium tabular-nums">{redVotes}</strong> Red
        </span>
      </div>

      {/* Optional Vote Buttons (For other users' profiles) */}
      {canVote && onVote && (
        <div className="grid grid-cols-2 gap-3 mt-5">
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onVote("GREEN")}
            disabled={isSubmitting}
            className={`flex items-center justify-center gap-2 py-3 px-4 rounded-full font-sans text-sm font-medium transition-all border ${
              userVote === "GREEN"
                ? "bg-green border-green text-white shadow-sm"
                : "border-green/50 text-green hover:bg-green/10 bg-transparent"
            }`}
          >
            <Flag className={`w-4 h-4 ${userVote === "GREEN" ? "fill-current" : ""}`} />
            <span>Green Flag</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onVote("RED")}
            disabled={isSubmitting}
            className={`flex items-center justify-center gap-2 py-3 px-4 rounded-full font-sans text-sm font-medium transition-all border ${
              userVote === "RED"
                ? "bg-coral border-coral text-white shadow-sm"
                : "border-coral/50 text-coral hover:bg-coral/10 bg-transparent"
            }`}
          >
            <Flag className={`w-4 h-4 ${userVote === "RED" ? "fill-current" : ""}`} />
            <span>Red Flag</span>
          </motion.button>
        </div>
      )}
    </div>
  );
}
