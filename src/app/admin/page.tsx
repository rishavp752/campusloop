"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatRelativeTime } from "@/lib/utils";
import {
  ShieldAlert,
  Search,
  CheckCircle2,
  Lock,
} from "lucide-react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"overview" | "users" | "invites" | "reports" | "audit">("overview");

  // Overview stats
  const [stats, setStats] = useState<any>(null);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);

  // Users data
  const [usersList, setUsersList] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState("");

  // Invites data
  const [invitesList, setInvitesList] = useState<any[]>([]);
  const [newInviteCount, setNewInviteCount] = useState(5);
  const [newInviteNote, setNewInviteNote] = useState("Multi-Campus Batch Distribution");
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([]);

  // Reports data
  const [reportsList, setReportsList] = useState<any[]>([]);

  // Audit logs data
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/admin/stats");
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setRecentLogs(data.recentLogs);
      }
    } catch (e) {
      console.error("Stats error:", e);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const data = await res.json();
        setUsersList(data.users);
      }
    } catch (e) {
      console.error("Users error:", e);
    }
  };

  const fetchInvites = async () => {
    try {
      const res = await fetch("/api/admin/invitations");
      if (res.ok) {
        const data = await res.json();
        setInvitesList(data.invitations);
      }
    } catch (e) {
      console.error("Invites error:", e);
    }
  };

  const fetchReports = async () => {
    try {
      const res = await fetch("/api/admin/reports");
      if (res.ok) {
        const data = await res.json();
        setReportsList(data.reports);
      }
    } catch (e) {
      console.error("Reports error:", e);
    }
  };

  const fetchAudit = async () => {
    try {
      const res = await fetch("/api/admin/moderation");
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs);
      }
    } catch (e) {
      console.error("Audit error:", e);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    Promise.all([fetchStats(), fetchUsers(), fetchInvites(), fetchReports(), fetchAudit()]).finally(() => {
      setIsLoading(false);
    });
  }, []);

  const handleUserAction = async (userId: string, action: "SUSPEND" | "ACTIVATE") => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action, reason: `Admin ${action.toLowerCase()}ed user` }),
      });
      if (res.ok) {
        setActionSuccess(`User account status updated to ${action}`);
        fetchUsers();
        fetchAudit();
        setTimeout(() => setActionSuccess(null), 3000);
      }
    } catch (e) {
      console.error("User action error:", e);
    }
  };

  const handleGenerateInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: newInviteCount, note: newInviteNote }),
      });
      const data = await res.json();
      if (res.ok) {
        setGeneratedCodes(data.codes);
        setActionSuccess(`Generated ${data.codes.length} new CampusLoop invitation codes!`);
        fetchInvites();
        fetchStats();
      }
    } catch (e) {
      console.error("Generate invites error:", e);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    try {
      const res = await fetch("/api/admin/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REVOKE", inviteId }),
      });
      if (res.ok) {
        fetchInvites();
        fetchStats();
      }
    } catch (e) {
      console.error("Revoke error:", e);
    }
  };

  const handleReportAction = async (reportId: string, action: "HIDE_POST" | "DISMISS") => {
    try {
      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, action }),
      });
      if (res.ok) {
        setActionSuccess("Moderation action executed and logged.");
        fetchReports();
        fetchAudit();
        fetchStats();
        setTimeout(() => setActionSuccess(null), 3000);
      }
    } catch (e) {
      console.error("Report action error:", e);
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
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-border">
        <div>
          <span className="eyebrow text-muted block mb-1">
            Campus Moderation
          </span>
          <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
            Moderator & <span className="font-semibold">steward.</span>
          </h1>
          <p className="text-sm text-muted mt-1">
            Invitations, account safety, reported discussions and audit trail.
          </p>
        </div>

        {/* Global Admin Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-full bg-soft/50 border border-border">
          {[
            { id: "overview", label: "Overview" },
            { id: "users", label: `Users (${usersList.length})` },
            { id: "invites", label: `Invites (${invitesList.length})` },
            { id: "reports", label: `Reports (${reportsList.filter((r) => r.status === "PENDING").length})` },
            { id: "audit", label: "Audit" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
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

      {actionSuccess && (
        <div className="p-3.5 rounded-[14px] bg-primary/10 border border-primary/20 flex items-center gap-2.5 text-xs text-primary">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-green" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* ================= TAB 1: OVERVIEW ================= */}
      {activeTab === "overview" && stats && (
        <div className="flex flex-col gap-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Students</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-text">
                {stats.totalUsers}
              </span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Posts</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-text">
                {stats.totalPosts}
              </span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Flags Cast</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-green">
                {stats.totalVotes}
              </span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Admirers</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-coral">
                {stats.totalSecretLovers}
              </span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Reports</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-coral">
                {stats.pendingReports}
              </span>
            </div>
            <div className="p-4 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-1">
              <span className="text-xs text-muted">Invites</span>
              <span className="font-sora font-light text-2xl md:text-3xl text-primary">
                {stats.activeInvites}
              </span>
            </div>
          </div>

          {/* Recent Audit Snippet */}
          <div className="flex flex-col gap-3">
            <h2 className="font-sora font-semibold text-base text-text">
              Recent Moderation Actions
            </h2>
            <div className="border border-border rounded-[16px] overflow-hidden divide-y divide-border">
              {recentLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted">No recent moderation actions recorded.</div>
              ) : (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 bg-soft/10 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-primary font-semibold">
                        {log.action}
                      </span>
                      <span className="text-muted">• {log.reason}</span>
                    </div>
                    <span className="text-[11px] text-muted">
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
              placeholder="Search students by name, username, department..."
              className="w-full bg-transparent text-sm text-input-text placeholder:text-input-placeholder focus:outline-none"
            />
          </div>

          <div className="border border-border rounded-[16px] overflow-hidden divide-y divide-border">
            {usersList
              .filter(
                (u) =>
                  u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
                  u.profile?.displayName?.toLowerCase().includes(userSearch.toLowerCase())
              )
              .map((u) => (
                <div
                  key={u.id}
                  className="p-4 bg-soft/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={u.profile?.displayName || u.username}
                      username={u.username}
                      src={u.profile?.avatarUrl}
                      size="md"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/u/${u.username}`}
                          className="font-medium text-sm text-text hover:text-primary transition"
                        >
                          {u.profile?.displayName || u.username}
                        </Link>
                        <span className="text-xs text-muted">@{u.username}</span>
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
                      <p className="text-xs text-muted mt-0.5">
                        {u.profile?.department} • Joined {formatRelativeTime(u.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {u.status === "ACTIVE" ? (
                      <button
                        onClick={() => handleUserAction(u.id, "SUSPEND")}
                        className="px-3.5 py-1.5 rounded-full bg-coral/10 border border-coral/30 text-coral text-xs font-medium hover:bg-coral/20 transition"
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        onClick={() => handleUserAction(u.id, "ACTIVATE")}
                        className="px-3.5 py-1.5 rounded-full bg-green/10 border border-green/30 text-green text-xs font-medium hover:bg-green/20 transition"
                      >
                        Reactivate
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ================= TAB 3: INVITATIONS ================= */}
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
                max={50}
                value={newInviteCount}
                onChange={(e) => setNewInviteCount(Number(e.target.value))}
                className="w-full bg-input-bg border border-input-border rounded-[14px] px-3.5 py-2.5 text-xs text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-5 rounded-full bg-primary text-on-primary font-medium text-xs hover:opacity-95 transition shrink-0"
            >
              Generate Codes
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
                className="p-3.5 bg-soft/10 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="font-medium text-primary tracking-wider">
                    {inv.code}
                  </span>
                  <span className="text-muted">{inv.note}</span>
                </div>
                <div className="flex items-center gap-2">
                  {inv.isUsed ? (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-soft text-muted">
                      Redeemed by @{inv.usedBy?.username}
                    </span>
                  ) : inv.isRevoked ? (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-coral/10 text-coral">
                      Revoked
                    </span>
                  ) : (
                    <button
                      onClick={() => handleRevokeInvite(inv.id)}
                      className="text-xs text-coral hover:underline"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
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
            reportsList.map((rep) => (
              <div
                key={rep.id}
                className="p-5 rounded-[16px] bg-soft/30 border border-border flex flex-col gap-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-coral">
                    Report Target: {rep.targetType}
                  </span>
                  <span className="text-muted text-[11px]">
                    {formatRelativeTime(rep.createdAt)} by @{rep.reporter.username}
                  </span>
                </div>
                <p className="text-xs text-text bg-soft/50 p-3 rounded-[12px]">
                  <strong>Reason:</strong> {rep.reason}
                </p>
                {rep.post && (
                  <p className="text-xs text-muted italic">
                    Post Content: &quot;{rep.post.content}&quot;
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => handleReportAction(rep.id, "DISMISS")}
                    className="px-3.5 py-1.5 rounded-full bg-soft text-xs font-medium hover:bg-border transition"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={() => handleReportAction(rep.id, "HIDE_POST")}
                    className="px-3.5 py-1.5 rounded-full bg-coral text-white text-xs font-medium hover:opacity-90 transition"
                  >
                    Hide & Action
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ================= TAB 5: AUDIT LOGS ================= */}
      {activeTab === "audit" && (
        <div className="border border-border rounded-[16px] overflow-hidden divide-y divide-border">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3.5 bg-soft/10 flex items-center justify-between text-xs"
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
          ))}
        </div>
      )}
    </div>
  );
}
