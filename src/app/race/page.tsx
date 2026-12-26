"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Gamepad2 } from "lucide-react";
import GamesHub, { SelectedGameId } from "@/components/game/GamesHub";
import ZameenJungPlayer, { ZameenRecords } from "@/components/game/ZameenJungPlayer";
import MahaDangalPlayer, { MahaDangalRecords } from "@/components/game/MahaDangalPlayer";

function GameLoadingShell({ label }: { label: string }) {
  return (
    <div className="max-w-4xl mx-auto px-6 py-20 flex flex-col items-center justify-center gap-4 text-center">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center animate-pulse">
        <Gamepad2 className="w-7 h-7" />
      </div>
      <div className="space-y-1">
        <h2 className="font-display font-bold text-lg text-text">{label}</h2>
        <p className="text-xs text-muted">Loading on demand so the rest of Hive stays instant...</p>
      </div>
    </div>
  );
}

// Loaded strictly on demand ONLY when the user picks Buggy Blitz 3D
const LazyBuggyBlitzGame = dynamic(() => import("@/components/game/BuggyBlitzGame"), {
  ssr: false,
  loading: () => <GameLoadingShell label="Loading Buggy Blitz 3D" />,
});

function GamesPageContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [activeGame, setActiveGame] = useState<SelectedGameId | null>(null);
  const [zameenRecords, setZameenRecords] = useState<ZameenRecords | null>(null);
  const [mahaDangalRecords, setMahaDangalRecords] = useState<MahaDangalRecords | null>(null);

  const gameParam = searchParams.get("game");
  const roomCode = searchParams.get("room");

  useEffect(() => {
    setMounted(true);
    if (gameParam === "maha-dangal" || gameParam === "dangal") {
      setActiveGame("maha-dangal");
    } else if (gameParam === "zameen-jung" || gameParam === "zameen") {
      setActiveGame("zameen-jung");
    } else if (gameParam === "buggy-blitz" || gameParam === "buggy") {
      setActiveGame("buggy-blitz");
    } else if (roomCode) {
      // Preserve direct invite links: 4-char default = Zameen Jung, 5-7 char = Buggy Blitz 3D
      const clean = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (clean.length === 4) setActiveGame("zameen-jung");
      else if (clean.length >= 5) setActiveGame("buggy-blitz");
    }
  }, [gameParam, roomCode]);

  const handleBackToHub = useCallback(() => {
    setActiveGame(null);
  }, []);

  if (!mounted) {
    return <GameLoadingShell label="Loading Hive Arcade" />;
  }

  const defaultName = user?.profile?.displayName || user?.username || "HivePlayer";

  if (activeGame === "buggy-blitz") {
    return (
      <LazyBuggyBlitzGame
        initialRoomCode={roomCode && roomCode.trim().length >= 5 ? roomCode : null}
        defaultPlayerName={defaultName}
        isAuthenticated={Boolean(user)}
        onBack={handleBackToHub}
      />
    );
  }

  if (activeGame === "zameen-jung") {
    return (
      <>
        <GamesHub
          onSelectGame={setActiveGame}
          zameenRecordsOverride={zameenRecords}
          mahaDangalRecordsOverride={mahaDangalRecords}
        />
        <ZameenJungPlayer
          defaultPlayerName={defaultName}
          initialRoomCode={roomCode && roomCode.trim().length === 4 ? roomCode : null}
          onBack={handleBackToHub}
          onRecordsUpdated={setZameenRecords}
        />
      </>
    );
  }

  if (activeGame === "maha-dangal") {
    return (
      <>
        <GamesHub
          onSelectGame={setActiveGame}
          zameenRecordsOverride={zameenRecords}
          mahaDangalRecordsOverride={mahaDangalRecords}
        />
        <MahaDangalPlayer
          defaultPlayerName={defaultName}
          initialRoomCode={roomCode && roomCode.trim().length === 4 ? roomCode : null}
          onBack={handleBackToHub}
          onRecordsUpdated={setMahaDangalRecords}
        />
      </>
    );
  }

  return (
    <GamesHub
      onSelectGame={setActiveGame}
      zameenRecordsOverride={zameenRecords}
      mahaDangalRecordsOverride={mahaDangalRecords}
    />
  );
}

export default function GamesPage() {
  return (
    <Suspense fallback={<GameLoadingShell label="Loading Hive Arcade" />}>
      <GamesPageContent />
    </Suspense>
  );
}
