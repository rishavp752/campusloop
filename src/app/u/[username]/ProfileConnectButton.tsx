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

  const handleConnect = async () => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/connections/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      if (res.ok) {
        setStatus("PENDING_SENT");
      }
    } catch (e) {
      console.error("Connect error:", e);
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
    <button
      onClick={handleConnect}
      disabled={isLoading}
      className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-on-primary font-sans text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm"
    >
      <UserPlus className="w-4 h-4 stroke-[2]" />
      <span>{isLoading ? "Connecting..." : "Connect"}</span>
    </button>
  );
}
