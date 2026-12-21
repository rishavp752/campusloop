"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import Avatar from "@/components/ui/Avatar";
import { ArrowUpRight, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import { getCached, setCached } from "@/lib/fast-cache";

const TIMEFRAMES = [
  { id: "overall", label: "Overall" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "dept", label: "Department" },
];

export default function LeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [timeframe, setTimeframe] = useState("overall");
  const [selectedCollege, setSelectedCollege] = useState("");
  const [selectedDept, setSelectedDept] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    params.set("timeframe", timeframe === "dept" ? "overall" : timeframe);
    if (selectedCollege) {
      params.set("college", selectedCollege);
    }
    if (timeframe === "dept" && selectedDept) {
      params.set("department", selectedDept);
    }
    const cacheKey = `leaderboard:${params.toString()}`;
    const cached = getCached<any[]>(cacheKey, true);

    if (cached) {
      setLeaderboard(cached.data);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    if (cached?.isFresh) {
      return () => controller.abort();
    }

    const run = async () => {
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/leaderboard?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          const list = data.leaderboard || [];
          setLeaderboard(list);
          setCached(cacheKey, list, 30_000);
        } else if (!cached) {
          setErrorMsg(data.error || "Could not load leaderboard.");
        }
      } catch (e: any) {
        if (e?.name !== "AbortError" && !cached) {
          console.error("Leaderboard fetch error:", e);
          setErrorMsg("Network error loading leaderboard.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    run();
    return () => controller.abort();
  }, [timeframe, selectedCollege, selectedDept]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 md:px-10 py-8 md:py-12 flex flex-col gap-6 md:gap-8">
      {/* Header — 0ms instant mount */}
      <div>
        <p className="text-xs font-medium text-primary mb-2">
          Campus Recognition
        </p>
        <h1 className="font-display font-bold text-3xl md:text-5xl tracking-tight text-text">
          Campus Leaderboard
        </h1>
        <p className="text-sm text-muted mt-2 max-w-xl leading-relaxed">
          Positive peer recognition across colleges and universities ranked by verified Green Flags.
        </p>
      </div>

      {/* Underline Tabs */}
      <div className="flex items-center gap-6 sm:gap-8 hairline-b overflow-x-auto no-scrollbar">
        {TIMEFRAMES.map((tab) => {
          const isActive = timeframe === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setTimeframe(tab.id);
                if (tab.id === "dept" && !selectedDept) {
                  setSelectedDept(siteConfig.college.departments[0]);
                }
              }}
              className={`relative py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                isActive ? "text-text" : "text-muted hover:text-text"
              }`}
            >
              <span>{tab.label}</span>
              {isActive && (
                <motion.div
                  layoutId="leaderboard-tab-underline"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Filters row */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={selectedCollege}
          onChange={(e) => setSelectedCollege(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-input-border bg-input-bg text-xs text-input-text focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/20 cursor-pointer"
        >
          <option value="">All Colleges</option>
          {siteConfig.college.featuredColleges.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>

        {timeframe === "dept" && (
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="px-3.5 py-2 rounded-lg border border-input-border bg-input-bg text-xs text-input-text focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/20 cursor-pointer"
          >
            {siteConfig.college.departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-coral/10 border border-coral/30 text-coral text-xs">
          {errorMsg}
        </div>
      )}

      {/* Leaderboard List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="hairline-b py-5 flex items-center gap-6 animate-pulse">
              <div className="w-10 h-10 rounded-lg bg-soft" />
              <div className="w-12 h-12 rounded-full bg-soft" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-40 bg-soft rounded" />
                <div className="h-3 w-28 bg-soft rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="py-20 text-center text-muted border border-border rounded-xl bg-surface-elevated">
          <p className="font-display font-medium text-base text-text">
            No students have reached the minimum vote threshold yet.
          </p>
          <p className="text-xs mt-1.5">
            Cast positive flags on classmates to populate the rankings.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {/* ARCHITECTURAL TOP 3 PODIUM (Gold / Silver / Bronze) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {leaderboard.slice(0, 3).map((item, idx) => {
              const podium =
                idx === 0
                  ? {
                      border: "border-amber-400/60 hover:border-amber-400",
                      accent: "text-amber-600 dark:text-amber-400",
                      bar: "bg-amber-400",
                      ring: "ring-2 ring-amber-400/50",
                      label: "01 · Top Ranked",
                    }
                  : idx === 1
                  ? {
                      border: "border-slate-300 dark:border-slate-600 hover:border-primary/40",
                      accent: "text-slate-600 dark:text-slate-300",
                      bar: "bg-slate-400",
                      ring: "ring-2 ring-slate-300/60 dark:ring-slate-600/60",
                      label: "02 · Runner-Up",
                    }
                  : {
                      border: "border-orange-300/70 dark:border-orange-500/40 hover:border-orange-400",
                      accent: "text-orange-600 dark:text-orange-400",
                      bar: "bg-orange-400",
                      ring: "ring-2 ring-orange-300/60 dark:ring-orange-500/40",
                      label: "03 · Podium",
                    };

              return (
                <Link
                  key={item.id}
                  href={`/u/${item.username}`}
                  className={`relative overflow-hidden flex flex-col rounded-2xl p-5 border bg-surface-elevated transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] group ${podium.border}`}
                >
                  <div className={`absolute top-0 inset-x-0 h-[3px] ${podium.bar}`} />
                  <div className="flex items-center justify-between mb-4">
                    <span className={`font-mono text-xs font-semibold tabular-nums inline-flex items-center gap-1.5 ${podium.accent}`}>
                      {idx === 0 && <Trophy className="w-3.5 h-3.5" />}
                      <span>{podium.label}</span>
                    </span>
                    <span className="font-mono text-xs text-green font-semibold tabular-nums">
                      {item.greenPercentage}%
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <Avatar
                      name={item.displayName}
                      username={item.username}
                      src={item.avatarUrl}
                      size="lg"
                      className={podium.ring}
                    />
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-base text-text truncate group-hover:text-primary transition-colors">
                        {item.displayName}
                      </p>
                      <p className="text-xs text-muted truncate">
                        @{item.username} · {item.college || (item.department ? item.department.replace("Engineering", "Engg") : "Student")}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted font-mono tabular-nums">
                    <span>{item.greenCount} green flags</span>
                    <ArrowUpRight className="w-3.5 h-3.5 group-hover:text-primary transition-colors" />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* RANKED ROWS (Rank 4+) */}
          {leaderboard.length > 3 && (
            <div className="flex flex-col border-t border-border">
              {leaderboard.slice(3).map((item, idx) => {
                const rank = idx + 4;

                return (
                  <Link
                    key={item.id}
                    href={`/u/${item.username}`}
                    className="hairline-b py-4 px-3 flex items-center justify-between group hover:bg-soft/50 transition-colors"
                  >
                    <div className="flex items-center gap-5 min-w-0">
                      <span className="font-mono font-medium text-sm leading-none tabular-nums w-8 shrink-0 text-muted">
                        {String(rank).padStart(2, "0")}
                      </span>

                      <Avatar
                        name={item.displayName}
                        username={item.username}
                        src={item.avatarUrl}
                        size="md"
                      />

                      <div className="min-w-0">
                        <h3 className="font-display font-semibold text-sm md:text-base text-text truncate group-hover:text-primary transition-colors">
                          {item.displayName}
                        </h3>
                        <p className="text-xs text-muted truncate mt-0.5">
                          @{item.username} · {item.college || "Campus"} · {item.department ? item.department.replace("Engineering", "Engg") : "Student"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 shrink-0 pl-4">
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-medium text-green text-sm">
                          {item.greenCount} flags
                        </div>
                        <div className="text-[11px] text-muted">
                          {item.greenPercentage}% positive
                        </div>
                      </div>

                      <ArrowUpRight className="w-4 h-4 text-muted group-hover:text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
