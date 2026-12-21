"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";

export interface UserProfileData {
  id: string;
  username: string;
  role: string;
  status: string;
  collegeMembershipStatus: string;
  createdAt: string;
  profile: {
    displayName: string;
    bio: string | null;
    college: string;
    department: string;
    academicYear: string;
    interests: string;
    skills: string;
    socialLinks: string;
    avatarUrl: string | null;
    isPublic: boolean;
    showDepartment?: boolean;
    showYear?: boolean;
    showInterests?: boolean;
    showSkills?: boolean;
    showSocials?: boolean;
    showAdmirerMilestone?: boolean;
  } | null;
}

interface ToastAlert {
  id: number;
  title: string;
  subtitle: string;
  href: string;
}

interface AuthContextType {
  user: UserProfileData | null;
  isLoading: boolean;
  counts: {
    unreadNotifications: number;
    unreadMessages: number;
    pendingRequests: number;
    pendingGroupInvites?: number;
  };
  setUserDirect: (u: UserProfileData | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  counts: { unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0, pendingGroupInvites: 0 },
  setUserDirect: () => {},
  refreshUser: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfileData | null>(null);
  const [counts, setCounts] = useState<{
    unreadNotifications: number;
    unreadMessages: number;
    pendingRequests: number;
    pendingGroupInvites?: number;
  }>({
    unreadNotifications: 0,
    unreadMessages: 0,
    pendingRequests: 0,
    pendingGroupInvites: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<ToastAlert | null>(null);

  const prevCountsRef = useRef<{
    initialized: boolean;
    unreadNotifications: number;
    unreadMessages: number;
    pendingGroupInvites: number;
  }>({
    initialized: false,
    unreadNotifications: 0,
    unreadMessages: 0,
    pendingGroupInvites: 0,
  });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showLiveAlert = useCallback((title: string, subtitle: string, href: string) => {
    setToast({ id: Date.now(), title, subtitle, href });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);

    // Optional native browser notification ONLY if the user explicitly granted permission
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted" &&
      document.hidden
    ) {
      try {
        new Notification(title, { body: subtitle });
      } catch {}
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        if (data.counts) {
          const next = {
            unreadNotifications: Number(data.counts.unreadNotifications || 0),
            unreadMessages: Number(data.counts.unreadMessages || 0),
            pendingRequests: Number(data.counts.pendingRequests || 0),
            pendingGroupInvites: Number(data.counts.pendingGroupInvites || 0),
          };
          const prev = prevCountsRef.current;
          if (data.user && prev.initialized) {
            if (next.unreadMessages > prev.unreadMessages) {
              const delta = next.unreadMessages - prev.unreadMessages;
              showLiveAlert(
                "New Message",
                `You have ${delta} new message${delta > 1 ? "s" : ""} waiting.`,
                "/messages"
              );
            } else if (next.pendingGroupInvites > prev.pendingGroupInvites) {
              showLiveAlert(
                "New Group Invite",
                "Someone invited you to join a private campus group.",
                "/groups?tab=invites"
              );
            } else if (next.unreadNotifications > prev.unreadNotifications) {
              const delta = next.unreadNotifications - prev.unreadNotifications;
              showLiveAlert(
                "New Campus Alert",
                `You have ${delta} new notification${delta > 1 ? "s" : ""}.`,
                "/notifications"
              );
            }
          }
          prevCountsRef.current = {
            initialized: Boolean(data.user),
            unreadNotifications: next.unreadNotifications,
            unreadMessages: next.unreadMessages,
            pendingGroupInvites: next.pendingGroupInvites,
          };
          setCounts(next);
        } else {
          prevCountsRef.current = {
            initialized: false,
            unreadNotifications: 0,
            unreadMessages: 0,
            pendingGroupInvites: 0,
          };
          setCounts({ unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0 });
        }
      } else if (res.status === 401) {
        setUser(null);
        prevCountsRef.current = {
          initialized: false,
          unreadNotifications: 0,
          unreadMessages: 0,
          pendingGroupInvites: 0,
        };
        setCounts({ unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0 });
      }
    } catch {
      // Keep current session state on transient offline/network glitches
    } finally {
      setIsLoading(false);
    }
  }, [showLiveAlert]);

  useEffect(() => {
    refreshUser();
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [refreshUser]);

  // Fast 20s poll while tab is visible so messages & alerts appear quickly without heavy load
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      refreshUser();
    }, 20000);
    const onFocus = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        refreshUser();
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [user, refreshUser]);

  const setUserDirect = useCallback(
    (u: UserProfileData | null) => {
      setUser(u);
      setIsLoading(false);
      prevCountsRef.current = {
        initialized: false,
        unreadNotifications: 0,
        unreadMessages: 0,
        pendingGroupInvites: 0,
      };
      if (u) {
        void refreshUser();
      } else {
        setCounts({ unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0 });
      }
    },
    [refreshUser]
  );

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      prevCountsRef.current = {
        initialized: false,
        unreadNotifications: 0,
        unreadMessages: 0,
        pendingGroupInvites: 0,
      };
      setCounts({ unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0 });
      window.location.href = "/";
    } catch (e) {
      console.error("Logout failed:", e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, counts, setUserDirect, refreshUser, logout }}>
      {children}
      {toast && (
        <div className="fixed top-16 lg:top-20 right-3 lg:right-5 z-[60] max-w-xs w-[calc(100vw-1.5rem)] rounded-2xl bg-surface-elevated border border-primary/35 shadow-xl p-3.5 flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <Link
            href={toast.href}
            onClick={() => setToast(null)}
            className="flex-1 min-w-0"
          >
            <p className="font-display font-semibold text-xs text-text leading-snug">
              {toast.title}
            </p>
            <p className="text-[11px] text-muted mt-0.5 leading-snug">
              {toast.subtitle}
            </p>
          </Link>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-muted hover:text-text p-0.5 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
