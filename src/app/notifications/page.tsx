"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatRelativeTime } from "@/lib/utils";
import Link from "next/link";
import {
  Bell,
  Flag,
  Heart,
  UserPlus,
  UserCheck,
  MessageSquare,
  Shield,
  Trophy,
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
  const { refreshUser } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (e) {
      console.error("Notifications fetch error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await fetch("/api/notifications", { method: "PUT" });
      setNotifications(notifications.map((n) => ({ ...n, isRead: true })));
      refreshUser();
    } catch (e) {
      console.error("Mark read error:", e);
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

        {notifications.some((n) => !n.isRead) && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="text-xs font-medium text-primary hover:underline transition-colors"
          >
            Mark all read
          </button>
        )}
      </div>

      {/* Notifications list */}
      {isLoading ? (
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
