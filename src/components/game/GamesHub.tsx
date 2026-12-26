"use client";

import React, { useEffect, useState } from "react";
import { Flame, Gamepad2, Play, Sparkles, Trophy, Users, Zap } from "lucide-react";
import heroArt from "@/assets/images/buggy_blitz_hero_1797608993264.jpg";
import { ZameenRecords, loadZameenRecords } from "@/components/game/ZameenJungPlayer";
import {
  MahaDangalRecords,
  loadMahaDangalRecords,
} from "@/components/game/MahaDangalPlayer";

export type SelectedGameId = "buggy-blitz" | "zameen-jung" | "maha-dangal";

interface BuggyStats {
  wins: number;
  races: number;
}

function loadBuggyStats(): BuggyStats {
  if (typeof window === "undefined") return { wins: 0, races: 0 };
  try {
    const raw = localStorage.getItem("hive_buggy_records_v1");
    if (!raw) return { wins: 0, races: 0 };
    const parsed = JSON.parse(raw);
    return {
      wins: Number.isFinite(Number(parsed?.wins)) ? Number(parsed.wins) : 0,
      races: Number.isFinite(Number(parsed?.races)) ? Number(parsed.races) : 0,
    };
  } catch {
    return { wins: 0, races: 0 };
  }
}

interface GamesHubProps {
  onSelectGame: (gameId: SelectedGameId) => void;
  zameenRecordsOverride?: ZameenRecords | null;
  mahaDangalRecordsOverride?: MahaDangalRecords | null;
}

