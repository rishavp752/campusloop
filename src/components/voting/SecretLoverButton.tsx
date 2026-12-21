"use client";

import React, { useState, useEffect, useRef } from "react";
import { Heart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AdmirerMilestoneModal from "@/components/profile/AdmirerMilestoneModal";
import { getCurrentMilestoneTier } from "@/lib/admirer-milestones";

interface SecretLoverButtonProps {
  targetUserId: string;
  initialCount: number;
  initialHasSent: boolean;
  isSelf: boolean;
  displayVariant?: "sidebar" | "full";
}

export default function SecretLoverButton({
  targetUserId,
  initialCount,
  initialHasSent,
  isSelf,
  displayVariant = "sidebar",
}: SecretLoverButtonProps) {
  const { user } = useAuth();
  const [count, setCount] = useState(initialCount);
  const [hasSent, setHasSent] = useState(initialHasSent);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  // Milestone Celebration state
  const [activeMilestone, setActiveMilestone] = useState<number | null>(null);
  const [isMilestoneOpen, setIsMilestoneOpen] = useState(false);

  useEffect(() => {
    if (isSelf && user) {
      fetch("/api/secret-lover/milestone")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && data.eligibleMilestone) {
            setActiveMilestone(data.eligibleMilestone);
            setIsMilestoneOpen(true);
          }
        })
        .catch(() => {});
    }
  }, [isSelf, user]);

  const handleAcknowledgeMilestone = async (milestone: number) => {
    try {
      await fetch("/api/secret-lover/milestone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestone }),
      });
    } catch {}
  };

  const handleToggle = async () => {
    if (!user) {
      setErrorMsg("Sign in with your Hive account to send secret admiration.");
      return;
    }
    if (isSelf) return;

    setErrorMsg(null);
    const prevSent = hasSent;
    const prevCount = count;
    const nextSent = !prevSent;
    const nextCount = nextSent ? prevCount + 1 : Math.max(0, prevCount - 1);

    setHasSent(nextSent);
    setCount(nextCount);

    const seq = ++requestSeqRef.current;

    try {
      const res = await fetch("/api/secret-lover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });

      const data = await res.json().catch(() => ({}));
      if (seq !== requestSeqRef.current) return;

      if (!res.ok) {
        setHasSent(prevSent);
        setCount(prevCount);
        setErrorMsg(data.error || "Failed to update secret token.");
      } else {
        setHasSent(data.hasSent);
        setCount(data.secretLoverCount);
      }
    } catch {
      if (seq !== requestSeqRef.current) return;
      setHasSent(prevSent);
      setCount(prevCount);
      setErrorMsg("Network error. Please try again.");
    }
  };

  const tierLabel = getCurrentMilestoneTier(count);

  return (
    <>
      <div className="flex flex-col gap-2 pt-4">
        <div className="flex items-start gap-3">
          {/* Big number in coral */}
          <span className="font-sora font-light text-3xl md:text-4xl text-coral leading-none tabular-nums">
            {count}
          </span>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-text leading-tight">
              Secret Admirers
            </span>
            <span className="text-[11px] text-muted leading-tight mt-0.5">
              keeping an eye out
            </span>
            {isSelf && tierLabel && (
              <span className="text-[10px] text-primary font-medium mt-1">
                {tierLabel}
              </span>
            )}
          </div>
        </div>

        {/* Action button if visiting other student's profile */}
        {!isSelf && (
          <div className="mt-2">
            <button
              type="button"
              onClick={handleToggle}
              className={`flex items-center gap-2 py-2 px-4 rounded-full text-xs font-medium transition-all duration-150 active:scale-95 border select-none ${
                hasSent
                  ? "bg-coral border-coral text-white shadow-sm"
                  : "border-border hover:border-coral/40 text-muted hover:text-coral bg-transparent"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${hasSent ? "fill-current" : ""}`} />
              <span>{hasSent ? "Token Sent 💕" : "Send Secret Admirer Token"}</span>
            </button>
          </div>
        )}

        {errorMsg && (
          <p className="text-xs text-coral mt-1">{errorMsg}</p>
        )}
      </div>

      {/* Secret Admirer Milestone Celebration Modal */}
      <AdmirerMilestoneModal
        milestone={activeMilestone}
        isOpen={isMilestoneOpen}
        onClose={() => setIsMilestoneOpen(false)}
        onAcknowledge={handleAcknowledgeMilestone}
      />
    </>
  );
}
