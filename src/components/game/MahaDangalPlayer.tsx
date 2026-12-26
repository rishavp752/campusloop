"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Maximize2, Minimize2, Trophy } from "lucide-react";

export interface MahaDangalRecords {
  wins: number;
  matches: number;
  bestCombo: number;
}

export const MAHA_DANGAL_RECORDS_KEY = "hive_maha_dangal_records_v1";

export function loadMahaDangalRecords(): MahaDangalRecords {
  if (typeof window === "undefined") {
    return { wins: 0, matches: 0, bestCombo: 0 };
  }
  try {
    const raw = localStorage.getItem(MAHA_DANGAL_RECORDS_KEY);
    if (!raw) return { wins: 0, matches: 0, bestCombo: 0 };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { wins: 0, matches: 0, bestCombo: 0 };
    }
    return {
      wins: Number.isFinite(Number(parsed.wins)) ? Number(parsed.wins) : 0,
      matches: Number.isFinite(Number(parsed.matches)) ? Number(parsed.matches) : 0,
      bestCombo: Number.isFinite(Number(parsed.bestCombo)) ? Number(parsed.bestCombo) : 0,
    };
  } catch {
    return { wins: 0, matches: 0, bestCombo: 0 };
  }
}

interface MahaDangalPlayerProps {
  defaultPlayerName: string;
  initialRoomCode?: string | null;
  onBack: () => void;
  onRecordsUpdated?: (records: MahaDangalRecords) => void;
}

export default function MahaDangalPlayer({
  defaultPlayerName,
  initialRoomCode,
  onBack,
  onRecordsUpdated,
}: MahaDangalPlayerProps) {
  const [viewportBox, setViewportBox] = useState<{
    w: number;
    h: number;
    top: number;
    left: number;
  } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastToast, setLastToast] = useState<string | null>(null);

  const safeName = (defaultPlayerName || "Yodha")
    .replace(/[<>&"']/g, "")
    .trim()
    .slice(0, 10);
  const cleanRoom = (initialRoomCode || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);

  const params = new URLSearchParams();
  if (safeName) params.set("name", safeName);
  if (cleanRoom.length === 4) params.set("room", cleanRoom);
  const iframeSrc = `/assets/aistudio/maha-dangal_0efdf26e.html?${params.toString()}`;

  // Track exact visible viewport so phone browser bars never clip controls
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

  // Listen for validated same-origin match results from Maha Dangal
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== "object" || data.type !== "mahadangal:result") return;

      const won = Boolean(data.won);
      const isDraw = Boolean(data.isDraw);
      const players = Array.isArray(data.players) ? data.players : [];
      const meEntry = players.find(
        (p: { name?: string }) =>
          typeof p?.name === "string" &&
          p.name.trim().toLowerCase() === safeName.toLowerCase()
      );
      const rawCombo = Number.isFinite(Number(data.bestCombo))
        ? Number(data.bestCombo)
        : Number.isFinite(Number(meEntry?.bestCombo))
          ? Number(meEntry.bestCombo)
          : 0;

      const prev = loadMahaDangalRecords();
      const next: MahaDangalRecords = {
        wins: prev.wins + (won ? 1 : 0),
        matches: prev.matches + 1,
        bestCombo: Math.max(prev.bestCombo, Math.max(0, Math.trunc(rawCombo))),
      };
      try {
        localStorage.setItem(MAHA_DANGAL_RECORDS_KEY, JSON.stringify(next));
      } catch {}
      onRecordsUpdated?.(next);

      setLastToast(isDraw ? "Draw saved!" : won ? "Victory saved to Hive!" : "Match stats saved!");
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
      className="fixed inset-0 z-[9999] w-screen h-[100dvh] bg-[#12061f] overflow-hidden select-none"
    >
      <iframe
        src={iframeSrc}
        title="Maha Dangal"
        className="w-full h-full border-0 block bg-[#12061f]"
        allow="autoplay; fullscreen; clipboard-write; web-share"
      />

      {/* Minimal top-center controls directly below the timer — clear of HP bars, round dots, D-pad & attack buttons */}
      <div
        className="absolute left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 pointer-events-none"
        style={{
          top: "max(2.9rem, calc(env(safe-area-inset-top) + 2.7rem))",
        }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Games"
          className="pointer-events-auto h-7 px-2.5 rounded-full bg-black/75 border border-white/25 text-white text-[11px] font-display font-bold flex items-center gap-1 hover:bg-black/90 active:scale-95 transition-transform shadow-lg"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Games</span>
        </button>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="pointer-events-auto w-7 h-7 rounded-full bg-black/75 border border-white/25 text-white flex items-center justify-center hover:bg-black/90 active:scale-95 transition-transform shadow-lg"
        >
          {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
        </button>
      </div>

      {lastToast && (
        <div
          className="absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none"
          style={{
            top: "max(5.2rem, calc(env(safe-area-inset-top) + 5rem))",
          }}
        >
          <div className="px-3 py-1.5 rounded-full bg-amber-600/90 border border-amber-200/40 text-white text-[11px] font-display font-bold flex items-center gap-1.5 shadow-lg whitespace-nowrap">
            <Trophy className="w-3.5 h-3.5" />
            <span>{lastToast}</span>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
