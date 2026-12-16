"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Heart, Lock, Sparkles, MessageCircle, ArrowRight, ShieldCheck, Trash2 } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { motion, AnimatePresence } from "framer-motion";

export default function CrushesPage() {
  const [data, setData] = useState<{
    admirersCount: number;
    myCrushes: any[];
    mutualMatches: any[];
    lastMilestone: number;
  }>({
    admirersCount: 0,
    myCrushes: [],
    mutualMatches: [],
    lastMilestone: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchCrushes = async () => {
    try {
      const res = await fetch("/api/crushes");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error("Failed to load crushes:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCrushes();
  }, []);

  const handleRemoveCrush = async (userId: string) => {
    setActionLoading(userId);
    try {
      const res = await fetch("/api/secret-lover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: userId }),
      });
      if (res.ok) {
        fetchCrushes();
      }
    } catch (e) {
      console.error("Remove crush error:", e);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-5 py-8 md:py-12 flex flex-col gap-8">
      {/* Header */}
      <div>
        <span className="eyebrow text-coral block mb-2 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" />
          <span>TOP SECRET · MUTUAL REVEAL</span>
        </span>
        <h1 className="font-display font-semibold text-3xl md:text-5xl tracking-tight text-text flex items-center gap-3">
          <Heart className="w-8 h-8 md:w-10 md:h-10 fill-coral text-coral" />
          <span>Secret Crushes</span>
        </h1>
        <p className="text-sm text-muted mt-2 max-w-xl leading-relaxed">
          Names stay sealed until you crush them back. When both students crush on each other, a mutual match is instantly unlocked!
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-44 rounded-3xl bg-soft/30" />
          <div className="h-28 rounded-2xl bg-soft/20" />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {/* STAT CARD: TOTAL ADMIRERS */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="glass relative overflow-hidden rounded-[30px] p-8 md:p-10 text-center shadow-xl"
          >
            {/* Coral Radial Backdrop */}
            <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_50%_0%,rgba(255,77,99,0.18),transparent_65%)] pointer-events-none" />

            <div className="relative z-10 flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-coral/15 text-coral flex items-center justify-center mb-3">
                <Heart className="w-6 h-6 fill-coral" />
              </div>

              <span className="font-display font-bold text-5xl md:text-6xl text-text leading-none tabular-nums">
                {data.admirersCount}
              </span>

              <p className="mt-2 font-display text-sm md:text-base font-semibold text-text">
                {data.admirersCount === 1 ? "student secretly admires you" : "students secretly admire you"}
              </p>

              <p className="text-xs text-muted max-w-sm mt-1 leading-relaxed">
                Identities remain encrypted and completely confidential until you crush on them too.
              </p>

              {data.admirersCount > 0 && (
                <div className="mt-4 flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-elevated/70 hairline text-[11px] text-muted">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                  <span>100% anonymous & secure</span>
                </div>
              )}
            </div>
          </motion.div>

          {/* MUTUAL MATCHES SECTION */}
          {data.mutualMatches.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-coral" />
                <h2 className="font-display font-semibold text-xl text-text">
                  Mutual Crushes
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-coral/15 text-coral text-xs font-semibold">
                  {data.mutualMatches.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {data.mutualMatches.map((match) => (
                  <motion.div
                    key={match.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass rounded-2xl p-4 flex items-center justify-between border-coral/30 shadow-md"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={match.displayName}
                        username={match.username}
                        src={match.avatarUrl}
                        size="md"
                        className="ring-2 ring-coral/40"
                      />
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-sm text-text truncate">
                          {match.displayName}
                        </p>
                        <p className="text-[11px] text-muted truncate">
                          @{match.username} · {match.department}
                        </p>
                        <span className="text-[10px] text-coral font-medium flex items-center gap-1 mt-0.5">
                          <span>💕 Mutual feeling</span>
                        </span>
                      </div>
                    </div>

                    <Link
                      href="/messages"
                      className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover flex items-center gap-1.5 transition-all shadow-sm shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Say Hi</span>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* YOUR SENT CRUSHES */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-semibold text-xl text-text">
                Your Crushes
              </h2>
              <Link
                href="/explore"
                className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
              >
                <span>Find someone on Explore</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {data.myCrushes.length === 0 ? (
              <div className="glass rounded-2xl p-8 text-center text-muted">
                <Heart className="w-8 h-8 text-muted/30 mx-auto mb-2" />
                <p className="font-display text-sm text-text">No secret crushes yet</p>
                <p className="text-xs text-muted mt-1 max-w-xs mx-auto">
                  Find peers on the Swipe Deck or Explore and send them a secret crush. If they feel the same, you'll both match!
                </p>
                <Link
                  href="/home"
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover transition-all"
                >
                  Go to Swipe Deck
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {data.myCrushes.map((crush) => (
                  <div
                    key={crush.id}
                    className="hairline rounded-2xl p-3.5 bg-surface-elevated/60 flex items-center justify-between hover:bg-surface-elevated transition-colors"
                  >
                    <Link
                      href={`/u/${crush.username}`}
                      className="flex items-center gap-3 min-w-0 group"
                    >
                      <Avatar
                        name={crush.displayName}
                        username={crush.username}
                        src={crush.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-sm text-text truncate group-hover:text-primary transition-colors">
                          {crush.displayName}
                        </p>
                        <p className="text-xs text-muted truncate">
                          @{crush.username} · {crush.department}
                        </p>
                      </div>
                    </Link>

                    <div className="flex items-center gap-3 shrink-0">
                      {crush.isMutual ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-coral/15 text-coral text-xs font-semibold">
                          Mutual Match 💕
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-soft text-muted text-xs font-medium">
                          Sealed 🔒
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveCrush(crush.id)}
                        disabled={actionLoading === crush.id}
                        aria-label="Remove Crush"
                        className="p-1.5 rounded-full text-muted hover:text-coral hover:bg-coral/10 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
