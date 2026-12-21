"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { formatRelativeTime } from "@/lib/utils";
import Avatar from "@/components/ui/Avatar";
import { getCached, setCached } from "@/lib/fast-cache";
import {
  Users,
  Plus,
  Send,
  ArrowLeft,
  Lock,
  Unlock,
  Pin,
  PinOff,
  Trash2,
  Shield,
  Crown,
  UserPlus,
  UserMinus,
  VolumeX,
  Volume2,
  Clock,
  Settings,
  X,
  Check,
  Search,
  LogOut,
  AlertCircle,
  CheckCircle2,
  Info,
  ArrowRightLeft,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const ACCENT_COLORS = [
  { hex: "#2541F5", label: "Cobalt" },
  { hex: "#059669", label: "Emerald" },
  { hex: "#F43F5E", label: "Coral" },
  { hex: "#7C3AED", label: "Violet" },
  { hex: "#EA580C", label: "Sunset" },
  { hex: "#0891B2", label: "Cyan" },
];

const SLOW_MODES = [
  { value: 0, label: "Off" },
  { value: 10, label: "10s" },
  { value: 30, label: "30s" },
  { value: 60, label: "60s" },
];

interface GroupListItem {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  ownerId: string;
  myRole: "OWNER" | "ADMIN" | "MEMBER";
  isMuted: boolean;
  allowMembersInvite: boolean;
  onlyAdminsMessage: boolean;
  slowModeSeconds: number;
  membersCount: number;
  pendingInvitesCount: number;
  lastMessage: {
    content: string;
    isSystem: boolean;
    senderName: string;
    createdAt: string;
  } | null;
  updatedAt: string;
}

interface InvitationItem {
  id: string;
  groupId: string;
  groupName: string;
  groupDescription: string;
  accentColor: string;
  onlyAdminsMessage: boolean;
  membersCount: number;
  inviter: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  createdAt: string;
}

interface GroupDetailData {
  group: {
    id: string;
    name: string;
    description: string;
    accentColor: string;
    ownerId: string;
    allowMembersInvite: boolean;
    onlyAdminsMessage: boolean;
    slowModeSeconds: number;
    pinnedMessageId: string | null;
    pinnedMessage: {
      id: string;
      content: string;
      senderName: string;
      createdAt: string;
    } | null;
    myRole: "OWNER" | "ADMIN" | "MEMBER";
    myMuted: boolean;
    myLastMessageAt: string | null;
    createdAt: string;
  };
  members: Array<{
    id: string;
    userId: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    college: string;
    role: "OWNER" | "ADMIN" | "MEMBER";
    isMuted: boolean;
    isOnline: boolean;
    joinedAt: string;
  }>;
  invitations: Array<{
    id: string;
    inviteeId: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    inviterUsername: string;
    createdAt: string;
  }>;
  messages: Array<{
    id: string;
    content: string;
    isSystem: boolean;
    createdAt: string;
    isMine: boolean;
    sender: {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      role: "OWNER" | "ADMIN" | "MEMBER";
    };
  }>;
}

interface SearchUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  college: string;
  department: string;
}

function getGroupInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return (name.trim().slice(0, 2) || "GP").toUpperCase();
}

function RoleBadge({ role }: { role: "OWNER" | "ADMIN" | "MEMBER" }) {
  if (role === "OWNER") {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
        <Crown className="w-2.5 h-2.5" />
        Owner
      </span>
    );
  }
  if (role === "ADMIN") {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-primary/15 text-primary">
        <Shield className="w-2.5 h-2.5" />
        Admin
      </span>
    );
  }
  return null;
}

