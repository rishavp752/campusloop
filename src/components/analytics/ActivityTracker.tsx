"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

/**
 * Lightweight, non-blocking visitor & online presence tracker.
 * Fires once per route navigation and sends a subtle 60s heartbeat while visible.
 */
export default function ActivityTracker() {
  const pathname = usePathname();
  const { user } = useAuth();
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname) return;
    if (lastTrackedPathRef.current === pathname) return;
    lastTrackedPathRef.current = pathname;

    const timer = setTimeout(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetch("/api/track-visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname, isHeartbeat: false }),
        keepalive: true,
      }).catch(() => {});
    }, 400);

    return () => clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetch("/api/track-visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname || "/", isHeartbeat: true }),
      }).catch(() => {});
    }, 120_000);
    return () => clearInterval(interval);
  }, [user, pathname]);

  return null;
}
