"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatRelativeTime } from "@/lib/utils";
import {
  ShieldAlert,
  Search,
  CheckCircle2,
  Lock,
  Trash2,
  LogOut,
  AlertTriangle,
  Megaphone,
  Eye,
  EyeOff,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";

type AdminTab = "overview" | "users" | "content" | "invites" | "reports" | "audit";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");

  // Overview stats & emergency controls
  const [stats, setStats] = useState<any>(null);
  const [onlineUsers, setOnlineUsers] = useState<any[]>([]);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [anonPaused, setAnonPaused] = useState(false);
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");

  // Users data
  const [usersList, setUsersList] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [warnTargetUserId, setWarnTargetUserId] = useState<string | null>(null);
  const [warnMessage, setWarnMessage] = useState("");

  // Content moderation data (posts, polls, comments)
  const [postsList, setPostsList] = useState<any[]>([]);
  const [postSearch, setPostSearch] = useState("");
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);

  // Invites data
  const [invitesList, setInvitesList] = useState<any[]>([]);
  const [newInviteCount, setNewInviteCount] = useState(5);
  const [newInviteNote, setNewInviteNote] = useState("Multi-Campus Batch Distribution");
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([]);

  // Reports data
  const [reportsList, setReportsList] = useState<any[]>([]);

  // Audit logs data
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditSearch, setAuditSearch] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const showSuccess = (msg: string) => {
    setActionError(null);
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(null), 3500);
  };

  const showError = (msg: string) => {
    setActionSuccess(null);
    setActionError(msg);
    setTimeout(() => setActionError(null), 4500);
  };

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setStats(data.stats);
        setOnlineUsers(data.onlineUsers || []);
        setAnonPaused(Boolean(data.stats?.anonPostingPaused));
        setRecentLogs(data.recentLogs || []);
      }
    } catch (e) {
      console.error("Stats error:", e);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setUsersList(data.users || []);
      }
    } catch (e) {
      console.error("Users error:", e);
    }
  };

  const fetchPosts = async () => {
    try {
      const res = await fetch("/api/admin/posts");
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setPostsList(data.posts || []);
      }
    } catch (e) {
      console.error("Posts error:", e);
    }
  };

  const fetchInvites = async () => {
    try {
      const res = await fetch("/api/admin/invitations");
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setInvitesList(data.invitations || []);
      }
    } catch (e) {
      console.error("Invites error:", e);
    }
  };

  const fetchReports = async () => {
    try {
      const res = await fetch("/api/admin/reports");
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setReportsList(data.reports || []);
      }
    } catch (e) {
      console.error("Reports error:", e);
    }
  };

  const fetchAudit = async () => {
    try {
      const res = await fetch("/api/admin/moderation");
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setAuditLogs(data.logs || []);
      }
    } catch (e) {
      console.error("Audit error:", e);
    }
  };

  useEffect(() => {
    if (!user || user.role !== "ADMIN") {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    Promise.all([
      fetchStats(),
      fetchUsers(),
      fetchPosts(),
      fetchInvites(),
      fetchReports(),
      fetchAudit(),
    ]).finally(() => {
      setIsLoading(false);
    });

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchStats();
      void fetchUsers();
    }, 20000);
    return () => clearInterval(interval);
  }, [user]);

  const handleUserAction = async (
    userId: string,
    action: "SUSPEND" | "ACTIVATE" | "FORCE_LOGOUT" | "RESET_PROFILE" | "DELETE" | "WARN",
    message?: string
  ) => {
    const key = `user-${userId}-${action}`;
    if (busyKey) return;
    setBusyKey(key);
    setActionError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          action,
          message,
          reason: message || `Admin executed ${action.toLowerCase()}`,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        if (action === "DELETE") setConfirmDeleteUserId(null);
        if (action === "WARN") {
          setWarnTargetUserId(null);
          setWarnMessage("");
        }
        showSuccess(data?.message || `Action ${action} completed.`);
        await Promise.all([fetchUsers(), fetchPosts(), fetchAudit(), fetchStats()]);
      } else {
        showError(data?.error || "Failed to execute user action.");
      }
    } catch (e) {
      console.error("User action error:", e);
      showError("Network error while updating user.");
    } finally {
      setBusyKey(null);
    }
  };

  const handlePostAction = async (
    action:
      | "HIDE_POST"
      | "RESTORE_POST"
      | "DELETE_POST"
      | "HIDE_COMMENT"
      | "RESTORE_COMMENT"
      | "DELETE_COMMENT",
    ids: { postId?: string; commentId?: string }
  ) => {
    if (busyKey) return;
    const key = `mod-${action}-${ids.commentId || ids.postId}`;
    setBusyKey(key);
    setActionError(null);
    try {
      const res = await fetch("/api/admin/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...ids }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        if (action === "DELETE_POST") setConfirmDeletePostId(null);
        showSuccess(data?.message || "Moderation action saved.");
        await Promise.all([fetchPosts(), fetchReports(), fetchAudit(), fetchStats()]);
      } else {
        showError(data?.error || "Failed to moderate content.");
      }
    } catch (e) {
      console.error("Content moderation error:", e);
      showError("Network error while moderating content.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAnonPosting = async () => {
    if (busyKey) return;
    setBusyKey("toggle-anon-posting");
    try {
      const nextPaused = !anonPaused;
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "TOGGLE_ANON_POSTING", paused: nextPaused }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setAnonPaused(Boolean(data?.anonPostingPaused));
        showSuccess(data?.message || "Posting control updated.");
        await Promise.all([fetchStats(), fetchAudit()]);
      } else {
        showError(data?.error || "Failed to update posting setting.");
      }
    } catch {
      showError("Network error updating posting setting.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyKey || !broadcastMessage.trim()) return;
    setBusyKey("broadcast");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "BROADCAST",
          title: broadcastTitle.trim() || "Campus Announcement",
          message: broadcastMessage.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setBroadcastTitle("");
        setBroadcastMessage("");
        showSuccess(data?.message || "Campus announcement sent.");
        await fetchAudit();
      } else {
        showError(data?.error || "Failed to send broadcast.");
      }
    } catch {
      showError("Network error sending broadcast.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleGenerateInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyKey) return;
    setBusyKey("gen-invites");
    setActionError(null);
    try {
      const clampedCount = Math.min(Math.max(1, Math.floor(Number(newInviteCount) || 1)), 20);
      const res = await fetch("/api/admin/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "GENERATE", count: clampedCount, note: newInviteNote }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.codes) {
        setGeneratedCodes(data.codes);
        showSuccess(`Generated ${data.codes.length} new CampusLoop invitation codes!`);
        await Promise.all([fetchInvites(), fetchStats()]);
      } else {
        showError(data?.error || "Failed to generate invitation codes.");
      }
    } catch (e) {
      console.error("Generate invites error:", e);
      showError("Network error while generating invite codes.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (busyKey) return;
    setBusyKey(`inv-${inviteId}`);
    setActionError(null);
    try {
      const res = await fetch("/api/admin/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REVOKE", inviteId }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        showSuccess("Invitation code revoked.");
        await Promise.all([fetchInvites(), fetchStats(), fetchAudit()]);
      } else {
        showError(data?.error || "Failed to revoke invitation code.");
      }
    } catch (e) {
      console.error("Revoke error:", e);
      showError("Network error while revoking invitation.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleReportAction = async (
    reportId: string,
    action: "HIDE_POST" | "DELETE_POST" | "SUSPEND_AUTHOR" | "DISMISS"
  ) => {
    if (busyKey) return;
    setBusyKey(`rep-${reportId}`);
    setActionError(null);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, action }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        showSuccess(data?.message || "Moderation action executed and logged.");
        await Promise.all([fetchReports(), fetchPosts(), fetchUsers(), fetchAudit(), fetchStats()]);
      } else {
        showError(data?.error || "Failed to resolve report.");
      }
    } catch (e) {
      console.error("Report action error:", e);
      showError("Network error while resolving report.");
    } finally {
      setBusyKey(null);
    }
  };

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="max-w-[440px] mx-auto px-4 py-20 text-center flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-soft/60 flex items-center justify-center text-coral">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="font-sora font-semibold text-lg text-text">
          Access Restricted
        </h1>
        <p className="text-xs text-muted max-w-sm leading-relaxed">
          This portal requires administrator privileges. Please sign in with an authorized campus steward account.
        </p>
        <Link
          href="/login"
          className="mt-2 h-11 px-6 rounded-full bg-primary text-on-primary font-medium text-xs flex items-center justify-center hover:opacity-95 transition"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-8 md:py-12 flex flex-col gap-8">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-6 border-b border-border">
        <div>
          <span className="eyebrow text-muted block mb-1">
            Admin Command Center
          </span>
          <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
            Moderator &amp; <span className="font-semibold">control.</span>
          </h1>
          <p className="text-sm text-muted mt-1">
            Full account control, post &amp; comment moderation, emergency pause, warnings, broadcasts, and audit logs.
          </p>
        </div>

        {/* Global Admin Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-soft/50 border border-border">
          {[
            { id: "overview", label: "Overview" },
            { id: "users", label: `Users (${usersList.length})` },
            { id: "content", label: `Posts (${postsList.length})` },
            { id: "reports", label: `Reports (${reportsList.filter((r) => r.status === "PENDING").length})` },
            { id: "invites", label: `Invites (${invitesList.length})` },
            { id: "audit", label: "Audit" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as AdminTab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition ${
                activeTab === t.id
                  ? "bg-bg text-primary shadow-sm"
                  : "text-muted hover:text-text"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-[14px] bg-coral/10 border border-coral/30 flex items-center gap-2.5 text-xs text-coral">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 rounded-[14px] bg-primary/10 border border-primary/20 flex items-center gap-2.5 text-xs text-primary">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-green" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {isLoading && !stats && (
        <div className="py-12 text-center text-xs text-muted">
          Loading moderation command center...
        </div>
      )}

      {/* ================= TAB 1: OVERVIEW & EMERGENCY CONTROLS ================= */}
      {activeTab === "overview" && stats && (
        <div className="flex flex-col gap-8">
          {/* Live Analytics & Security Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Total Accounts</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-text tabular-nums">
                {stats.totalUsers}
              </span>
              <span className="text-[11px] text-muted">
                {stats.totalStudents ?? stats.totalUsers} students · {stats.totalAdmins ?? 1} admin
              </span>
            </div>
            <div className="p-4 rounded-[16px] bg-green/10 border border-green/25 flex flex-col gap-1">
              <span className="text-xs text-green font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green animate-pulse" />
                Online Now
              </span>
              <span className="font-sora font-light text-2xl md:text-3xl text-green tabular-nums">
                {stats.onlineCount ?? 0}
              </span>
              <span className="text-[11px] text-muted">Active in last 5 min</span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Total Website Visits</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-primary tabular-nums">
                {stats.totalVisits ?? 0}
              </span>
              <span className="text-[11px] text-muted">
                {stats.uniqueVisitors ?? 0} unique visitor{(stats.uniqueVisitors ?? 0) === 1 ? "" : "s"}
              </span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Today&apos;s Visits</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-text tabular-nums">
                {stats.todayVisits ?? 0}
              </span>
              <span className="text-[11px] text-muted">
                {stats.todayUniqueVisitors ?? 0} unique today
              </span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Public Posts</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-text tabular-nums">
                {stats.totalPosts}
              </span>
              <span className="text-[11px] text-muted">{stats.hiddenPosts ?? 0} hidden</span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Active Logins</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-text tabular-nums">
                {stats.activeSessions ?? 0}
              </span>
              <span className="text-[11px] text-muted">{stats.suspendedUsers ?? 0} suspended</span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Pending Reports</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-coral tabular-nums">
                {stats.pendingReports}
              </span>
              <span className="text-[11px] text-muted">{stats.totalVotes} flags cast</span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Brute-Force Locks</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-coral tabular-nums">
                {stats.blockedBruteForceCount ?? 0}
              </span>
              <span className="text-[11px] text-muted">Active security locks</span>
            </div>
          </div>

          {/* Who is Online Right Now */}
          <div className="p-5 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-sora font-semibold text-base text-text flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-green" />
                Who is Online Right Now ({onlineUsers.length})
              </h2>
              <span className="text-[11px] text-muted">Auto-updates every 20s</span>
            </div>
            {onlineUsers.length === 0 ? (
              <p className="text-xs text-muted py-2">No other accounts active in the last 5 minutes.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {onlineUsers.map((ou) => (
                  <Link
                    key={ou.id}
                    href={`/u/${ou.username}`}
                    className="p-3 rounded-xl bg-bg/70 border border-border hover:border-primary/40 transition flex items-center gap-3 min-w-0"
                  >
                    <Avatar
                      name={ou.displayName}
                      username={ou.username}
                      src={ou.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-text truncate">
                          {ou.displayName}
                        </span>
                        {ou.role === "ADMIN" && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-primary/15 text-primary shrink-0">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted truncate">
                        @{ou.username} · {ou.lastSeenAt ? formatRelativeTime(ou.lastSeenAt) : "just now"}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Emergency Controls + Broadcast */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-5 rounded-[16px] bg-soft/30 border border-border flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {anonPaused ? (
                    <PauseCircle className="w-4 h-4 text-coral" />
                  ) : (
                    <PlayCircle className="w-4 h-4 text-green" />
                  )}
                  <h2 className="font-sora font-semibold text-base text-text">
                    Emergency Posting Control
                  </h2>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Instantly pause new public anonymous posts &amp; polls during spam attacks or incidents. Private 1-on-1 messaging stays unaffected.
                </p>
                <p className={`text-xs font-medium mt-3 ${anonPaused ? "text-coral" : "text-green"}`}>
                  Status: {anonPaused ? "PAUSED — students cannot post publicly" : "OPEN — vulgar words auto-mask as *******"}
                </p>
              </div>
              <button
                type="button"
                disabled={busyKey === "toggle-anon-posting"}
                onClick={handleToggleAnonPosting}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition disabled:opacity-50 ${
                  anonPaused
                    ? "bg-green text-white hover:opacity-90"
                    : "bg-coral text-white hover:opacity-90"
                }`}
              >
                {busyKey === "toggle-anon-posting"
                  ? "Updating..."
                  : anonPaused
                  ? "Resume Public Anonymous Posting"
                  : "Pause Public Anonymous Posting"}
              </button>
            </div>

            <form
              onSubmit={handleBroadcast}
              className="p-5 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-3"
            >
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-primary" />
                <h2 className="font-sora font-semibold text-base text-text">
                  Broadcast Alert to All Students
                </h2>
              </div>
              <input
                type="text"
                maxLength={80}
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder="Alert title (e.g. Campus Safety Notice)"
                className="w-full bg-input-bg border border-input-border rounded-xl px-3.5 py-2 text-xs text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary"
              />
              <textarea
                rows={2}
                maxLength={500}
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Write an official announcement sent to every active student..."
                className="w-full bg-input-bg border border-input-border rounded-xl px-3.5 py-2 text-xs text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary resize-none"
              />
              <button
                type="submit"
                disabled={busyKey === "broadcast" || !broadcastMessage.trim()}
                className="w-full py-2.5 px-4 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition"
              >
                {busyKey === "broadcast" ? "Sending..." : "Send Official Broadcast"}
              </button>
            </form>
          </div>

          {/* Recent Audit Snippet */}
          <div className="flex flex-col gap-3">
            <h2 className="font-sora font-semibold text-base text-text">
              Recent Moderation Actions
            </h2>
            <div className="border border-border rounded-[16px] overflow-hidden divide-y divide-border">
              {recentLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted">
                  No recent moderation actions recorded.
                </div>
              ) : (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 bg-soft/10 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-primary font-semibold shrink-0">
                        {log.action}
                      </span>
                      <span className="text-muted truncate">• {log.reason}</span>
                    </div>
                    <span className="text-[11px] text-muted shrink-0">
                      {formatRelativeTime(log.createdAt)} by @{log.admin.username}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: USERS MANAGEMENT ================= */}
      {activeTab === "users" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 px-4 py-3 rounded-full bg-input-bg border border-input-border focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition">
            <Search className="w-4 h-4 text-muted shrink-0" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search students by name, username, college, department..."
              className="w-full bg-transparent text-sm text-input-text placeholder:text-input-placeholder focus:outline-none"
            />
          </div>

          <div className="border border-border rounded-[16px] overflow-hidden divide-y divide-border">
            {usersList
              .filter((u) => {
                const q = userSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  u.username?.toLowerCase().includes(q) ||
                  (u.displayName || "").toLowerCase().includes(q) ||
                  (u.college || "").toLowerCase().includes(q) ||
                  (u.department || "").toLowerCase().includes(q)
                );
              })
              .map((u) => {
                const name = u.displayName || u.username;
                const isProtected = u.id === user.id || u.role === "ADMIN";
                const isWarnOpen = warnTargetUserId === u.id;
                const isDeleteConfirm = confirmDeleteUserId === u.id;
                return (
                  <div key={u.id} className="p-4 bg-soft/10 flex flex-col gap-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          name={name}
                          username={u.username}
                          src={u.avatarUrl}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center flex-wrap gap-2">
                            <Link
                              href={`/u/${u.username}`}
                              className="font-medium text-sm text-text hover:text-primary transition"
                            >
                              {name}
                            </Link>
                            <span className="text-xs text-muted">@{u.username}</span>
                            {u.role === "ADMIN" && (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                ADMIN
                              </span>
                            )}
                            {u.isOnline && (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-green/15 text-green inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-green" />
                                ONLINE
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                                u.status === "ACTIVE"
                                  ? "bg-green/10 text-green"
                                  : "bg-coral/10 text-coral"
                              }`}
                            >
                              {u.status}
                            </span>
                          </div>
                          <p className="text-xs text-muted mt-0.5 truncate">
                            {u.college ? `${u.college} • ` : ""}
                            {u.department || "General"} • {u.postsCount ?? 0} posts • {u.votesCount ?? 0} votes • {u.activeSessionsCount ?? 0} login{(u.activeSessionsCount ?? 0) === 1 ? "" : "s"}
                            {u.lastSeenAt ? ` • seen ${formatRelativeTime(u.lastSeenAt)}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isProtected ? (
                          <span className="text-[11px] text-muted px-3 py-1">
                            {u.id === user.id ? "Your Admin Account" : "Protected Admin"}
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setWarnTargetUserId(isWarnOpen ? null : u.id);
                                setWarnMessage("");
                                setConfirmDeleteUserId(null);
                              }}
                              disabled={Boolean(busyKey)}
                              className="px-3 py-1.5 rounded-lg border border-border bg-soft text-xs font-medium text-text hover:border-primary disabled:opacity-50 transition flex items-center gap-1"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 text-yellow-500" />
                              <span>Warn</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleUserAction(u.id, "FORCE_LOGOUT")}
                              disabled={Boolean(busyKey)}
                              title="Revoke all active login sessions"
                              className="px-3 py-1.5 rounded-lg border border-border bg-soft text-xs font-medium text-text hover:border-primary disabled:opacity-50 transition flex items-center gap-1"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Logout</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleUserAction(u.id, "RESET_PROFILE")}
                              disabled={Boolean(busyKey)}
                              title="Clear bio, social links, and profile photo"
                              className="px-3 py-1.5 rounded-lg border border-border bg-soft text-xs font-medium text-text hover:border-primary disabled:opacity-50 transition flex items-center gap-1"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Clear Bio/Pic</span>
                            </button>

                            {u.status === "ACTIVE" ? (
                              <button
                                type="button"
                                onClick={() => handleUserAction(u.id, "SUSPEND")}
                                disabled={Boolean(busyKey)}
                                className="px-3 py-1.5 rounded-lg bg-coral/10 border border-coral/30 text-coral text-xs font-medium hover:bg-coral/20 disabled:opacity-50 transition"
                              >
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleUserAction(u.id, "ACTIVATE")}
                                disabled={Boolean(busyKey)}
                                className="px-3 py-1.5 rounded-lg bg-green/10 border border-green/30 text-green text-xs font-medium hover:bg-green/20 disabled:opacity-50 transition"
                              >
                                Reactivate
                              </button>
                            )}

                            {isDeleteConfirm ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() => handleUserAction(u.id, "DELETE")}
                                  className="px-3 py-1.5 rounded-lg bg-coral text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="px-2 py-1.5 text-xs text-muted hover:text-text"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteUserId(u.id);
                                  setWarnTargetUserId(null);
                                }}
                                disabled={Boolean(busyKey)}
                                className="px-3 py-1.5 rounded-lg bg-coral text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 transition flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Inline warning message composer */}
                    {isWarnOpen && !isProtected && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
                        <input
                          type="text"
                          maxLength={500}
                          value={warnMessage}
                          onChange={(e) => setWarnMessage(e.target.value)}
                          placeholder={`Send official warning to @${u.username}...`}
                          className="flex-1 bg-input-bg border border-input-border rounded-xl px-3.5 py-2 text-xs text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={Boolean(busyKey) || !warnMessage.trim()}
                            onClick={() => handleUserAction(u.id, "WARN", warnMessage.trim())}
                            className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-medium disabled:opacity-50"
                          >
                            Send Warning
                          </button>
                          <button
                            type="button"
                            onClick={() => setWarnTargetUserId(null)}
                            className="px-2 py-2 text-xs text-muted hover:text-text"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ================= TAB 3: CONTENT MODERATION (POSTS, POLLS & COMMENTS) ================= */}
      {activeTab === "content" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 px-4 py-3 rounded-full bg-input-bg border border-input-border focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition">
            <Search className="w-4 h-4 text-muted shrink-0" />
            <input
              type="text"
              value={postSearch}
              onChange={(e) => setPostSearch(e.target.value)}
              placeholder="Search anonymous posts, polls, or author @username (admin-only safety view)..."
              className="w-full bg-transparent text-sm text-input-text placeholder:text-input-placeholder focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-3">
            {postsList
              .filter((p) => {
                const q = postSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  p.content.toLowerCase().includes(q) ||
                  p.author.username.toLowerCase().includes(q) ||
                  (p.poll?.question || "").toLowerCase().includes(q)
                );
              })
              .map((p) => {
                const isExpanded = expandedPostId === p.id;
                const isConfirmDel = confirmDeletePostId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`p-5 rounded-[16px] border flex flex-col gap-3 ${
                      p.isHidden
                        ? "bg-coral/5 border-coral/30"
                        : "bg-soft/25 border-border"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-semibold text-primary">
                          Author: @{p.author.username}
                        </span>
                        <span className="text-muted">({p.author.displayName})</span>
                        {p.isHidden && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-coral/15 text-coral">
                            HIDDEN
                          </span>
                        )}
                        {p.reportsCount > 0 && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-coral/15 text-coral">
                            {p.reportsCount} report{p.reportsCount === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted">
                        {formatRelativeTime(p.createdAt)} • {p.commentsCount} comments
                      </span>
                    </div>

                    <p className="text-sm text-text whitespace-pre-wrap leading-relaxed">
                      {p.content}
                    </p>

                    {p.poll && (
                      <div className="p-3 rounded-xl bg-bg/60 border border-border text-xs space-y-1">
                        <p className="font-semibold text-text">Poll: {p.poll.question}</p>
                        <div className="flex flex-wrap gap-2 text-muted">
                          {p.poll.options.map((o: any) => (
                            <span key={o.id}>
                              • {o.text} ({o.votes})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                      <button
                        type="button"
                        onClick={() => setExpandedPostId(isExpanded ? null : p.id)}
                        className="text-xs text-muted hover:text-primary flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          {isExpanded ? "Hide" : "Inspect"} Comments ({p.comments.length})
                        </span>
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        {p.isHidden ? (
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => handlePostAction("RESTORE_POST", { postId: p.id })}
                            className="px-3 py-1.5 rounded-lg bg-green/10 border border-green/30 text-green text-xs font-medium hover:bg-green/20 disabled:opacity-50 flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => handlePostAction("HIDE_POST", { postId: p.id })}
                            className="px-3 py-1.5 rounded-lg bg-soft border border-border text-text text-xs font-medium hover:border-coral disabled:opacity-50 flex items-center gap-1"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Hide</span>
                          </button>
                        )}

                        {isConfirmDel ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => handlePostAction("DELETE_POST", { postId: p.id })}
                              className="px-3 py-1.5 rounded-lg bg-coral text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePostId(null)}
                              className="px-2 py-1.5 text-xs text-muted hover:text-text"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => setConfirmDeletePostId(p.id)}
                            className="px-3 py-1.5 rounded-lg bg-coral text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="space-y-2 pt-2">
                        {p.comments.length === 0 ? (
                          <p className="text-xs text-muted italic">No comments on this post.</p>
                        ) : (
                          p.comments.map((c: any) => (
                            <div
                              key={c.id}
                              className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                c.isHidden
                                  ? "bg-coral/5 border-coral/30"
                                  : "bg-bg/70 border-border"
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-text">@{c.author.username}</span>
                                {c.isHidden && (
                                  <span className="ml-2 text-[10px] text-coral font-semibold">HIDDEN</span>
                                )}
                                <p className="text-muted mt-0.5 whitespace-pre-wrap">{c.content}</p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {c.isHidden ? (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() =>
                                      handlePostAction("RESTORE_COMMENT", { commentId: c.id })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-green/10 text-green hover:bg-green/20"
                                  >
                                    Restore
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() =>
                                      handlePostAction("HIDE_COMMENT", { commentId: c.id })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-soft border border-border text-text hover:border-coral"
                                  >
                                    Hide
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() =>
                                    handlePostAction("DELETE_COMMENT", { commentId: c.id })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-coral text-white hover:opacity-90"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            {postsList.length === 0 && (
              <div className="p-12 text-center text-xs text-muted border border-border rounded-[16px]">
                No campus posts found.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 4: REPORTS ================= */}
      {activeTab === "reports" && (
        <div className="flex flex-col gap-3">
          {reportsList.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              No reports currently queued.
            </div>
          ) : (
            reportsList.map((rep) => {
              const isBusy = busyKey === `rep-${rep.id}`;
              return (
                <div
                  key={rep.id}
                  className="p-5 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-coral">
                        Report Target: {rep.targetType}
                      </span>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          rep.status === "PENDING"
                            ? "bg-coral/10 text-coral"
                            : "bg-soft text-muted"
                        }`}
                      >
                        {rep.status}
                      </span>
                    </div>
                    <span className="text-muted text-[11px]">
                      {formatRelativeTime(rep.createdAt)} by @{rep.reporter.username}
                    </span>
                  </div>
                  <p className="text-xs text-text bg-soft/50 p-3 rounded-[12px]">
                    <strong>Reason:</strong> {rep.reason}
                  </p>
                  {rep.post && (
                    <div className="text-xs text-muted bg-bg/60 p-3 rounded-[12px] border border-border space-y-1">
                      <p className="text-primary font-medium">
                        Post Author (admin-only): @{rep.post.author?.username || "unknown"}
                      </p>
                      <p className="italic">&quot;{rep.post.content}&quot;</p>
                    </div>
                  )}
                  {rep.status === "PENDING" && (
                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <button
                        onClick={() => handleReportAction(rep.id, "DISMISS")}
                        disabled={isBusy}
                        className="px-3.5 py-1.5 rounded-lg bg-soft border border-border text-xs font-medium hover:bg-border disabled:opacity-50 transition"
                      >
                        Dismiss
                      </button>
                      {rep.postId && (
                        <>
                          <button
                            onClick={() => handleReportAction(rep.id, "HIDE_POST")}
                            disabled={isBusy}
                            className="px-3.5 py-1.5 rounded-lg bg-soft border border-coral/40 text-coral text-xs font-medium hover:bg-coral/10 disabled:opacity-50 transition"
                          >
                            Hide Post
                          </button>
                          <button
                            onClick={() => handleReportAction(rep.id, "DELETE_POST")}
                            disabled={isBusy}
                            className="px-3.5 py-1.5 rounded-lg bg-coral text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 transition"
                          >
                            Delete Post
                          </button>
                          <button
                            onClick={() => handleReportAction(rep.id, "SUSPEND_AUTHOR")}
                            disabled={isBusy}
                            className="px-3.5 py-1.5 rounded-lg bg-coral text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition"
                          >
                            Hide &amp; Suspend Author
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ================= TAB 5: INVITATIONS ================= */}
      {activeTab === "invites" && (
        <div className="flex flex-col gap-6">
          <form
            onSubmit={handleGenerateInvites}
            className="p-5 rounded-[16px] bg-soft/30 border border-border flex flex-col sm:flex-row items-end gap-3"
          >
            <div className="flex-1 w-full">
              <label className="text-xs font-medium text-muted block mb-1.5">
                Batch Distribution Note
              </label>
              <input
                type="text"
                maxLength={100}
                value={newInviteNote}
                onChange={(e) => setNewInviteNote(e.target.value)}
                className="w-full bg-input-bg border border-input-border rounded-[14px] px-3.5 py-2.5 text-xs text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
            </div>
            <div className="w-28">
              <label className="text-xs font-medium text-muted block mb-1.5">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={newInviteCount}
                onChange={(e) => setNewInviteCount(Number(e.target.value))}
                className="w-full bg-input-bg border border-input-border rounded-[14px] px-3.5 py-2.5 text-xs text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
            </div>
            <button
              type="submit"
              disabled={busyKey === "gen-invites"}
              className="h-10 px-5 rounded-full bg-primary text-on-primary font-medium text-xs hover:opacity-95 disabled:opacity-50 transition shrink-0"
            >
              {busyKey === "gen-invites" ? "Generating..." : "Generate Codes"}
            </button>
          </form>

          {generatedCodes.length > 0 && (
            <div className="p-4 rounded-[14px] bg-primary/10 border border-primary/20 flex flex-col gap-2">
              <span className="text-xs font-medium text-primary">Newly Generated Codes:</span>
              <div className="flex flex-wrap gap-2">
                {generatedCodes.map((code) => (
                  <span
                    key={code}
                    className="text-xs px-3 py-1 rounded-full bg-bg border border-border text-text select-all font-medium"
                  >
                    {code}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="border border-border rounded-[16px] overflow-hidden divide-y divide-border">
            {invitesList.map((inv) => (
              <div
                key={inv.id}
                className="p-3.5 bg-soft/10 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-medium text-primary tracking-wider">
                    {inv.code}
                  </span>
                  <span className="text-muted truncate">{inv.note}</span>
                </div>
                <div className="flex items-center gap-2">
                  {inv.isUsed ? (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-soft text-muted">
                      Redeemed by @{inv.usedByUsername || "student"}
                    </span>
                  ) : inv.isRevoked ? (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-coral/10 text-coral">
                      Revoked
                    </span>
                  ) : (
                    <button
                      onClick={() => handleRevokeInvite(inv.id)}
                      disabled={busyKey === `inv-${inv.id}`}
                      className="text-xs text-coral hover:underline disabled:opacity-50"
                    >
                      {busyKey === `inv-${inv.id}` ? "Revoking..." : "Revoke"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= TAB 6: AUDIT LOGS ================= */}
      {activeTab === "audit" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 px-4 py-3 rounded-full bg-input-bg border border-input-border focus-within:border-primary transition">
            <Search className="w-4 h-4 text-muted shrink-0" />
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter audit logs by action or reason..."
              className="w-full bg-transparent text-sm text-input-text placeholder:text-input-placeholder focus:outline-none"
            />
          </div>

          <div className="border border-border rounded-[16px] overflow-hidden divide-y divide-border">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted">
                No audit log entries recorded yet.
              </div>
            ) : (
              auditLogs
                .filter((log) => {
                  const q = auditSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    log.action.toLowerCase().includes(q) ||
                    log.reason.toLowerCase().includes(q) ||
                    log.admin.username.toLowerCase().includes(q)
                  );
                })
                .map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 bg-soft/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-primary mr-2">
                        [{log.action}]
                      </span>
                      <span className="text-text">{log.reason}</span>
                    </div>
                    <span className="text-[11px] text-muted">
                      {formatRelativeTime(log.createdAt)} by @{log.admin.username}
                    </span>
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