function GroupsContent() {
  const { user, isLoading: authLoading, refreshUser } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialTab = searchParams.get("tab") === "invites" ? "invites" : "groups";
  const initialGroupId = searchParams.get("id");

  const [tab, setTab] = useState<"groups" | "invites">(initialTab);
  const [groups, setGroups] = useState<GroupListItem[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(initialGroupId);
  const [detail, setDetail] = useState<GroupDetailData | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [newMessage, setNewMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [slowModeRemaining, setSlowModeRemaining] = useState(0);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);

  // Info & Controls drawer
  const [showInfo, setShowInfo] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editColor, setEditColor] = useState(ACCENT_COLORS[0].hex);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmTransferId, setConfirmTransferId] = useState<string | null>(null);
  const [busyActionKey, setBusyActionKey] = useState<string | null>(null);

  // Add/Invite inside drawer
  const [inviteSearch, setInviteSearch] = useState("");
  const [inviteResults, setInviteResults] = useState<SearchUser[]>([]);
  const [isSearchingInvite, setIsSearchingInvite] = useState(false);

  // Create Group Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [createColor, setCreateColor] = useState(ACCENT_COLORS[0].hex);
  const [createAllowMembersInvite, setCreateAllowMembersInvite] = useState(false);
  const [createOnlyAdminsMessage, setCreateOnlyAdminsMessage] = useState(false);
  const [createSlowMode, setCreateSlowMode] = useState(0);
  const [createUserQuery, setCreateUserQuery] = useState("");
  const [createUserResults, setCreateUserResults] = useState<SearchUser[]>([]);
  const [selectedInvitees, setSelectedInvitees] = useState<SearchUser[]>([]);
  const [isCreating, setIsCreating] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastScrollRef = useRef<{ groupId: string | null; count: number }>({
    groupId: null,
    count: 0,
  });

  const flashSuccess = useCallback((msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => {
      setSuccessMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const fetchGroupsList = useCallback(async () => {
    const cacheKey = "groups:list";
    const cached = getCached<{ groups: any[]; invitations: any[] }>(cacheKey, true);
    if (cached) {
      setGroups(cached.data.groups);
      setInvitations(cached.data.invitations);
      setIsLoadingList(false);
    }
    try {
      const res = await fetch("/api/groups", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        const nextGroups = data.groups || [];
        const nextInvites = data.invitations || [];
        setGroups(nextGroups);
        setInvitations(nextInvites);
        setCached(cacheKey, { groups: nextGroups, invitations: nextInvites }, 30_000);
      }
    } catch {
      // ignore transient network errors during poll
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  const fetchGroupDetail = useCallback(
    async (groupId: string, isPoll = false) => {
      if (isPoll && typeof document !== "undefined" && document.hidden) return;
      const cacheKey = `groups:detail:${groupId}`;
      const cached = !isPoll ? getCached<any>(cacheKey, true) : null;
      if (cached) {
        setDetail(cached.data);
        setEditName(cached.data.group.name);
        setEditDesc(cached.data.group.description || "");
        setEditColor(cached.data.group.accentColor || ACCENT_COLORS[0].hex);
        setIsLoadingDetail(false);
      } else if (!isPoll) {
        setIsLoadingDetail(true);
      }
      try {
        const res = await fetch(`/api/groups/${groupId}`, { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setDetail(data);
          setCached(cacheKey, data, 20_000);
          if (!isPoll) {
            setEditName(data.group.name);
            setEditDesc(data.group.description || "");
            setEditColor(data.group.accentColor || ACCENT_COLORS[0].hex);
          }
          const msgCount = Array.isArray(data.messages) ? data.messages.length : 0;
          const prev = lastScrollRef.current;
          if (prev.groupId !== groupId || msgCount > prev.count) {
            lastScrollRef.current = { groupId, count: msgCount };
            setTimeout(() => {
              messagesEndRef.current?.scrollIntoView({
                behavior: prev.groupId === groupId ? "smooth" : "auto",
              });
            }, 60);
          }
        } else if (res.status === 403 || res.status === 404) {
          setDetail(null);
          setActiveGroupId(null);
          setShowInfo(false);
          if (!isPoll) setErrorMsg(data.error || "You no longer have access to this group.");
          fetchGroupsList();
        } else if (!isPoll && !cached) {
          setErrorMsg(data.error || "Failed to load group.");
        }
      } catch {
        if (!isPoll && !cached) setErrorMsg("Network error loading group.");
      } finally {
        if (!isPoll) setIsLoadingDetail(false);
      }
    },
    [fetchGroupsList]
  );

  // Sync URL params
  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "invites") setTab("invites");
    else if (t === "groups") setTab("groups");
    const id = searchParams.get("id");
    if (id) setActiveGroupId(id);
  }, [searchParams]);

  // Initial list load & poll
  useEffect(() => {
    if (!user) return;
    fetchGroupsList();
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchGroupsList();
    }, 10000);
    return () => clearInterval(timer);
  }, [user, fetchGroupsList]);

  // Active group detail load & poll
  useEffect(() => {
    setErrorMsg(null);
    setConfirmDelete(false);
    setConfirmLeave(false);
    setConfirmTransferId(null);
    setInviteSearch("");
    setInviteResults([]);
    if (!activeGroupId || !user) {
      setDetail(null);
      lastScrollRef.current = { groupId: null, count: 0 };
      return;
    }
    fetchGroupDetail(activeGroupId, false);
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchGroupDetail(activeGroupId, true);
    }, 8000);
    return () => clearInterval(timer);
  }, [activeGroupId, user, fetchGroupDetail]);

  // Slow mode countdown timer
  useEffect(() => {
    if (!detail) {
      setSlowModeRemaining(0);
      return;
    }
    const { myRole, slowModeSeconds, myLastMessageAt } = detail.group;
    if (myRole !== "MEMBER" || slowModeSeconds <= 0 || !myLastMessageAt) {
      setSlowModeRemaining(0);
      return;
    }
    const update = () => {
      const elapsed = (Date.now() - new Date(myLastMessageAt).getTime()) / 1000;
      const rem = Math.ceil(slowModeSeconds - elapsed);
      setSlowModeRemaining(rem > 0 ? rem : 0);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [detail]);

  // Search users in Create Group modal
  useEffect(() => {
    if (!showCreateModal || !user) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/groups/users-search?q=${encodeURIComponent(createUserQuery.trim())}`
        );
        if (res.ok && !cancelled) {
          const data = await res.json().catch(() => ({}));
          setCreateUserResults(data.users || []);
        }
      } catch {
        // ignore
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [showCreateModal, createUserQuery, user]);

  // Search users inside Info drawer invite box
  useEffect(() => {
    if (!showInfo || !detail || !user) return;
    let cancelled = false;
    setIsSearchingInvite(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/groups/users-search?q=${encodeURIComponent(inviteSearch.trim())}`
        );
        if (res.ok && !cancelled) {
          const data = await res.json().catch(() => ({}));
          const memberIds = new Set(detail.members.map((m) => m.userId));
          const pendingIds = new Set(detail.invitations.map((i) => i.inviteeId));
          setInviteResults(
            (data.users || []).filter(
              (u: SearchUser) => !memberIds.has(u.id) && !pendingIds.has(u.id)
            )
          );
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setIsSearchingInvite(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [showInfo, inviteSearch, detail, user]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createName.trim().length < 2 || isCreating) return;
    setErrorMsg(null);
    setIsCreating(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          description: createDesc.trim(),
          accentColor: createColor,
          allowMembersInvite: createAllowMembersInvite,
          onlyAdminsMessage: createOnlyAdminsMessage,
          slowModeSeconds: createSlowMode,
          inviteUserIds: selectedInvitees.map((u) => u.id),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not create group.");
        return;
      }
      setShowCreateModal(false);
      setCreateName("");
      setCreateDesc("");
      setCreateColor(ACCENT_COLORS[0].hex);
      setCreateAllowMembersInvite(false);
      setCreateOnlyAdminsMessage(false);
      setCreateSlowMode(0);
      setCreateUserQuery("");
      setSelectedInvitees([]);
      setTab("groups");
      await fetchGroupsList();
      if (data.groupId) setActiveGroupId(data.groupId);
      flashSuccess(data.message || "Private group created!");
    } catch {
      setErrorMsg("Network error creating group.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleRespondInvite = async (inviteId: string, action: "ACCEPT" | "DECLINE") => {
    if (respondingInviteId) return;
    setErrorMsg(null);
    setRespondingInviteId(inviteId);
    try {
      const res = await fetch(`/api/groups/invitations/${inviteId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not respond to invitation.");
        return;
      }
      await Promise.all([fetchGroupsList(), refreshUser()]);
      if (action === "ACCEPT" && data.groupId) {
        setTab("groups");
        setActiveGroupId(data.groupId);
      }
      flashSuccess(data.message || (action === "ACCEPT" ? "Joined group!" : "Invitation ignored."));
    } catch {
      setErrorMsg("Network error responding to invitation.");
    } finally {
      setRespondingInviteId(null);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !newMessage.trim() || isSending) return;
    if (detail.group.myMuted) return;
    if (detail.group.onlyAdminsMessage && detail.group.myRole === "MEMBER") return;
    if (slowModeRemaining > 0) return;

    setErrorMsg(null);
    setIsSending(true);
    try {
      const res = await fetch(`/api/groups/${detail.group.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newMessage.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not send message.");
        if (typeof data.retryAfterSec === "number") {
          setSlowModeRemaining(data.retryAfterSec);
        }
        return;
      }
      setNewMessage("");
      await fetchGroupDetail(detail.group.id, true);
      fetchGroupsList();
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch {
      setErrorMsg("Network error sending message.");
    } finally {
      setIsSending(false);
    }
  };

  const handlePatchSettings = async (patch: Record<string, unknown>, note?: string) => {
    if (!detail || isSavingSettings) return;
    setErrorMsg(null);
    setIsSavingSettings(true);
    try {
      const res = await fetch(`/api/groups/${detail.group.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not update settings.");
        return;
      }
      await Promise.all([fetchGroupDetail(detail.group.id, false), fetchGroupsList()]);
      flashSuccess(note || "Group settings updated.");
    } catch {
      setErrorMsg("Network error updating settings.");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!detail || busyActionKey) return;
    setBusyActionKey(`del-${messageId}`);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/groups/${detail.group.id}/messages/${messageId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not delete message.");
        return;
      }
      await fetchGroupDetail(detail.group.id, true);
      fetchGroupsList();
    } catch {
      setErrorMsg("Network error deleting message.");
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleInviteFriend = async (target: SearchUser) => {
    if (!detail || busyActionKey) return;
    setBusyActionKey(`inv-${target.id}`);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/groups/${detail.group.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: [target.id] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not send invite.");
        return;
      }
      flashSuccess(`Invite sent to @${target.username}. They join only after accepting.`);
      await Promise.all([fetchGroupDetail(detail.group.id, true), fetchGroupsList()]);
    } catch {
      setErrorMsg("Network error sending invite.");
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (!detail || busyActionKey) return;
    setBusyActionKey(`rev-${inviteId}`);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/groups/${detail.group.id}/invite?inviteId=${encodeURIComponent(inviteId)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not revoke invite.");
        return;
      }
      flashSuccess("Invitation revoked.");
      await Promise.all([fetchGroupDetail(detail.group.id, true), fetchGroupsList()]);
    } catch {
      setErrorMsg("Network error revoking invite.");
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleMemberAction = async (
    action: "PROMOTE" | "DEMOTE" | "MUTE" | "UNMUTE" | "REMOVE" | "TRANSFER_OWNER" | "LEAVE",
    targetUserId?: string
  ) => {
    if (!detail || busyActionKey) return;
    setBusyActionKey(`mem-${action}-${targetUserId || "self"}`);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/groups/${detail.group.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, targetUserId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Action failed.");
        return;
      }
      setConfirmTransferId(null);
      setConfirmLeave(false);
      if (action === "LEAVE") {
        setActiveGroupId(null);
        setDetail(null);
        setShowInfo(false);
      } else {
        await fetchGroupDetail(detail.group.id, false);
      }
      await fetchGroupsList();
      flashSuccess(data.message || "Updated.");
    } catch {
      setErrorMsg("Network error updating member.");
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleDeleteGroup = async () => {
    if (!detail || busyActionKey) return;
    setBusyActionKey("delete-group");
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/groups/${detail.group.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not delete group.");
        return;
      }
      setConfirmDelete(false);
      setShowInfo(false);
      setActiveGroupId(null);
      setDetail(null);
      await fetchGroupsList();
      flashSuccess("Group deleted.");
    } catch {
      setErrorMsg("Network error deleting group.");
    } finally {
      setBusyActionKey(null);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-16 text-center text-sm text-muted">
        Loading private groups...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-6 py-20 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <Users className="w-6 h-6" />
        </div>
        <h1 className="font-sora text-2xl font-semibold text-text">Private Groups</h1>
        <p className="text-sm text-muted">
          Create invite-only groups with full Telegram-style admin controls. Sign in to view your groups and invitations.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="px-5 py-2.5 rounded-xl hairline text-sm font-medium text-text hover:bg-soft transition-colors"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  const isPrivileged = detail?.group.myRole === "OWNER" || detail?.group.myRole === "ADMIN";
  const isOwner = detail?.group.myRole === "OWNER";
  const canInvite = Boolean(detail && (isPrivileged || detail.group.allowMembersInvite));
  const composerBlocked = Boolean(
    detail &&
      (detail.group.myMuted ||
        (detail.group.onlyAdminsMessage && detail.group.myRole === "MEMBER"))
  );

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-10 py-6 md:py-8 flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 hairline-b pb-4">
        <div>
          <span className="eyebrow text-primary block mb-1">INVITE-ONLY · CONSENT FIRST</span>
          <h1 className="font-sora font-light text-2xl md:text-3xl text-text">
            Private Groups
          </h1>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Link
            prefetch={process.env.NODE_ENV === "production"}
            href="/messages"
            className="px-3.5 py-2 rounded-xl hairline text-xs font-medium text-muted hover:text-text hover:bg-soft transition-colors"
          >
            Direct Messages
          </Link>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Group</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback Banners */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-coral/10 border border-coral/30 text-coral text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-coral/80 hover:text-coral font-medium shrink-0 px-2"
          >
            Dismiss
          </button>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="font-medium shrink-0 px-2 opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Two-Pane WhatsApp + Telegram Container */}
      <div className="hairline rounded-2xl bg-surface-elevated/40 overflow-hidden flex h-[calc(100vh-225px)] min-h-[540px] shadow-sm relative">
        {/* LEFT SIDEBAR: My Groups / Invites */}
        <div
          className={`w-full md:w-[320px] shrink-0 hairline-r flex flex-col bg-surface-elevated/40 ${
            activeGroupId ? "hidden md:flex" : "flex"
          }`}
        >
          {/* Tabs */}
          <div className="flex hairline-b px-3 pt-2 gap-4">
            <button
              type="button"
              onClick={() => setTab("groups")}
              className={`relative pb-2.5 px-1 text-xs font-semibold transition-colors ${
                tab === "groups" ? "text-text" : "text-muted hover:text-text"
              }`}
            >
              My Groups ({groups.length})
              {tab === "groups" && (
                <motion.div
                  layoutId="groups-sidebar-tab"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  className="absolute bottom-0 inset-x-0 h-[2px] bg-primary rounded-full"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("invites")}
              className={`relative pb-2.5 px-1 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                tab === "invites" ? "text-text" : "text-muted hover:text-text"
              }`}
            >
              <span>Invites</span>
              {invitations.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-coral text-white text-[10px] font-mono tabular-nums">
                  {invitations.length}
                </span>
              )}
              {tab === "invites" && (
                <motion.div
                  layoutId="groups-sidebar-tab"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  className="absolute bottom-0 inset-x-0 h-[2px] bg-primary rounded-full"
                />
              )}
            </button>
          </div>

          {/* List Body */}
          <div className="flex-1 overflow-y-auto divide-y divide-border/60">
            {isLoadingList ? (
              <div className="p-8 text-center text-xs text-muted">Loading...</div>
            ) : tab === "invites" ? (
              invitations.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted space-y-2">
                  <Lock className="w-6 h-6 mx-auto text-muted/60 stroke-[1.5]" />
                  <p>No pending invitations right now.</p>
                  <p className="text-[11px] opacity-80">
                    Nobody can add you to a group without your permission.
                  </p>
                </div>
              ) : (
                invitations.map((inv) => (
                  <div key={inv.id} className="p-4 space-y-3 bg-surface-elevated/60">
                    <div className="flex items-start gap-3">
                      <div
                        className="w-10 h-10 rounded-xl text-white font-display font-bold text-xs flex items-center justify-center shrink-0"
                        style={{ backgroundColor: inv.accentColor }}
                      >
                        {getGroupInitials(inv.groupName)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-sora font-semibold text-xs text-text truncate">
                            {inv.groupName}
                          </h3>
                          {inv.onlyAdminsMessage && (
                            <Lock className="w-3 h-3 text-muted shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-muted mt-0.5">
                          Invited by <span className="text-text font-medium">@{inv.inviter.username}</span>
                        </p>
                        {inv.groupDescription && (
                          <p className="text-[11px] text-muted/90 line-clamp-2 mt-1">
                            {inv.groupDescription}
                          </p>
                        )}
                        <p className="text-[10px] text-muted mt-1">
                          {inv.membersCount} member{inv.membersCount === 1 ? "" : "s"} · {formatRelativeTime(inv.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={respondingInviteId === inv.id}
                        onClick={() => handleRespondInvite(inv.id, "ACCEPT")}
                        className="flex-1 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover disabled:opacity-50 transition-colors"
                      >
                        {respondingInviteId === inv.id ? "..." : "Accept & Join"}
                      </button>
                      <button
                        type="button"
                        disabled={respondingInviteId === inv.id}
                        onClick={() => handleRespondInvite(inv.id, "DECLINE")}
                        className="flex-1 py-1.5 rounded-lg hairline text-xs font-medium text-muted hover:text-coral hover:bg-coral/5 disabled:opacity-50 transition-colors"
                      >
                        Ignore
                      </button>
                    </div>
                  </div>
                ))
              )
            ) : groups.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted space-y-3">
                <Users className="w-7 h-7 mx-auto text-muted/60 stroke-[1.5]" />
                <p>You haven&apos;t joined any private groups yet.</p>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create your first group
                </button>
              </div>
            ) : (
              groups.map((g) => {
                const selected = activeGroupId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setActiveGroupId(g.id);
                      setShowInfo(false);
                      router.replace(`/groups?id=${g.id}`, { scroll: false });
                    }}
                    className={`w-full p-3.5 flex items-start gap-3 text-left transition-all ${
                      selected
                        ? "bg-primary/10 border-l-[3px] border-primary"
                        : "hover:bg-soft/40 border-l-[3px] border-transparent"
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-xl text-white font-display font-bold text-xs flex items-center justify-center shrink-0"
                      style={{ backgroundColor: g.accentColor }}
                    >
                      {getGroupInitials(g.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-sora font-semibold text-xs text-text truncate flex items-center gap-1">
                          {g.name}
                          {g.onlyAdminsMessage && (
                            <Lock className="w-3 h-3 text-muted shrink-0" />
                          )}
                        </span>
                        <span className="text-[10px] text-muted tabular-nums shrink-0">
                          {g.lastMessage ? formatRelativeTime(g.lastMessage.createdAt) : ""}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted truncate mt-0.5">
                        {g.lastMessage
                          ? g.lastMessage.isSystem
                            ? g.lastMessage.content
                            : `${g.lastMessage.senderName}: ${g.lastMessage.content}`
                          : "No messages yet"}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-muted">
                          {g.membersCount} member{g.membersCount === 1 ? "" : "s"}
                        </span>
                        <RoleBadge role={g.myRole} />
                        {g.isMuted && (
                          <span className="text-[10px] text-coral flex items-center gap-0.5">
                            <VolumeX className="w-2.5 h-2.5" />
                            Muted
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* CENTER PANE: GROUP CHAT */}
        <div
          className={`flex-1 flex flex-col bg-surface-elevated min-w-0 relative overflow-hidden ${
            !activeGroupId ? "hidden md:flex items-center justify-center" : "flex"
          }`}
        >
          {!activeGroupId ? (
            <div className="text-center p-8 text-muted space-y-2 max-w-xs">
              <Users className="w-9 h-9 text-muted/50 mx-auto stroke-[1.4]" />
              <p className="font-sora text-sm text-text">Select a private group</p>
              <p className="text-xs leading-relaxed">
                Create a group and invite friends — they join only after accepting. Full Telegram-style controls included.
              </p>
            </div>
          ) : isLoadingDetail && !detail ? (
            <div className="m-auto text-xs text-muted">Loading group chat...</div>
          ) : detail ? (
            <>
              {/* Chat Header */}
              <div className="hairline-b px-4 py-3 flex items-center justify-between gap-3 bg-surface-elevated/80 backdrop-blur-sm z-10">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGroupId(null);
                      setShowInfo(false);
                      router.replace("/groups", { scroll: false });
                    }}
                    className="md:hidden p-1.5 text-muted hover:text-text"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div
                    className="w-9 h-9 rounded-xl text-white font-display font-bold text-xs flex items-center justify-center shrink-0"
                    style={{ backgroundColor: detail.group.accentColor }}
                  >
                    {getGroupInitials(detail.group.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="font-sora font-semibold text-sm text-text truncate">
                        {detail.group.name}
                      </h2>
                      {detail.group.onlyAdminsMessage && (
                        <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-muted truncate">
                      {detail.members.length} member{detail.members.length === 1 ? "" : "s"}
                      {detail.group.slowModeSeconds > 0
                        ? ` · Slow mode ${detail.group.slowModeSeconds}s`
                        : ""}
                      {detail.group.onlyAdminsMessage ? " · Admins only" : ""}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowInfo((v) => !v);
                    setEditName(detail.group.name);
                    setEditDesc(detail.group.description || "");
                    setEditColor(detail.group.accentColor);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
                    showInfo
                      ? "bg-primary text-on-primary"
                      : "hairline text-text hover:bg-soft"
                  }`}
                >
                  {isPrivileged ? <Settings className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{isPrivileged ? "Controls" : "Info"}</span>
                </button>
              </div>

              {/* Pinned Message Bar (Telegram style) */}
              {detail.group.pinnedMessage && (
                <div className="hairline-b px-4 py-2 bg-primary/5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Pin className="w-3.5 h-3.5 text-primary shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold text-primary uppercase tracking-wider mr-1.5">
                        Pinned · {detail.group.pinnedMessage.senderName}
                      </span>
                      <p className="text-xs text-text truncate">
                        {detail.group.pinnedMessage.content}
                      </p>
                    </div>
                  </div>
                  {isPrivileged && (
                    <button
                      type="button"
                      onClick={() => handlePatchSettings({ pinnedMessageId: null }, "Message unpinned.")}
                      className="text-muted hover:text-coral p-1 shrink-0"
                      title="Unpin message"
                    >
                      <PinOff className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Messages Body */}
              <div className="flex-1 p-4 md:p-5 overflow-y-auto space-y-3">
                {detail.messages.map((m) => {
                  if (m.isSystem) {
                    return (
                      <div key={m.id} className="flex justify-center my-1.5">
                        <span className="px-3 py-1 rounded-full bg-soft/70 text-[11px] text-muted text-center max-w-[90%]">
                          {m.content}
                        </span>
                      </div>
                    );
                  }

                  const canDeleteMsg =
                    isOwner ||
                    m.isMine ||
                    (detail.group.myRole === "ADMIN" && m.sender.role === "MEMBER");
                  const isPinned = detail.group.pinnedMessageId === m.id;

                  return (
                    <div
                      key={m.id}
                      className={`group flex flex-col ${m.isMine ? "items-end" : "items-start"}`}
                    >
                      {!m.isMine && (
                        <div className="flex items-center gap-1.5 mb-1 px-1">
                          <span className="text-[11px] font-semibold text-text">
                            {m.sender.displayName}
                          </span>
                          <RoleBadge role={m.sender.role} />
                        </div>
                      )}

                      <div
                        className={`flex items-end gap-1.5 max-w-[85%] ${
                          m.isMine ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        <div
                          className={`px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            m.isMine
                              ? "bg-primary text-on-primary rounded-2xl rounded-br-sm shadow-sm"
                              : "bg-surface-elevated hairline text-text rounded-2xl rounded-bl-sm shadow-sm"
                          }`}
                        >
                          {m.content}
                        </div>

                        {(isPrivileged || canDeleteMsg) && (
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity pb-1">
                            {isPrivileged && (
                              <button
                                type="button"
                                onClick={() =>
                                  handlePatchSettings(
                                    { pinnedMessageId: isPinned ? null : m.id },
                                    isPinned ? "Message unpinned." : "Message pinned!"
                                  )
                                }
                                title={isPinned ? "Unpin message" : "Pin message"}
                                className={`p-1 rounded hover:bg-soft transition-colors ${
                                  isPinned ? "text-primary" : "text-muted hover:text-primary"
                                }`}
                              >
                                {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                              </button>
                            )}
                            {canDeleteMsg && (
                              <button
                                type="button"
                                disabled={busyActionKey === `del-${m.id}`}
                                onClick={() => handleDeleteMessage(m.id)}
                                title="Delete message"
                                className="p-1 rounded text-muted hover:text-coral hover:bg-coral/10 transition-colors disabled:opacity-40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <span className="text-[10px] text-muted mt-0.5 px-1 tabular-nums flex items-center gap-1">
                        {isPinned && <Pin className="w-2.5 h-2.5 text-primary" />}
                        {formatRelativeTime(m.createdAt)}
                      </span>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              {detail.group.myMuted ? (
                <div className="hairline-t p-3.5 px-5 text-center text-xs text-coral bg-coral/10 flex items-center justify-center gap-2">
                  <VolumeX className="w-4 h-4 shrink-0" />
                  <span>You are muted in this group and cannot send messages right now.</span>
                </div>
              ) : detail.group.onlyAdminsMessage && detail.group.myRole === "MEMBER" ? (
                <div className="hairline-t p-3.5 px-5 text-center text-xs text-muted bg-soft/40 flex items-center justify-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Announcement mode is on. Only the owner and admins can send messages.</span>
                </div>
              ) : (
                <form
                  onSubmit={handleSendMessage}
                  className="hairline-t p-3 px-4 flex items-center gap-2 bg-surface-elevated/80"
                >
                  <input
                    type="text"
                    maxLength={2000}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    disabled={composerBlocked}
                    placeholder={
                      slowModeRemaining > 0
                        ? `Slow mode · wait ${slowModeRemaining}s...`
                        : "Message group... (private & unfiltered)"
                    }
                    className="flex-1 rounded-full border border-input-border bg-input-bg px-4 py-2.5 text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 transition"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !newMessage.trim() || slowModeRemaining > 0}
                    className="px-3.5 py-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                  >
                    {slowModeRemaining > 0 ? (
                      <span className="tabular-nums">{slowModeRemaining}s</span>
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </form>
              )}
            </>
          ) : null}
        </div>

        {/* RIGHT DRAWER: TELEGRAM-STYLE INFO & CONTROLS */}
        <AnimatePresence>
          {showInfo && detail && (
            <motion.aside
              initial={{ x: "100%", opacity: 0.7 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "100%", opacity: 0.7 }}
              transition={{ type: "spring", stiffness: 420, damping: 38 }}
              className="w-full sm:w-[320px] shrink-0 hairline-l bg-surface-elevated flex flex-col absolute inset-y-0 right-0 lg:static z-20 shadow-xl lg:shadow-none"
            >
              <div className="hairline-b px-4 py-3 flex items-center justify-between">
                <h3 className="font-sora font-semibold text-xs uppercase tracking-wider text-muted">
                  {isPrivileged ? "Group Controls" : "Group Info"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowInfo(false)}
                  className="p-1 rounded-lg text-muted hover:text-text hover:bg-soft"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {/* Identity / Edit Info */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-2xl text-white font-display font-bold text-sm flex items-center justify-center shrink-0"
                      style={{ backgroundColor: detail.group.accentColor }}
                    >
                      {getGroupInitials(detail.group.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-sora font-semibold text-sm text-text truncate">
                        {detail.group.name}
                      </p>
                      <p className="text-[11px] text-muted">
                        Private · {detail.members.length} member{detail.members.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                  {detail.group.description && !isPrivileged && (
                    <p className="text-xs text-muted leading-relaxed">{detail.group.description}</p>
                  )}

                  {isPrivileged && (
                    <div className="space-y-2.5 pt-1">
                      <input
                        type="text"
                        maxLength={60}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Group name"
                        className="w-full rounded-lg border border-input-border bg-input-bg px-3 py-1.5 text-xs text-input-text focus:outline-none focus:border-primary"
                      />
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        placeholder="Group description (optional)"
                        className="w-full rounded-lg border border-input-border bg-input-bg px-3 py-1.5 text-xs text-input-text focus:outline-none focus:border-primary resize-none"
                      />
                      <div className="flex items-center gap-2">
                        {ACCENT_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() => setEditColor(c.hex)}
                            title={c.label}
                            className={`w-6 h-6 rounded-full transition-transform ${
                              editColor === c.hex ? "ring-2 ring-offset-2 ring-primary scale-110" : ""
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={isSavingSettings || editName.trim().length < 2}
                        onClick={() =>
                          handlePatchSettings(
                            {
                              name: editName.trim(),
                              description: editDesc.trim(),
                              accentColor: editColor,
                            },
                            "Group info saved."
                          )
                        }
                        className="w-full py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover disabled:opacity-50 transition-colors"
                      >
                        Save Info
                      </button>
                    </div>
                  )}
                </div>

                {/* Telegram-Style Permissions (OWNER/ADMIN) */}
                {isPrivileged && (
                  <div className="space-y-2.5 hairline-t pt-4">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-primary" />
                      Permissions
                    </h4>

                    <button
                      type="button"
                      disabled={isSavingSettings}
                      onClick={() =>
                        handlePatchSettings({
                          onlyAdminsMessage: !detail.group.onlyAdminsMessage,
                        })
                      }
                      className="w-full p-2.5 rounded-xl hairline flex items-center justify-between gap-2 hover:bg-soft/40 transition-colors text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-text flex items-center gap-1.5">
                          {detail.group.onlyAdminsMessage ? (
                            <Lock className="w-3.5 h-3.5 text-amber-500" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5 text-muted" />
                          )}
                          Admins-only messaging
                        </p>
                        <p className="text-[10px] text-muted">Announcement mode</p>
                      </div>
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                          detail.group.onlyAdminsMessage ? "bg-primary justify-end" : "bg-border justify-start"
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isSavingSettings}
                      onClick={() =>
                        handlePatchSettings({
                          allowMembersInvite: !detail.group.allowMembersInvite,
                        })
                      }
                      className="w-full p-2.5 rounded-xl hairline flex items-center justify-between gap-2 hover:bg-soft/40 transition-colors text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-text flex items-center gap-1.5">
                          <UserPlus className="w-3.5 h-3.5 text-muted" />
                          Members can invite
                        </p>
                        <p className="text-[10px] text-muted">Still requires accept</p>
                      </div>
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                          detail.group.allowMembersInvite ? "bg-primary justify-end" : "bg-border justify-start"
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                      </span>
                    </button>

                    <div className="p-2.5 rounded-xl hairline space-y-2">
                      <p className="text-xs font-medium text-text flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-muted" />
                        Slow mode
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {SLOW_MODES.map((s) => (
                          <button
                            key={s.value}
                            type="button"
                            disabled={isSavingSettings}
                            onClick={() => handlePatchSettings({ slowModeSeconds: s.value })}
                            className={`py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                              detail.group.slowModeSeconds === s.value
                                ? "bg-primary text-on-primary"
                                : "bg-soft/60 text-muted hover:text-text"
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Invite Friends */}
                {canInvite && (
                  <div className="space-y-2 hairline-t pt-4">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-primary" />
                      Invite Friends
                    </h4>
                    <p className="text-[10px] text-muted">
                      Invited users receive an Accept / Ignore prompt and never get auto-added.
                    </p>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={inviteSearch}
                        onChange={(e) => setInviteSearch(e.target.value)}
                        placeholder="Search by name or @username"
                        className="w-full rounded-lg border border-input-border bg-input-bg pl-8 pr-3 py-1.5 text-xs text-input-text focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {isSearchingInvite ? (
                        <p className="text-[11px] text-muted py-2 text-center">Searching...</p>
                      ) : inviteResults.length === 0 ? (
                        <p className="text-[11px] text-muted py-2 text-center">No users to invite.</p>
                      ) : (
                        inviteResults.slice(0, 6).map((u) => (
                          <div
                            key={u.id}
                            className="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-soft/50"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Avatar name={u.displayName} username={u.username} src={u.avatarUrl} size="xs" />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-text truncate">{u.displayName}</p>
                                <p className="text-[10px] text-muted truncate">@{u.username}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busyActionKey === `inv-${u.id}`}
                              onClick={() => handleInviteFriend(u)}
                              className="px-2.5 py-1 rounded-md bg-primary/15 text-primary text-[11px] font-semibold hover:bg-primary hover:text-on-primary transition-colors shrink-0"
                            >
                              Invite
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* Pending Invites (OWNER/ADMIN) */}
                {isPrivileged && detail.invitations.length > 0 && (
                  <div className="space-y-2 hairline-t pt-4">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Pending Invites ({detail.invitations.length})
                    </h4>
                    <div className="space-y-1.5">
                      {detail.invitations.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-soft/40"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-text truncate">{inv.displayName}</p>
                            <p className="text-[10px] text-muted truncate">
                              @{inv.username} · invited by @{inv.inviterUsername}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyActionKey === `rev-${inv.id}`}
                            onClick={() => handleRevokeInvite(inv.id)}
                            className="text-[11px] text-coral hover:underline shrink-0"
                          >
                            Revoke
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Members List & Controls */}
                <div className="space-y-2 hairline-t pt-4">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Members ({detail.members.length})
                  </h4>
                  <div className="space-y-2">
                    {detail.members.map((m) => {
                      const isSelf = m.userId === user.id;
                      const canModerate =
                        !isSelf &&
                        ((isOwner && m.role !== "OWNER") ||
                          (detail.group.myRole === "ADMIN" && m.role === "MEMBER"));
                      return (
                        <div key={m.id} className="p-2 rounded-xl bg-soft/30 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="relative shrink-0">
                                <Avatar
                                  name={m.displayName}
                                  username={m.username}
                                  src={m.avatarUrl}
                                  size="xs"
                                />
                                {m.isOnline && (
                                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-surface-elevated" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-text truncate flex items-center gap-1">
                                  {m.displayName}
                                  {isSelf && <span className="text-[10px] text-muted">(You)</span>}
                                </p>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] text-muted truncate">@{m.username}</span>
                                  <RoleBadge role={m.role} />
                                  {m.isMuted && (
                                    <span className="text-[10px] text-coral font-medium">Muted</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          {(canModerate || (isOwner && !isSelf)) && (
                            <div className="flex items-center gap-1 flex-wrap pt-0.5">
                              {isOwner && m.role === "MEMBER" && (
                                <button
                                  type="button"
                                  disabled={Boolean(busyActionKey)}
                                  onClick={() => handleMemberAction("PROMOTE", m.userId)}
                                  className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold hover:bg-primary hover:text-on-primary transition-colors"
                                >
                                  Make Admin
                                </button>
                              )}
                              {isOwner && m.role === "ADMIN" && (
                                <button
                                  type="button"
                                  disabled={Boolean(busyActionKey)}
                                  onClick={() => handleMemberAction("DEMOTE", m.userId)}
                                  className="px-2 py-0.5 rounded bg-soft text-muted hover:text-text text-[10px] font-semibold transition-colors"
                                >
                                  Demote
                                </button>
                              )}
                              {canModerate && (
                                <button
                                  type="button"
                                  disabled={Boolean(busyActionKey)}
                                  onClick={() =>
                                    handleMemberAction(m.isMuted ? "UNMUTE" : "MUTE", m.userId)
                                  }
                                  className="px-2 py-0.5 rounded bg-soft text-muted hover:text-amber-600 text-[10px] font-semibold inline-flex items-center gap-0.5 transition-colors"
                                >
                                  {m.isMuted ? (
                                    <>
                                      <Volume2 className="w-2.5 h-2.5" /> Unmute
                                    </>
                                  ) : (
                                    <>
                                      <VolumeX className="w-2.5 h-2.5" /> Mute
                                    </>
                                  )}
                                </button>
                              )}
                              {isOwner && !isSelf && (
                                confirmTransferId === m.userId ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleMemberAction("TRANSFER_OWNER", m.userId)}
                                      className="px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-semibold"
                                    >
                                      Confirm Owner
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmTransferId(null)}
                                      className="px-1.5 py-0.5 text-[10px] text-muted"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmTransferId(m.userId)}
                                    className="px-2 py-0.5 rounded bg-soft text-muted hover:text-amber-600 text-[10px] font-semibold inline-flex items-center gap-0.5 transition-colors"
                                  >
                                    <ArrowRightLeft className="w-2.5 h-2.5" /> Transfer
                                  </button>
                                )
                              )}
                              {canModerate && (
                                <button
                                  type="button"
                                  disabled={Boolean(busyActionKey)}
                                  onClick={() => handleMemberAction("REMOVE", m.userId)}
                                  className="px-2 py-0.5 rounded bg-coral/10 text-coral hover:bg-coral hover:text-white text-[10px] font-semibold inline-flex items-center gap-0.5 transition-colors"
                                >
                                  <UserMinus className="w-2.5 h-2.5" /> Kick
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Danger Zone: Leave / Delete Group (inline confirmation) */}
                <div className="space-y-2 hairline-t pt-4">
                  {confirmLeave ? (
                    <div className="p-2.5 rounded-xl bg-coral/10 border border-coral/30 space-y-2">
                      <p className="text-[11px] text-coral font-medium">Leave this private group?</p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleMemberAction("LEAVE")}
                          className="flex-1 py-1 rounded-lg bg-coral text-white text-xs font-semibold"
                        >
                          Confirm Leave
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmLeave(false)}
                          className="px-3 py-1 text-xs text-muted hover:text-text"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmLeave(true)}
                      className="w-full py-2 rounded-xl hairline text-xs font-medium text-coral hover:bg-coral/10 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Leave Group
                    </button>
                  )}

                  {isOwner && (
                    confirmDelete ? (
                      <div className="p-2.5 rounded-xl bg-coral/10 border border-coral/30 space-y-2">
                        <p className="text-[11px] text-coral font-medium">
                          Permanently delete &quot;{detail.group.name}&quot; and all messages?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleDeleteGroup}
                            className="flex-1 py-1 rounded-lg bg-coral text-white text-xs font-semibold"
                          >
                            Delete Forever
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="px-3 py-1 text-xs text-muted hover:text-text"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="w-full py-2 rounded-xl bg-coral/10 text-coral text-xs font-semibold hover:bg-coral hover:text-white transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete Group
                      </button>
                    )
                  )}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* CREATE GROUP MODAL */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowCreateModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-surface-elevated hairline shadow-2xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-sora font-semibold text-lg text-text">Create Private Group</h2>
                  <p className="text-xs text-muted">
                    Invited friends only join after clicking Accept — nobody gets auto-added.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-soft"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateGroup} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-text">Group Name *</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    placeholder="e.g. Weekend Squad, Hackathon Team"
                    className="w-full rounded-xl border border-input-border bg-input-bg px-3.5 py-2 text-sm text-input-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-text">Description</label>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={createDesc}
                    onChange={(e) => setCreateDesc(e.target.value)}
                    placeholder="What is this group about?"
                    className="w-full rounded-xl border border-input-border bg-input-bg px-3.5 py-2 text-sm text-input-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-text">Group Color</label>
                    <div className="flex items-center gap-2">
                      {ACCENT_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setCreateColor(c.hex)}
                          title={c.label}
                          className={`w-6 h-6 rounded-full transition-transform ${
                            createColor === c.hex ? "ring-2 ring-offset-2 ring-primary scale-110" : ""
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-text">Slow Mode</label>
                    <div className="flex items-center gap-1">
                      {SLOW_MODES.map((s) => (
                        <button
                          key={s.value}
                          type="button"
                          onClick={() => setCreateSlowMode(s.value)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                            createSlowMode === s.value
                              ? "bg-primary text-on-primary"
                              : "bg-soft/60 text-muted hover:text-text"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="p-2.5 rounded-xl hairline flex items-center gap-2.5 cursor-pointer hover:bg-soft/40">
                    <input
                      type="checkbox"
                      checked={createOnlyAdminsMessage}
                      onChange={(e) => setCreateOnlyAdminsMessage(e.target.checked)}
                      className="accent-primary"
                    />
                    <span className="text-xs text-text">Admins-only messages</span>
                  </label>
                  <label className="p-2.5 rounded-xl hairline flex items-center gap-2.5 cursor-pointer hover:bg-soft/40">
                    <input
                      type="checkbox"
                      checked={createAllowMembersInvite}
                      onChange={(e) => setCreateAllowMembersInvite(e.target.checked)}
                      className="accent-primary"
                    />
                    <span className="text-xs text-text">Members can invite</span>
                  </label>
                </div>

                {/* Invite Friends Multi-Select */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-text flex items-center justify-between">
                    <span>Invite Friends (optional)</span>
                    <span className="text-[11px] text-muted">
                      {selectedInvitees.length} selected
                    </span>
                  </label>

                  {selectedInvitees.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedInvitees.map((u) => (
                        <span
                          key={u.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/15 text-primary text-xs font-medium"
                        >
                          @{u.username}
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedInvitees((prev) => prev.filter((item) => item.id !== u.id))
                            }
                            className="hover:text-coral"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={createUserQuery}
                      onChange={(e) => setCreateUserQuery(e.target.value)}
                      placeholder="Search students by name, @username, or college"
                      className="w-full rounded-xl border border-input-border bg-input-bg pl-8 pr-3 py-2 text-xs text-input-text focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="max-h-40 overflow-y-auto rounded-xl hairline divide-y divide-border/50">
                    {createUserResults.length === 0 ? (
                      <p className="text-xs text-muted text-center py-4">No matching students found.</p>
                    ) : (
                      createUserResults.map((u) => {
                        const isSelected = selectedInvitees.some((s) => s.id === u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() =>
                              setSelectedInvitees((prev) =>
                                isSelected ? prev.filter((s) => s.id !== u.id) : [...prev, u]
                              )
                            }
                            className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                              isSelected ? "bg-primary/10" : "hover:bg-soft/40"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Avatar name={u.displayName} username={u.username} src={u.avatarUrl} size="xs" />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-text truncate">{u.displayName}</p>
                                <p className="text-[10px] text-muted truncate">
                                  @{u.username} {u.college ? `· ${u.college}` : ""}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? "bg-primary text-on-primary"
                                  : "border border-border text-transparent"
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 rounded-xl hairline text-xs font-medium text-muted hover:text-text"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating || createName.trim().length < 2}
                    className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover disabled:opacity-50 transition-colors"
                  >
                    {isCreating
                      ? "Creating..."
                      : selectedInvitees.length > 0
                      ? `Create & Invite (${selectedInvitees.length})`
                      : "Create Group"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function GroupsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-6 py-16 text-center text-sm text-muted">
          Loading private groups...
        </div>
      }
    >
      <GroupsContent />
    </Suspense>
  );
}
