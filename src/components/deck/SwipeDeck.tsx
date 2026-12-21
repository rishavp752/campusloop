"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { motion, useMotionValue, useTransform, animate, PanInfo } from "framer-motion";
import { Flag, X, Heart, RefreshCw, Layers } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import confetti from "canvas-confetti";

export interface DeckCardProfile {
  id: string;
  username: string;
  displayName: string;
  bio?: string;
  college?: string;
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
    setCards((prev) => prev.slice(1));

    if (action !== "SKIP") {
      // Optimistic 0ms feedback for session counter + confetti
      if (action === "GREEN") {
        setSessionVotes((prev) => ({ ...prev, green: prev.green + 1 }));
        try {
          confetti({
            particleCount: 40,
            spread: 55,
            startVelocity: 26,
            origin: { y: 0.65 },
            colors: ["#34D399", "#2B44FF", "#F4F3EF"],
            scalar: 0.8,
          });
        } catch {}
      } else {
        setSessionVotes((prev) => ({ ...prev, red: prev.red + 1 }));
      }

      fetch("/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: cardToVote.id,
          type: action,
        }),
      })
        .then(async (res) => {
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            setSessionVotes((prev) => ({
              green: action === "GREEN" ? Math.max(0, prev.green - 1) : prev.green,
              red: action === "RED" ? Math.max(0, prev.red - 1) : prev.red,
            }));
            setCards((prev) => [cardToVote, ...prev]);
            setCrushFeedback(data?.error || "Could not record your vote.");
            setTimeout(() => setCrushFeedback(null), 3000);
          } else if (onVoteSuccess) {
            onVoteSuccess();
          }
        })
        .catch((err) => {
          console.error("Vote action failed:", err);
          setSessionVotes((prev) => ({
            green: action === "GREEN" ? Math.max(0, prev.green - 1) : prev.green,
            red: action === "RED" ? Math.max(0, prev.red - 1) : prev.red,
          }));
          setCards((prev) => [cardToVote, ...prev]);
          setCrushFeedback("Network error. Vote was not saved.");
          setTimeout(() => setCrushFeedback(null), 3000);
        });
    }

    setTimeout(() => {
      setIsAnimating(false);
    }, 80);
  };

  const handleCrush = async () => {
    if (!activeCard || isAnimating) return;
    try {
      const res = await fetch("/api/secret-lover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: activeCard.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setCrushFeedback(data?.error || "Could not record crush right now.");
      } else if (data?.hasSent === false) {
        setCrushFeedback("Secret crush withdrawn.");
      } else if (data?.isMutual) {
        setCrushFeedback(`Mutual match unlocked with ${activeCard.displayName.split(" ")[0]}.`);
      } else {
        setCrushFeedback("Secret crush recorded. Your identity remains sealed.");
      }
      setTimeout(() => setCrushFeedback(null), 3500);
    } catch {
      setCrushFeedback("Could not record crush right now.");
      setTimeout(() => setCrushFeedback(null), 3000);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/deck");
      const data = await res.json().catch(() => ({}));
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
      {/* Deck Header */}
      <div className="w-full flex items-center justify-between mb-4 px-1">
        <div>
          <span className="text-xs font-medium text-primary block">The Campus Deck</span>
          <p className="text-xs text-muted mt-0.5">Drag right for green · left for red</p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
          <span className="text-green">+{sessionVotes.green} green</span>
          <span className="text-muted">/</span>
          <span className="text-coral">+{sessionVotes.red} red</span>
        </div>
      </div>

      {/* Crush Feedback Toast */}
      {crushFeedback && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="mb-3 px-4 py-2 rounded-lg bg-surface-elevated hairline text-xs font-medium text-text shadow-subtle flex items-center gap-2"
        >
          <Heart className="w-3.5 h-3.5 text-coral" />
          <span>{crushFeedback}</span>
        </motion.div>
      )}

      {/* Card Stack Area */}
      {cards.length === 0 ? (
        <div className="w-full rounded-2xl border border-border bg-surface-elevated p-8 md:p-10 text-center flex flex-col items-center justify-center min-h-[440px]">
          <div className="w-12 h-12 rounded-xl bg-soft text-primary flex items-center justify-center mb-4 border border-border">
            <Layers className="w-6 h-6" />
          </div>
          <h2 className="font-display font-semibold text-xl text-text">
            You&apos;re all caught up
          </h2>
          <p className="text-xs text-muted mt-2 max-w-[260px] leading-relaxed">
            You have reviewed all available profiles in your deck. Check back soon as more students join.
          </p>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="mt-6 flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>Shuffle Deck</span>
          </button>
        </div>
      ) : (
        <div className="relative w-full h-[470px] select-none">
          {cards[2] && (
            <div className="absolute inset-x-6 top-5 h-[440px] rounded-2xl border border-border/50 bg-surface-elevated/40 pointer-events-none" />
          )}
          {cards[1] && (
            <div className="absolute inset-x-3 top-2.5 h-[450px] rounded-2xl border border-border bg-surface-elevated/80 pointer-events-none" />
          )}

          <SwipeCard key={activeCard.id} card={activeCard} onAction={handleAction} />
        </div>
      )}

      {/* Controls & Quick Actions */}
      {cards.length > 0 && (
        <div className="w-full flex flex-col items-center mt-5">
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => handleAction("RED")}
              disabled={isAnimating}
              aria-label="Give Red Flag"
              className="group grid h-12 w-12 place-items-center rounded-xl border border-coral/35 bg-coral/10 text-coral transition-all hover:bg-coral/20 active:scale-95 disabled:opacity-50"
            >
              <Flag className="h-5 w-5 stroke-[2]" />
            </button>

            <button
              type="button"
              onClick={() => handleAction("SKIP")}
              disabled={isAnimating}
              aria-label="Skip Student"
              className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-elevated text-muted transition-all hover:text-text active:scale-95 disabled:opacity-50"
            >
              <X className="h-4 w-4 stroke-[2]" />
            </button>

            <button
              type="button"
              onClick={() => handleAction("GREEN")}
              disabled={isAnimating}
              aria-label="Give Green Flag"
              className="group grid h-12 w-12 place-items-center rounded-xl border border-green/35 bg-green/10 text-green transition-all hover:bg-green/20 active:scale-95 disabled:opacity-50"
            >
              <Flag className="h-5 w-5 fill-current stroke-[2]" />
            </button>
          </div>

          <div className="mt-3.5 flex items-center justify-center gap-3 text-xs">
            <Link
              href={`/u/${activeCard.username}`}
              className="text-muted hover:text-text transition-colors underline-offset-4 hover:underline"
            >
              View profile
            </Link>
            <span className="text-border">·</span>
            <button
              type="button"
              onClick={handleCrush}
              className="flex items-center gap-1.5 text-coral hover:opacity-80 font-medium transition-opacity"
            >
              <Heart className="w-3.5 h-3.5 stroke-[2]" />
              <span>Secret crush</span>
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

  const rotate = useTransform(x, [-260, 0, 260], [-10, 0, 10]);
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

  return (
    <motion.div
      style={{ x, y, rotate }}
      drag
      dragElastic={0.2}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      onDragEnd={handleDragEnd}
      className="absolute inset-0 w-full h-[460px] rounded-2xl overflow-hidden cursor-grab active:cursor-grabbing touch-none border border-border bg-surface-elevated shadow-lg"
    >
      {/* Clean Subtle Surface Header */}
      <div className="relative flex flex-col h-full justify-between p-5">
        {/* Top Metadata Strip */}
        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
          <span className="text-muted">
            <span className="text-green font-medium">{card.greenFlags} green</span>
            <span className="mx-1.5 text-border">/</span>
            <span className="text-coral font-medium">{card.redFlags} red</span>
          </span>
          <span className="text-muted truncate max-w-[140px]">
            {card.college || "Campus Student"}
          </span>
        </div>

        {/* Stamps */}
        <motion.div
          style={{ opacity: greenOpacity }}
          className="pointer-events-none absolute left-6 top-16 -rotate-12 rounded-lg border-2 border-green px-3 py-1 font-display text-sm font-bold uppercase tracking-wider text-green z-30 bg-surface-elevated/90"
        >
          Green Flag
        </motion.div>

        <motion.div
          style={{ opacity: redOpacity }}
          className="pointer-events-none absolute right-6 top-16 rotate-12 rounded-lg border-2 border-coral px-3 py-1 font-display text-sm font-bold uppercase tracking-wider text-coral z-30 bg-surface-elevated/90"
        >
          Red Flag
        </motion.div>

        {/* Center Avatar */}
        <div className="flex flex-col items-center justify-center my-auto">
          <Avatar
            name={card.displayName}
            username={card.username}
            src={card.avatarUrl}
            size="hero"
            className="ring-1 ring-border"
          />
        </div>

        {/* Bottom Details */}
        <div className="pt-4 border-t border-border space-y-2">
          <div>
            <h3 className="font-display font-bold text-xl text-text truncate">
              {card.displayName}
            </h3>
            <p className="text-xs text-muted mt-0.5 truncate">
              @{card.username} · {card.department} · {card.academicYear}
            </p>
          </div>

          {card.bio && (
            <p className="text-xs text-muted line-clamp-2 leading-relaxed">
              {card.bio}
            </p>
          )}

          {(card.interests.length > 0 || card.skills.length > 0) && (
            <p className="text-xs text-primary truncate pt-1">
              {[...card.interests.slice(0, 2), ...card.skills.slice(0, 2)].join(" · ")}
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
