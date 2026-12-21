"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Gamepad2 } from "lucide-react";
import BuggyBlitzGame from "@/components/game/BuggyBlitzGame";

function ArenaLoadingShell() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-20 flex flex-col items-center justify-center gap-4 text-center">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center animate-pulse">
        <Gamepad2 className="w-7 h-7" />
      </div>
      <div className="space-y-1">
        <h2 className="font-display font-bold text-lg text-text">Loading Buggy Blitz 3D</h2>
        <p className="text-xs text-muted">
          Initializing tracks, physics &amp; engine on demand...
        </p>
      </div>
    </div>
  );
}

function RacePageContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <ArenaLoadingShell />;
  }

  const roomCode = searchParams.get("room");
  const defaultName =
    user?.profile?.displayName || user?.username || "CampusRacer";

  return (
    <BuggyBlitzGame
      initialRoomCode={roomCode}
      defaultPlayerName={defaultName}
      isAuthenticated={Boolean(user)}
    />
  );
}

export default function RacePage() {
  return (
    <Suspense fallback={<ArenaLoadingShell />}>
      <RacePageContent />
    </Suspense>
  );
}
