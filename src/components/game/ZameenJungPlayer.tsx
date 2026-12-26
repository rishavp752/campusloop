"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Maximize2, Minimize2, Trophy } from "lucide-react";

export interface ZameenRecords {
  wins: number;
  matches: number;
  bestPct: number;
  totalKills: number;
}

export const ZAMEEN_RECORDS_KEY = "hive_zameen_records_v1";

export function loadZameenRecords(): ZameenRecords {
  if (typeof window === "undefined") {
    return { wins: 0, matches: 0, bestPct: 0, totalKills: 0 };
  }
  try {
    const raw = localStorage.getItem(ZAMEEN_RECORDS_KEY);
    if (!raw) return { wins: 0, matches: 0, bestPct: 0, totalKills: 0 };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { wins: 0, matches: 0, bestPct: 0, totalKills: 0 };
    }
    return {
      wins: Number.isFinite(Number(parsed.wins)) ? Number(parsed.wins) : 0,
      matches: Number.isFinite(Number(parsed.matches)) ? Number(parsed.matches) : 0,
      bestPct: Number.isFinite(Number(parsed.bestPct)) ? Number(parsed.bestPct) : 0,
      totalKills: Number.isFinite(Number(parsed.totalKills)) ? Number(parsed.totalKills) : 0,
    };
  } catch {
    return { wins: 0, matches: 0, bestPct: 0, totalKills: 0 };
  }
}

interface ZameenJungPlayerProps {
  defaultPlayerName: string;
  initialRoomCode?: string | null;
  onBack: () => void;
  onRecordsUpdated?: (records: ZameenRecords) => void;
}

export default function ZameenJungPlayer({
  defaultPlayerName,
  initialRoomCode,
  onBack,
  onRecordsUpdated,
}: ZameenJungPlayerProps) {
  const [viewportBox, setViewportBox] = useState<{
    w: number;
    h: number;
    top: number;
    left: number;
  } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastToast, setLastToast] = useState<string | null>(null);

  const safeName = (defaultPlayerName || "Player")
    .replace(/[<>&"']/g, "")
    .trim()
    .slice(0, 12);
  const cleanRoom = (initialRoomCode || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);

  const params = new URLSearchParams();
  if (safeName) params.set("name", safeName);
  if (cleanRoom.length === 4) params.set("room", cleanRoom);
  const iframeSrc = `/assets/aistudio/zameen-jung_a0d1f998.html?${params.toString()}`;

  // Track exact visible viewport so phone bars never clip the game
  useEffect(() => {
    window.scrollTo(0, 0);
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.body.style.touchAction = "none";

    const updateBox = () => {
      const vv = window.visualViewport;
      setViewportBox({
        w: Math.round(vv ? vv.width : window.innerWidth),
        h: Math.round(vv ? vv.height : window.innerHeight),
        top: Math.round(vv ? vv.offsetTop : 0),
        left: Math.round(vv ? vv.offsetLeft : 0),
      });
    };
    const updateSettled = () => {
      updateBox();
      window.setTimeout(updateBox, 120);
      window.setTimeout(updateBox, 360);
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      updateSettled();
    };

    updateBox();
    window.addEventListener("resize", updateBox);
    window.addEventListener("orientationchange", updateSettled);
    window.visualViewport?.addEventListener("resize", updateBox);
    window.visualViewport?.addEventListener("scroll", updateBox);
    document.addEventListener("fullscreenchange", onFsChange);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.touchAction = prevTouchAction;
      window.removeEventListener("resize", updateBox);
      window.removeEventListener("orientationchange", updateSettled);
      window.visualViewport?.removeEventListener("resize", updateBox);
      window.visualViewport?.removeEventListener("scroll", updateBox);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, []);

  // Listen for validated same-origin match results from Zameen Jung
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== "object" || data.type !== "zameenjung:result") return;

      const won = Boolean(data.won);
      const ranking = Array.isArray(data.ranking) ? data.ranking : [];
      const meEntry =
        ranking.find(
          (r: { name?: string }) =>
            typeof r?.name === "string" &&
            r.name.trim().toLowerCase() === safeName.toLowerCase()
        ) || (won ? ranking[0] : null);

      const pct = Number.isFinite(Number(meEntry?.percent)) ? Number(meEntry.percent) : 0;
      const kills = Number.isFinite(Number(meEntry?.kills)) ? Number(meEntry.kills) : 0;

      const prev = loadZameenRecords();
      const next: ZameenRecords = {
        wins: prev.wins + (won ? 1 : 0),
        matches: prev.matches + 1,
        bestPct: Math.max(prev.bestPct, pct),
        totalKills: prev.totalKills + Math.max(0, kills),
      };
      try {
        localStorage.setItem(ZAMEEN_RECORDS_KEY, JSON.stringify(next));
      } catch {}
      onRecordsUpdated?.(next);

      setLastToast(won ? "Victory saved to Hive!" : "Match stats saved!");
      window.setTimeout(() => setLastToast(null), 2600);
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [safeName, onRecordsUpdated]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const el = document.documentElement as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void>;
        };
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      } else {
        const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> };
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      }
    } catch {}
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      style={
        viewportBox
          ? {
              position: "fixed",
              top: `${viewportBox.top}px`,
              left: `${viewportBox.left}px`,
              width: `${viewportBox.w}px`,
              height: `${viewportBox.h}px`,
            }
          : undefined
      }
      className="fixed inset-0 z-[9999] w-screen h-[100dvh] bg-[#0b0820] overflow-hidden select-none"
    >
      <iframe
        src={iframeSrc}
        title="Zameen Jung"
        className="w-full h-full border-0 block bg-[#0b0820]"
        allow="autoplay; fullscreen; clipboard-write; web-share"
      />

      {/* Minimal safe-area bottom-left controls — clear of top scoreboard, timer, minimap & bottom emotes */}
      <div
        className="absolute left-0 bottom-0 z-10 flex items-center gap-1.5 pointer-events-none"
        style={{
          paddingLeft: "max(0.6rem, env(safe-area-inset-left))",
          paddingBottom: "max(0.6rem, env(safe-area-inset-bottom))",
        }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Games"
          className="pointer-events-auto h-9 px-3 rounded-full bg-black/75 border border-white/25 text-white text-xs font-display font-bold flex items-center gap-1.5 hover:bg-black/90 active:scale-95 transition-transform shadow-lg"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Games</span>
        </button>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="pointer-events-auto w-9 h-9 rounded-full bg-black/75 border border-white/25 text-white flex items-center justify-center hover:bg-black/90 active:scale-95 transition-transform shadow-lg"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {lastToast && (
        <div
          className="absolute right-0 bottom-0 z-10 pointer-events-none"
          style={{
            paddingRight: "max(0.6rem, env(safe-area-inset-right))",
            paddingBottom: "max(0.6rem, env(safe-area-inset-bottom))",
          }}
        >
          <div className="px-3 py-1.5 rounded-full bg-emerald-600/90 border border-emerald-200/40 text-white text-[11px] font-display font-bold flex items-center gap-1.5 shadow-lg">
            <Trophy className="w-3.5 h-3.5" />
            <span>{lastToast}</span>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
