"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import Avatar from "@/components/ui/Avatar";
import { ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";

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
  const [selectedDept, setSelectedDept] = useState("");

  const fetchLeaderboard = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("timeframe", timeframe === "dept" ? "overall" : timeframe);
      if (timeframe === "dept" && selectedDept) {
        params.set("department", selectedDept);
      }

      const res = await fetch(`/api/leaderboard?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setLeaderboard(data.leaderboard || []);
      }
    } catch (e) {
      console.error("Leaderboard fetch error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [timeframe, selectedDept]);

  return (
    <div className="max-w-4xl mx-auto px-6 md:px-14 py-8 md:py-12 flex flex-col gap-8">
      {/* Header */}
      <div>
        <span className="eyebrow text-primary block mb-2">CAMPUS RECOGNITION</span>
        <h1 className="font-sora font-light text-3xl md:text-5xl tracking-[-0.03em] text-text">
          Campus Leaderboard
        </h1>
        <p className="text-sm text-muted mt-2 max-w-xl">
          Celebrating positive student reputations across Asansol Engineering College based exclusively on Green Flags.
        </p>
      </div>

      {/* Underline Tabs */}
      <div className="flex items-center gap-8 hairline-b">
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
              className={`relative py-3 text-sm font-medium transition-colors ${
                isActive ? "text-text" : "text-muted hover:text-text"
              }`}
            >
              <span>{tab.label}</span>
              {isActive && (
                <motion.div
                  layoutId="leaderboard-tab-underline"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Department filter dropdown if Department tab selected */}
      {timeframe === "dept" && (
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted">Select Branch:</span>
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="px-4 py-2 rounded-full border border-input-border bg-input-bg text-xs text-input-text focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 cursor-pointer"
          >
            {siteConfig.college.departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Leaderboard Table / Rows */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="hairline-b py-5 flex items-center gap-6 animate-pulse">
              <div className="w-10 h-10 rounded-full bg-soft/30" />
              <div className="w-12 h-12 rounded-full bg-soft/30" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-40 bg-soft/30 rounded" />
                <div className="h-3 w-28 bg-soft/30 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="py-20 text-center text-muted">
          <p className="font-display text-base">No students have reached the minimum vote threshold yet.</p>
          <p className="text-xs mt-2">Cast positive flags on classmates to start the rankings.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {/* OLYMPIC PODIUM FOR TOP 3 */}
          {leaderboard.length >= 1 && (
            <div className="grid grid-cols-3 items-end gap-2.5 sm:gap-4 max-w-2xl mx-auto w-full pt-4">
              {leaderboard.slice(0, 3).map((item, idx) => {
                const medals = ["🥇", "🥈", "🥉"];
                const isFirst = idx === 0;

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.08, duration: 0.45 }}
                    className="flex flex-col"
                  >
                    <Link
                      href={`/u/${item.username}`}
                      className={`glass relative flex flex-col items-center rounded-3xl px-2.5 pb-4 text-center transition-all hover:scale-102 hover:shadow-xl group ${
                        isFirst
                          ? "pt-7 pb-5 ring-2 ring-primary/40 dark:ring-[#3DFFA2]/30 bg-surface-elevated/90"
                          : "pt-5 pb-4"
                      }`}
                    >
                      {/* Floating Medal Badge */}
                      <span className="absolute -top-3 text-2xl select-none filter drop-shadow-sm">
                        {medals[idx]}
                      </span>

                      {/* Avatar */}
                      <Avatar
                        name={item.displayName}
                        username={item.username}
                        src={item.avatarUrl}
                        size={isFirst ? "xl" : "lg"}
                        className={`mt-1.5 transition-transform group-hover:scale-105 ${
                          isFirst ? "ring-2 ring-primary/50 dark:ring-[#3DFFA2]/50 shadow-lg" : "ring-1 ring-border"
                        }`}
                      />

                      {/* Name */}
                      <p className="mt-2.5 font-display font-semibold text-[13px] md:text-sm text-text truncate max-w-[140px] group-hover:text-primary transition-colors">
                        {item.displayName}
                      </p>

                      {/* Branch & Year */}
                      <p className="text-[10.5px] text-muted truncate max-w-[120px] mt-0.5">
                        {item.department ? item.department.replace("Engineering", "Engg") : "AEC"}
                      </p>

                      {/* Green Score Pill */}
                      <div className="mt-2.5 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green/12 dark:bg-[#3DFFA2]/12 text-green dark:text-[#3DFFA2] text-[11px] font-semibold tabular-nums border border-green/20 dark:border-[#3DFFA2]/20">
                        <span>{item.greenCount} 💚</span>
                        <span className="text-[9.5px] text-muted">({item.greenPercentage}%)</span>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* RANKED ROWS (Rank 4 to 50) */}
          <div className="flex flex-col mt-2">
            {leaderboard.slice(3).map((item, idx) => {
              const rank = idx + 4;

              return (
                <Link
                  key={item.id}
                  href={`/u/${item.username}`}
                  className="hairline-b py-4 flex items-center justify-between group hover:bg-soft/20 px-2 rounded-xl transition-colors"
                >
                  {/* Left: Rank + Avatar + Name */}
                  <div className="flex items-center gap-5 min-w-0">
                    <span className="font-display font-medium text-2xl leading-none tabular-nums w-10 text-center shrink-0 text-muted/60">
                      {rank}
                    </span>

                    <Avatar
                      name={item.displayName}
                      username={item.username}
                      src={item.avatarUrl}
                      size="md"
                    />

                    <div className="min-w-0">
                      <h3 className="font-display font-semibold text-sm md:text-base text-text truncate group-hover:text-primary transition-colors flex items-center gap-2">
                        <span>{item.displayName}</span>
                      </h3>
                      <p className="text-xs text-muted truncate mt-0.5">
                        @{item.username} · {item.department ? item.department.replace("Engineering", "Engg") : "AEC"}
                      </p>
                    </div>
                  </div>

                  {/* Right: Green Flag count & Green % */}
                  <div className="flex items-center gap-5 shrink-0 pl-4">
                    <div className="text-right">
                      <div className="font-display font-medium text-green dark:text-[#3DFFA2] text-sm md:text-base tabular-nums">
                        {item.greenCount}{" "}
                        <span className="text-xs text-muted font-sans font-normal">flags</span>
                      </div>
                      <div className="text-[11px] text-muted font-display tabular-nums">
                        {item.greenPercentage}% Green
                      </div>
                    </div>

                    <ArrowUpRight className="w-4 h-4 text-muted group-hover:text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
