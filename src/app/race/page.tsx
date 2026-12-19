"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import BuggyBlitzGame from "@/components/game/BuggyBlitzGame";

function RacePageContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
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
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-6 py-16 text-center text-sm text-muted">
          Loading Buggy Blitz arena...
        </div>
      }
    >
      <RacePageContent />
    </Suspense>
  );
}
