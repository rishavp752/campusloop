"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { motion, useMotionValue, useTransform, animate, PanInfo } from "framer-motion";
import { Flag, X, Heart, Sparkles, RefreshCw } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import confetti from "canvas-confetti";

export interface DeckCardProfile {
  id: string;
  username: string;
  displayName: string;
  bio?: string;
  department: string;
  academicYear: string;
  avatarUrl?: string | null;
  greenFlags: number;
  redFlags: number;
  greenPercentage: number;
  interests: string[];
  skills: string[];
  rank?: number;
}

interface SwipeDeckProps {
  initialCards: DeckCardProfile[];
  onVoteSuccess?: () => void;
}

function getHue(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash % 360);
}

export default function SwipeDeck({ initialCards, onVoteSuccess }: SwipeDeckProps) {
  const [cards, setCards] = useState<DeckCardProfile[]>(initialCards);
  const [sessionVotes, setSessionVotes] = useState({ green: 0, red: 0 });
  const [isAnimating, setIsAnimating] = useState(false);
  const [crushFeedback, setCrushFeedback] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const activeCard = cards[0];

  const handleAction = async (action: "GREEN" | "RED" | "SKIP") => {
    if (!activeCard || isAnimating) return;
    setIsAnimating(true);

    const cardToVote = activeCard;
    // Remove card from top of stack
    setCards((prev) => prev.slice(1));

    if (action !== "SKIP") {
      if (action === "GREEN") {
        setSessionVotes((prev) => ({ ...prev, green: prev.green + 1 }));
        // Trigger celebratory confetti
        try {
          confetti({
            particleCount: 45,
            spread: 60,
            startVelocity: 28,
            origin: { y: 0.65 },
            colors: ["#3DFFA2", "#FFFFFF", "#9DFFCD", "#A78BFA"],
            scalar: 0.85,
          });
        } catch {}
      } else {
        setSessionVotes((prev) => ({ ...prev, red: prev.red + 1 }));
      }

      // Send vote to API
      try {
        await fetch("/api/votes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetUserId: cardToVote.id,
            type: action,
          }),
        });
        if (onVoteSuccess) onVoteSuccess();
      } catch (err) {
        console.error("Vote action failed:", err);
      }
    }

    setTimeout(() => {
      setIsAnimating(false);
    }, 280);
  };

  const handleCrush = async () => {
    if (!activeCard) return;
    try {
      const res = await fetch("/api/secret-lover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: activeCard.id }),
      });
      const data = await res.json();
      if (data.isMutual) {
        setCrushFeedback(`It's mutual with ${activeCard.displayName.split(" ")[0]}! 💕`);
      } else {
        setCrushFeedback("Crush locked in. Identity stays sealed! 🔒");
      }
      setTimeout(() => setCrushFeedback(null), 3500);
    } catch {
      setCrushFeedback("Could not lock crush right now.");
      setTimeout(() => setCrushFeedback(null), 3000);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/deck");
      const data = await res.json();
      if (res.ok && data.cards) {
        setCards(data.cards);
      }
    } catch (err) {
      console.error("Deck refresh error:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="w-full max-w-[420px] mx-auto flex flex-col items-center">
      {/* Deck Header: Session Score + Greeting */}
      <div className="w-full flex items-center justify-between mb-4 px-1">
        <div>
          <span className="eyebrow text-primary text-[11px] block">THE CAMPUS DECK</span>
          <p className="text-xs text-muted mt-0.5">Drag right for green · left for red</p>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-semibold tabular-nums">
          <span className="text-green dark:text-[#3DFFA2] bg-green/10 px-2 py-0.5 rounded-full">
            +{sessionVotes.green} green
          </span>
          <span className="text-coral bg-coral/10 px-2 py-0.5 rounded-full">
            +{sessionVotes.red} red
          </span>
        </div>
      </div>

      {/* Crush Feedback Toast */}
      {crushFeedback && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="mb-3 px-4 py-1.5 rounded-full bg-surface-elevated hairline text-xs font-medium text-text shadow-lg flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-coral" />
          <span>{crushFeedback}</span>
        </motion.div>
      )}

      {/* Card Stack Area */}
      {cards.length === 0 ? (
        <div className="glass w-full rounded-[30px] p-8 md:p-10 text-center flex flex-col items-center justify-center min-h-[460px] shadow-xl">
          <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-4">
            <Sparkles className="w-7 h-7" />
          </div>
          <h2 className="font-display font-semibold text-xl text-text">
            That's everyone for now!
          </h2>
          <p className="text-xs text-muted mt-2 max-w-[260px] leading-relaxed">
            You've flagged through your campus deck. Check back soon as more students join and update their profiles.
          </p>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="mt-6 flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover active:scale-95 transition-all shadow-md disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>Shuffle Deck</span>
          </button>
        </div>
      ) : (
        <div className="relative w-full h-[490px] select-none">
          {/* Third card in stack (depth effect) */}
          {cards[2] && (
            <div className="absolute inset-x-6 top-5 h-[460px] rounded-[30px] border border-border/40 bg-surface-elevated/30 opacity-40 shadow-sm pointer-events-none" />
          )}

          {/* Second card in stack */}
          {cards[1] && (
            <div className="absolute inset-x-3 top-2.5 h-[470px] rounded-[30px] border border-border/60 bg-surface-elevated/60 opacity-70 shadow-md pointer-events-none" />
          )}

          {/* Top Active Card */}
          <SwipeCard
            key={activeCard.id}
            card={activeCard}
            onAction={handleAction}
          />
        </div>
      )}

      {/* Controls & Quick Actions */}
      {cards.length > 0 && (
        <div className="w-full flex flex-col items-center mt-5">
          <div className="flex items-center justify-center gap-4">
            {/* Red Flag Button */}
            <button
              type="button"
              onClick={() => handleAction("RED")}
              disabled={isAnimating}
              aria-label="Give Red Flag"
              className="group grid h-14 w-14 place-items-center rounded-full border border-coral/30 bg-coral/10 text-coral transition-all hover:scale-105 hover:bg-coral/20 active:scale-95 disabled:opacity-50 shadow-sm"
            >
              <Flag className="h-5 w-5 stroke-[2.2] group-hover:rotate-6 transition-transform" />
            </button>

            {/* Skip Button */}
            <button
              type="button"
              onClick={() => handleAction("SKIP")}
              disabled={isAnimating}
              aria-label="Skip Student"
              className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface-elevated/70 text-muted transition-all hover:scale-105 hover:text-text active:scale-95 disabled:opacity-50 shadow-sm"
            >
              <X className="h-4 w-4 stroke-[2.2]" />
            </button>

            {/* Green Flag Button with glowing shadow */}
            <button
              type="button"
              onClick={() => handleAction("GREEN")}
              disabled={isAnimating}
              aria-label="Give Green Flag"
              className="group grid h-14 w-14 place-items-center rounded-full border border-green/30 dark:border-[#3DFFA2]/30 bg-green/12 dark:bg-[#3DFFA2]/12 text-green dark:text-[#3DFFA2] shadow-[0_0_32px_-8px_rgba(61,255,162,0.6)] transition-all hover:scale-105 hover:bg-green/22 active:scale-95 disabled:opacity-50"
            >
              <Flag className="h-5 w-5 fill-current stroke-[2] group-hover:-rotate-6 transition-transform" />
            </button>
          </div>

          {/* Footer Sub-links */}
          <div className="mt-3 flex items-center justify-center gap-3 text-xs">
            <Link
              href={`/u/${activeCard.username}`}
              className="text-muted hover:text-text transition-colors underline-offset-4 hover:underline"
            >
              view profile
            </Link>
            <span className="text-muted/30">·</span>
            <button
              type="button"
              onClick={handleCrush}
              className="flex items-center gap-1.5 text-coral hover:text-coral/80 font-medium transition-colors hover:scale-105"
            >
              <Heart className="w-3.5 h-3.5 fill-coral/20 stroke-[2]" />
              <span>secret crush</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SwipeCard({
  card,
  onAction,
}: {
  card: DeckCardProfile;
  onAction: (action: "GREEN" | "RED" | "SKIP") => void;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  // Rotation based on horizontal drag
  const rotate = useTransform(x, [-260, 0, 260], [-13, 0, 13]);

  // Stamp opacities
  const greenOpacity = useTransform(x, [30, 120], [0, 1]);
  const redOpacity = useTransform(x, [-120, -30], [1, 0]);

  const hasFlown = useRef(false);

  const flyAway = async (direction: "right" | "left" | "down") => {
    if (hasFlown.current) return;
    hasFlown.current = true;

    if (direction === "down") {
      await animate(y, 600, { duration: 0.22, ease: [0.32, 0.72, 0, 1] });
      onAction("SKIP");
    } else {
      await animate(x, direction === "right" ? 620 : -620, {
        duration: 0.24,
        ease: [0.32, 0.72, 0, 1],
      });
      onAction(direction === "right" ? "GREEN" : "RED");
    }
  };

  const handleDragEnd = (_: any, info: PanInfo) => {
    if (info.offset.x > 105) {
      flyAway("right");
    } else if (info.offset.x < -105) {
      flyAway("left");
    } else if (info.offset.y > 140) {
      flyAway("down");
    }
  };

  const hue = getHue(card.displayName || card.username);
  const initialLetter = (card.displayName || card.username || "S")[0].toUpperCase();

  return (
    <motion.div
      style={{ x, y, rotate }}
      drag
      dragElastic={0.22}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      onDragEnd={handleDragEnd}
      className="absolute inset-0 w-full h-[480px] rounded-[30px] overflow-hidden cursor-grab active:cursor-grabbing touch-none shadow-2xl hairline"
    >
      {/* Dynamic Background Mesh Gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(130% 80% at 18% 0%, hsl(${hue} 65% 24% / 0.85), transparent 62%),
                       radial-gradient(120% 80% at 92% 8%, hsl(${(hue + 45) % 360} 70% 28% / 0.5), transparent 58%),
                       linear-gradient(180deg, rgba(25, 20, 38, 0.98) 0%, rgba(13, 10, 20, 0.99) 60%, rgba(10, 8, 16, 1) 100%)`,
        }}
      />

      {/* Watermark Giant Monogram Letter */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="font-display text-[14rem] font-bold leading-none text-white/[0.04] select-none">
          {initialLetter}
        </span>
      </div>

      {/* ROTATING STAMPS */}
      {/* Green Stamp (Visible on right drag) */}
      <motion.div
        style={{ opacity: greenOpacity }}
        className="pointer-events-none absolute left-6 top-14 -rotate-12 rounded-xl border-2 border-green dark:border-[#3DFFA2] px-3.5 py-1 font-display text-lg font-bold uppercase tracking-widest text-green dark:text-[#3DFFA2] shadow-lg z-30"
      >
        GREEN FLAG
      </motion.div>

      {/* Red Stamp (Visible on left drag) */}
      <motion.div
        style={{ opacity: redOpacity }}
        className="pointer-events-none absolute right-6 top-14 rotate-12 rounded-xl border-2 border-coral px-3.5 py-1 font-display text-lg font-bold uppercase tracking-widest text-coral shadow-lg z-30"
      >
        RED FLAG
      </motion.div>

      {/* Inner Card Content */}
      <div className="relative flex flex-col h-full justify-between p-5 z-20">
        {/* Top Header Pill Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40 border border-white/10 backdrop-blur-md text-[11px] font-semibold text-white">
            <span className="text-green dark:text-[#3DFFA2] font-bold">
              {card.greenFlags} 💚
            </span>
            <span className="text-white/30">/</span>
            <span className="text-coral font-bold">{card.redFlags} 🚩</span>
          </div>

          <span className="px-3 py-1 rounded-full bg-black/40 border border-white/10 backdrop-blur-md text-[11px] font-medium text-white/80">
            AEC Student
          </span>
        </div>

        {/* Center Glowing Avatar */}
        <div className="flex flex-col items-center justify-center my-auto">
          <div className="relative">
            <div
              className="absolute -inset-5 rounded-full blur-2xl opacity-60"
              style={{ background: `hsl(${hue} 90% 60% / 0.4)` }}
            />
            <Avatar
              name={card.displayName}
              username={card.username}
              src={card.avatarUrl}
              size="hero"
              className="relative ring-2 ring-white/20 shadow-2xl"
            />
          </div>
        </div>

        {/* Bottom Details Overlay */}
        <div className="relative bg-gradient-to-t from-black/95 via-black/80 to-transparent -mx-5 -mb-5 p-5 pt-8 rounded-b-[30px]">
          <h3 className="font-display font-semibold text-2xl text-white truncate leading-tight">
            {card.displayName}
          </h3>
          <p className="text-xs text-white/70 mt-1 truncate">
            @{card.username} · {card.department} · {card.academicYear}
          </p>

          {card.bio && (
            <p className="text-xs text-white/80 mt-2 line-clamp-2 leading-relaxed">
              {card.bio}
            </p>
          )}

          {/* Tags cloud */}
          {(card.interests.length > 0 || card.skills.length > 0) && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {card.interests.slice(0, 3).map((interest, i) => (
                <span
                  key={i}
                  className="px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-primary/20 text-[#D8B4FE] border border-primary/30"
                >
                  {interest}
                </span>
              ))}
              {card.skills.slice(0, 2).map((skill, i) => (
                <span
                  key={i}
                  className="px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-green/15 text-green dark:text-[#9DFFCD] border border-green/25"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
