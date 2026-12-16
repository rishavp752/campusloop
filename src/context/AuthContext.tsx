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
  };
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  counts: { unreadNotifications: 0, unreadMessages: 0, pendingRequests: 0 },
  refreshUser: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfileData | null>(null);
  const [counts, setCounts] = useState({
    unreadNotifications: 0,
    unreadMessages: 0,
    pendingRequests: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        if (data.counts) {
          setCounts(data.counts);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    // Poll for notifications & messages updates every 15s when tab is active
    const interval = setInterval(refreshUser, 15000);
    return () => clearInterval(interval);
  }, [refreshUser]);

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      window.location.href = "/";
    } catch (e) {
      console.error("Logout failed:", e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, counts, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
