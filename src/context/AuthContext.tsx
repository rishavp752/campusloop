"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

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

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        if (data.counts) {
          setCounts(data.counts);
        } else {
          setCounts({ unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0 });
        }
      } else if (res.status === 401) {
        setUser(null);
        setCounts({ unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0 });
      }
    } catch {
      // Keep current session state on transient offline/network glitches
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      refreshUser();
    }, 30000);
    return () => clearInterval(interval);
  }, [user, refreshUser]);

  const setUserDirect = useCallback(
    (u: UserProfileData | null) => {
      setUser(u);
      setIsLoading(false);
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
      setCounts({ unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0 });
      window.location.href = "/";
    } catch (e) {
      console.error("Logout failed:", e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, counts, setUserDirect, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
