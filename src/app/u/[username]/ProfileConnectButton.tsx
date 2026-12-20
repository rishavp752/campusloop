"use client";

import React, { useState } from "react";
import { UserPlus, MessageSquare, Check, Clock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface ProfileConnectButtonProps {
  targetUserId: string;
  targetUsername: string;
  initialStatus: "NONE" | "PENDING_SENT" | "PENDING_RECEIVED" | "CONNECTED";
  isAuthenticated: boolean;
}

export default function ProfileConnectButton({
  targetUserId,
  targetUsername,
  initialStatus,
  isAuthenticated,
}: ProfileConnectButtonProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConnect = async () => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    if (isLoading) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/connections/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setStatus(data?.status === "PENDING_RECEIVED" ? "PENDING_RECEIVED" : "PENDING_SENT");
      } else {
        setErrorMsg(data?.error || "Could not send connection request.");
      }
    } catch (e) {
      console.error("Connect error:", e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (status === "CONNECTED") {
    return (
      <Link
        href="/messages"
        className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary font-sans text-sm font-medium hover:bg-primary-hover transition-colors shadow-sm"
      >
        <MessageSquare className="w-4 h-4 stroke-[2]" />
        <span>Message Peer</span>
      </Link>
    );
  }

  if (status === "PENDING_SENT") {
    return (
      <button
        disabled
        className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-full border border-border bg-soft/40 text-muted font-sans text-sm font-medium cursor-not-allowed"
      >
        <Clock className="w-4 h-4 stroke-[2]" />
        <span>Request Pending</span>
      </button>
    );
  }

  if (status === "PENDING_RECEIVED") {
    return (
      <Link
        href="/messages?tab=requests"
        className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary font-sans text-sm font-medium hover:bg-primary-hover transition-colors shadow-sm"
      >
        <Check className="w-4 h-4 stroke-[2]" />
        <span>Respond to Request</span>
      </Link>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        onClick={handleConnect}
        disabled={isLoading}
        className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary font-sans text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm"
      >
        <UserPlus className="w-4 h-4 stroke-[2]" />
        <span>{isLoading ? "Connecting..." : "Connect"}</span>
      </button>
      {errorMsg && <span className="text-[11px] text-coral">{errorMsg}</span>}
    </div>
  );
}
