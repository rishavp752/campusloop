"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatRelativeTime } from "@/lib/utils";
import Link from "next/link";
import {
  Bell,
  BellRing,
  Flag,
  Heart,
  UserPlus,
  UserCheck,
  MessageSquare,
  MessageCircle,
  Users,
  Shield,
  AlertCircle,
} from "lucide-react";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const { user, isLoading: isAuthLoading, refreshUser } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [pushState, setPushState] = useState<"default" | "granted" | "denied" | "unsupported">("unsupported");

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushState(Notification.permission);
    }
  }, []);

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setPushState(perm);
    } catch {}
  };

  const fetchNotifications = async () => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/notifications");
      if (res.status === 401) {
        setRequiresAuth(true);
        return;
      }
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setRequiresAuth(false);
        setNotifications(data.notifications || []);
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || "Could not load alerts.");
      }
    } catch (e) {
      console.error("Notifications fetch error:", e);
      setErrorMsg("Network error loading alerts.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthLoading) {
      if (!user) {
        setRequiresAuth(true);
        setIsLoading(false);
      } else {
        fetchNotifications();
      }
    }
  }, [user, isAuthLoading]);

  const handleMarkAllRead = async () => {
    if (isMarkingAll) return;
    setErrorMsg(null);
    setIsMarkingAll(true);
    try {
      const res = await fetch("/api/notifications", { method: "PUT" });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        await refreshUser();
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || "Failed to mark alerts as read.");
      }
    } catch (e) {
      console.error("Mark read error:", e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsMarkingAll(false);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "GREEN_FLAG":
        return (
          <div className="w-9 h-9 rounded-full bg-green/10 text-green flex items-center justify-center shrink-0">
            <Flag className="w-4 h-4 fill-current" />
          </div>
        );
      case "RED_FLAG":
        return (
          <div className="w-9 h-9 rounded-full bg-coral/10 text-coral flex items-center justify-center shrink-0">
            <Flag className="w-4 h-4 fill-current" />
          </div>
        );
      case "SECRET_LOVER":
      case "ADMIRER_MILESTONE":
        return (
          <div className="w-9 h-9 rounded-full bg-coral/10 text-coral flex items-center justify-center shrink-0">
            <Heart className="w-4 h-4 fill-current" />
          </div>
        );
      case "CONNECTION_REQUEST":
        return (
          <div className="w-9 h-9 rounded-full bg-soft text-primary flex items-center justify-center shrink-0">
            <UserPlus className="w-4 h-4 stroke-[2]" />
          </div>
        );
      case "CONNECTION_ACCEPTED":
        return (
          <div className="w-9 h-9 rounded-full bg-green/10 text-green flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4 stroke-[2]" />
          </div>
        );
      case "DIRECT_MESSAGE":
        return (
          <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4 stroke-[2]" />
          </div>
        );
      case "GROUP_MESSAGE":
      case "GROUP_INVITE":
      case "GROUP_INVITE_ACCEPTED":
        return (
          <div className="w-9 h-9 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 stroke-[2]" />
          </div>
        );
      case "COMMENT":
        return (
          <div className="w-9 h-9 rounded-full bg-soft text-primary flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4 stroke-[2]" />
          </div>
        );
      case "ANONYMOUS_MESSAGE":
        return (
          <div className="w-9 h-9 rounded-full bg-soft text-primary flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 stroke-[2]" />
          </div>
        );
      default:
        return (
          <div className="w-9 h-9 rounded-full bg-soft text-primary flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 stroke-[2]" />
          </div>
        );
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-6 py-8 md:py-12 flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-baseline justify-between hairline-b pb-4">
        <div>
          <span className="eyebrow text-primary block mb-1">ACTIVITY & ALERTS</span>
          <h1 className="font-sora font-light text-2xl md:text-3xl text-text">
            Alerts
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {pushState === "default" && (
            <button
              type="button"
              onClick={handleEnableBrowserAlerts}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/15 transition-colors whitespace-nowrap"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Enable Alerts</span>
            </button>
          )}
          {notifications.some((n) => !n.isRead) && (
            <button
              type="button"
              disabled={isMarkingAll}
              onClick={handleMarkAllRead}
              className="text-xs font-medium text-primary hover:underline disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isMarkingAll ? "Updating..." : "Mark all read"}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-coral/10 border border-coral/30 text-coral text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Notifications list */}
      {isLoading || isAuthLoading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="hairline-b pb-4 flex items-center gap-3 animate-pulse">
              <div className="w-9 h-9 rounded-full bg-soft/40" />
              <div className="flex-1 space-y-1.5">
                <div className="h-4 w-40 bg-soft/40 rounded" />
                <div className="h-3 w-60 bg-soft/40 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : requiresAuth ? (
        <div className="py-16 text-center space-y-4">
          <h2 className="font-display font-bold text-xl text-text">Sign in to view alerts</h2>
          <p className="text-sm text-muted">Keep up with flags, crushes, and connection requests.</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
          >
            Sign In
          </Link>
        </div>
      ) : notifications.length === 0 ? (
        <div className="py-20 text-center text-muted">
          <p className="font-sora text-base">All quiet. No alerts yet.</p>
          <p className="text-xs mt-1">Interactions from classmates will show up here.</p>
        </div>
      ) : (
        <div className="flex flex-col">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`hairline-b py-4 flex items-start justify-between gap-3 transition-colors ${
                !n.isRead ? "bg-soft/10" : ""
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                {/* Unread indicator */}
                <div className="w-2 flex items-center justify-center pt-3.5">
                  {!n.isRead && (
                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                  )}
                </div>

                {/* Icon */}
                {getNotificationIcon(n.type)}

                {/* Content */}
                <div className="min-w-0">
                  <h3 className="font-sora font-semibold text-sm text-text">
                    {n.title}
                  </h3>
                  <p className="text-xs text-muted mt-0.5 leading-relaxed">
                    {n.message}
                  </p>
                  {n.link && (
                    <Link
                      href={n.link}
                      className="text-xs text-primary hover:underline font-medium inline-block mt-1"
                    >
                      View details
                    </Link>
                  )}
                </div>
              </div>

              {/* Time on right */}
              <span className="text-[11px] text-muted tabular-nums shrink-0 pt-0.5">
                {formatRelativeTime(n.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