export default function GamesHub({
  onSelectGame,
  zameenRecordsOverride,
  mahaDangalRecordsOverride,
}: GamesHubProps) {
  const [buggyStats, setBuggyStats] = useState<BuggyStats>({ wins: 0, races: 0 });
  const [zameenStats, setZameenStats] = useState<ZameenRecords>({
    wins: 0,
    matches: 0,
    bestPct: 0,
    totalKills: 0,
  });
  const [dangalStats, setDangalStats] = useState<MahaDangalRecords>({
    wins: 0,
    matches: 0,
    bestCombo: 0,
  });

  useEffect(() => {
    setBuggyStats(loadBuggyStats());
    setZameenStats(zameenRecordsOverride ?? loadZameenRecords());
    setDangalStats(mahaDangalRecordsOverride ?? loadMahaDangalRecords());
  }, [zameenRecordsOverride, mahaDangalRecordsOverride]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 space-y-8">
      {/* Compact Instant-Load Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Gamepad2 className="w-4 h-4" />
            <span>Hive Arcade · 3 Live Games</span>
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-text">
            Pick a Game &amp; Play
          </h1>
          <p className="text-sm text-muted max-w-xl">
            Zero preload overhead — games only load when you tap Play. Challenge friends in private rooms or practice solo against smart bots.
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs font-mono text-muted shrink-0">
          <div className="flex flex-col">
            <span className="uppercase tracking-wider text-[10px]">Total Wins</span>
            <span className="font-display font-bold text-xl text-text tabular-nums">
              {buggyStats.wins + zameenStats.wins + dangalStats.wins}
            </span>
          </div>
          <div className="w-px h-8 bg-border" />
          <div className="flex flex-col">
            <span className="uppercase tracking-wider text-[10px]">Matches</span>
            <span className="font-display font-bold text-xl text-text tabular-nums">
              {buggyStats.races + zameenStats.matches + dangalStats.matches}
            </span>
          </div>
        </div>
      </div>

      {/* 3-Game Interactive Selector Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Card 1: Buggy Blitz 3D */}
        <article className="group rounded-3xl overflow-hidden border border-border bg-surface-elevated flex flex-col transition-all duration-200 hover:border-primary/70 hover:-translate-y-0.5">
          <div className="relative h-52 sm:h-60 bg-slate-950 overflow-hidden">
            <img
              src={heroArt.src}
              alt="Buggy Blitz 3D sunset highway racing"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
            <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-purple-600/90 text-white text-[10px] font-mono font-bold uppercase tracking-wider">
                3D Racing
              </span>
              <span className="px-2.5 py-1 rounded-full bg-black/65 border border-white/20 text-white/90 text-[10px] font-mono font-semibold flex items-center gap-1">
                <Users className="w-3 h-3" />
                Up to 6
              </span>
            </div>
            <div className="absolute bottom-4 left-4 right-4">
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-tight">
                Buggy Blitz 3D
              </h2>
              <p className="text-xs text-white/80 mt-0.5">
                Skyline Sunset Highway &amp; 4 grand circuits · Nitro · Drift · Power-Ups
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-sm text-muted leading-relaxed">
                Full-screen chase-cam arcade racing with landscape phone controls, glowing neon chevrons, Nitro overdrive, and live 6-player room sync.
              </p>
              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-border">
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Wins</p>
                  <p className="font-display font-bold text-lg text-text tabular-nums">
                    {buggyStats.wins}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Races</p>
                  <p className="font-display font-bold text-lg text-text tabular-nums">
                    {buggyStats.races}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Tracks</p>
                  <p className="font-display font-bold text-lg text-primary tabular-nums">5</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectGame("buggy-blitz")}
              className="w-full py-3.5 rounded-xl bg-primary text-on-primary font-display font-bold text-sm hover:bg-primary-hover active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play Buggy Blitz 3D</span>
            </button>
          </div>
        </article>

        {/* Card 2: Zameen Jung (Instant-load SVG neon territory art — zero network bytes!) */}
        <article className="group rounded-3xl overflow-hidden border border-border bg-surface-elevated flex flex-col transition-all duration-200 hover:border-cyan-400/70 hover:-translate-y-0.5">
          <div className="relative h-52 sm:h-60 bg-[#0b0820] overflow-hidden flex items-center justify-center">
            {/* Lightweight neon radial glows (zero GPU blur cost) */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at 12% 10%, rgba(124,58,237,0.5), transparent 55%), radial-gradient(circle at 90% 95%, rgba(6,182,212,0.42), transparent 55%)",
              }}
            />

            {/* Stylized territory grid artwork */}
            <svg
              viewBox="0 0 400 220"
              className="absolute inset-0 w-full h-full opacity-90 transition-transform duration-500 group-hover:scale-105"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <defs>
                <pattern id="zj-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <rect width="24" height="24" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="400" height="220" fill="url(#zj-grid)" />
              {/* Cyan captured patch */}
              <rect x="24" y="24" width="120" height="96" rx="12" fill="#22d3ee" fillOpacity="0.82" />
              <rect x="72" y="120" width="48" height="24" rx="4" fill="#22d3ee" fillOpacity="0.45" />
              {/* Pink captured patch */}
              <rect x="256" y="48" width="120" height="120" rx="14" fill="#f472b6" fillOpacity="0.78" />
              <rect x="208" y="96" width="48" height="24" rx="4" fill="#f472b6" fillOpacity="0.45" />
              {/* Gold captured patch */}
              <rect x="144" y="144" width="96" height="56" rx="10" fill="#facc15" fillOpacity="0.72" />
              {/* Character blocks */}
              <rect x="108" y="128" width="24" height="24" rx="6" fill="#22d3ee" stroke="#fff" strokeWidth="2.5" />
              <rect x="196" y="92" width="24" height="24" rx="6" fill="#f472b6" stroke="#fff" strokeWidth="2.5" />
            </svg>

            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0820]/90 via-[#0b0820]/25 to-transparent" />
            <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-violet-600 to-pink-600 text-white text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                New Game
              </span>
              <span className="px-2.5 py-1 rounded-full bg-black/65 border border-white/20 text-white/90 text-[10px] font-mono font-semibold flex items-center gap-1">
                <Zap className="w-3 h-3 text-yellow-300" />
                Ultra Fast
              </span>
            </div>
            <div className="absolute bottom-4 left-4 right-4">
              <h2 className="font-display font-black italic text-3xl sm:text-4xl tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-purple-300 to-pink-300 drop-shadow">
                ZAMEEN JUNG
              </h2>
              <p className="text-xs text-white/80 mt-0.5">
                Zameen ghero · Line kaato · Raja bano · Swipe / WASD
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-sm text-muted leading-relaxed">
                Fast territory-capture battles with friends (4-letter room code) or bots. Grab Speed, Shield &amp; Bomb power-ups, trigger Frenzy mode, and drop live emotes.
              </p>
              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-border">
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Wins</p>
                  <p className="font-display font-bold text-lg text-text tabular-nums">
                    {zameenStats.wins}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Best %</p>
                  <p className="font-display font-bold text-lg text-cyan-500 tabular-nums">
                    {zameenStats.bestPct.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Kills</p>
                  <p className="font-display font-bold text-lg text-pink-500 tabular-nums flex items-center gap-1">
                    {zameenStats.totalKills}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectGame("zameen-jung")}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white font-display font-bold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-md"
            >
              <Trophy className="w-4 h-4" />
              <span>Play Zameen Jung</span>
            </button>
          </div>
        </article>

        {/* Card 3: Maha Dangal (Instant-load SVG stick-fighter arena art — zero network bytes!) */}
        <article className="group rounded-3xl overflow-hidden border border-border bg-surface-elevated flex flex-col transition-all duration-200 hover:border-amber-400/70 hover:-translate-y-0.5 md:col-span-2 lg:col-span-1">
          <div className="relative h-52 sm:h-60 bg-[#14071f] overflow-hidden flex items-center justify-center">
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at 10% 10%, rgba(220,38,38,0.48), transparent 55%), radial-gradient(circle at 90% 95%, rgba(245,158,11,0.42), transparent 55%)",
              }}
            />

            <svg
              viewBox="0 0 400 220"
              className="absolute inset-0 w-full h-full opacity-95 transition-transform duration-500 group-hover:scale-105"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              {/* Glowing sunset moon */}
              <circle cx="290" cy="72" r="36" fill="#fde68a" fillOpacity="0.88" />
              {/* Distant arena ridges */}
              <path d="M0 165 L65 110 L140 148 L220 98 L305 142 L400 105 L400 220 L0 220 Z" fill="#2b0c3b" />
              {/* Ground plane */}
              <rect x="0" y="164" width="400" height="56" fill="#1b0724" />
              <line x1="0" y1="164" x2="400" y2="164" stroke="#fb923c" strokeWidth="3" />
              {/* Impact flash between fighters */}
              <circle cx="200" cy="108" r="24" fill="#fde047" fillOpacity="0.28" />
              <path d="M192 92 L208 106 L195 108 L210 124 L190 112 L201 106 Z" fill="#fef08a" />
              {/* Left fighter (Agni - orange neon silhouette) */}
              <g stroke="#fb923c" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none">
                <circle cx="144" cy="82" r="10" fill="#2a1a4a" />
                <line x1="142" y1="92" x2="132" y2="128" />
                <line x1="132" y1="128" x2="114" y2="160" />
                <line x1="132" y1="128" x2="152" y2="160" />
                <line x1="140" y1="98" x2="188" y2="104" />
                <line x1="140" y1="98" x2="118" y2="112" />
              </g>
              {/* Right fighter (Bijli - violet neon silhouette) */}
              <g stroke="#c084fc" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none">
                <circle cx="256" cy="84" r="10" fill="#2a1a4a" />
                <line x1="258" y1="94" x2="268" y2="128" />
                <line x1="268" y1="128" x2="246" y2="160" />
                <line x1="268" y1="128" x2="286" y2="160" />
                <line x1="260" y1="100" x2="212" y2="106" />
                <line x1="260" y1="100" x2="282" y2="114" />
              </g>
            </svg>

            <div className="absolute inset-0 bg-gradient-to-t from-[#14071f]/95 via-[#14071f]/25 to-transparent" />
            <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                <Flame className="w-3 h-3" />
                2P Fighter
              </span>
              <span className="px-2.5 py-1 rounded-full bg-black/65 border border-white/20 text-white/90 text-[10px] font-mono font-semibold">
                Touch + PC
              </span>
            </div>
            <div className="absolute bottom-4 left-4 right-4">
              <h2 className="font-display font-black italic text-3xl tracking-tight text-amber-300 drop-shadow">
                MAHA DANGAL
              </h2>
              <p className="text-xs text-white/80 mt-0.5">
                4 Yodha · Combos · Parry · Rage · Ultimate
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-sm text-muted leading-relaxed">
                Fast stick-fighter duels with live 4-letter friend rooms powered by Hive&apos;s relay server — works smoothly on phones &amp; laptops with zero lag.
              </p>
              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-border">
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Wins</p>
                  <p className="font-display font-bold text-lg text-text tabular-nums">
                    {dangalStats.wins}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Matches</p>
                  <p className="font-display font-bold text-lg text-amber-500 tabular-nums">
                    {dangalStats.matches}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono text-muted uppercase">Best Combo</p>
                  <p className="font-display font-bold text-lg text-red-500 tabular-nums">
                    {dangalStats.bestCombo}x
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectGame("maha-dangal")}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-display font-bold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-md"
            >
              <Flame className="w-4 h-4" />
              <span>Play Maha Dangal</span>
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
