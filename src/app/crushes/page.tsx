"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Heart, Lock, Sparkles, MessageCircle, ArrowRight, ShieldCheck, Trash2, AlertCircle } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { useAuth } from "@/context/AuthContext";

export default function CrushesPage() {
  const { user, isLoading: isAuthLoading } = useAuth();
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  const fetchCrushes = async () => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/crushes");
      if (res.status === 401) {
        setRequiresAuth(true);
        return;
      }
      if (res.ok) {
        const json = await res.json().catch(() => null);
        if (json) {
          setRequiresAuth(false);
          setData(json);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || "Could not load secret crushes.");
      }
    } catch (e) {
      console.error("Failed to load crushes:", e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthLoading) {
      if (!user) {
        setRequiresAuth(true);
        setIsLoading(false);
      } else {
        fetchCrushes();
      }
    }
  }, [user, isAuthLoading]);

  const handleRemoveCrush = async (userId: string) => {
    if (actionLoading) return;
    setErrorMsg(null);
    setActionLoading(userId);
    const prevData = data;
    // 0ms optimistic removal
    setData((curr) => ({
      ...curr,
      myCrushes: curr.myCrushes.filter((c) => c.id !== userId),
      mutualMatches: curr.mutualMatches.filter((m) => m.id !== userId),
    }));
    try {
      const res = await fetch("/api/secret-lover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: userId }),
      });
      if (!res.ok) {
        setData(prevData);
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || "Could not remove secret crush.");
      }
    } catch (e) {
      setData(prevData);
      console.error("Remove crush error:", e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-5 py-8 md:py-12 flex flex-col gap-8">
      {/* Header */}
      <div>
        <p className="text-xs font-medium text-coral mb-2 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" />
          <span>Mutual Reveal</span>
        </p>
        <h1 className="font-display font-bold text-3xl md:text-5xl tracking-tight text-text">
          Secret Crushes
        </h1>
        <p className="text-sm text-muted mt-2 max-w-xl leading-relaxed">
          Names stay sealed until you crush them back. When both students select each other, a mutual match is instantly unlocked.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-coral/10 border border-coral/30 text-coral text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isLoading || isAuthLoading ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-44 rounded-2xl bg-soft" />
          <div className="h-28 rounded-xl bg-soft/60" />
        </div>
      ) : requiresAuth ? (
        <div className="rounded-2xl border border-border bg-surface-elevated p-10 text-center space-y-4">
          <h2 className="font-display font-bold text-xl text-text">Sign in to view your crushes</h2>
          <p className="text-sm text-muted max-w-sm mx-auto">
            Your admirers and secret matches are private to your account.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
          >
            Sign In
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {/* STAT CARD: TOTAL ADMIRERS — 0ms instant mount */}
          <div className="rounded-2xl border border-border bg-surface-elevated p-8 md:p-10 text-center">
            <div className="flex flex-col items-center">
              <div className="w-11 h-11 rounded-xl bg-coral/10 text-coral flex items-center justify-center mb-3">
                <Heart className="w-5 h-5" />
              </div>

              <span className="font-mono font-bold text-5xl md:text-6xl text-text leading-none tabular-nums">
                {data.admirersCount}
              </span>

              <p className="mt-3 font-display text-sm md:text-base font-semibold text-text">
                {data.admirersCount === 1 ? "student secretly admires you" : "students secretly admire you"}
              </p>

              <p className="text-xs text-muted max-w-sm mt-1 leading-relaxed">
                Identities remain encrypted and confidential until you select them too.
              </p>

              {data.admirersCount > 0 && (
                <div className="mt-4 flex items-center gap-1.5 text-xs text-muted">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                  <span>100% anonymous &amp; sealed</span>
                </div>
              )}
            </div>
          </div>

          {/* MUTUAL MATCHES SECTION */}
          {data.mutualMatches.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-coral" />
                <h2 className="font-display font-semibold text-xl text-text">
                  Mutual Crushes
                </h2>
                <span className="font-mono text-xs text-coral tabular-nums">
                  ({data.mutualMatches.length})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {data.mutualMatches.map((match) => (
                  <div
                    key={match.id}
                    className="rounded-xl border border-coral/35 bg-surface-elevated p-4 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={match.displayName}
                        username={match.username}
                        src={match.avatarUrl}
                        size="md"
                        className="ring-1 ring-coral/40"
                      />
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-sm text-text truncate">
                          {match.displayName}
                        </p>
                        <p className="text-xs text-muted truncate">
                          @{match.username} · {match.department}
                        </p>
                        <span className="text-xs text-coral font-medium mt-0.5 block">
                          Mutual match
                        </span>
                      </div>
                    </div>

                    <Link
                      href="/messages"
                      className="px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Message</span>
                    </Link>
                  </div>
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
              <div className="hairline rounded-2xl bg-surface-elevated p-8 text-center text-muted">
                <Heart className="w-8 h-8 text-muted/30 mx-auto mb-2" />
                <p className="font-display text-sm text-text">No secret crushes yet</p>
                <p className="text-xs text-muted mt-1 max-w-xs mx-auto">
                  Find peers on the Swipe Deck or Explore and send them a secret crush. If they feel the same, you&apos;ll both match!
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
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-coral/15 text-coral text-xs font-semibold">
                          <Heart className="w-3 h-3 fill-current" />
                          <span>Mutual Match</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-soft text-muted text-xs font-medium">
                          <Lock className="w-3 h-3" />
                          <span>Sealed</span>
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
