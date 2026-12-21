"use client";

import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Avatar from "@/components/ui/Avatar";
import {
  MessageSquare,
  UserCheck,
  UserX,
  Send,
  ArrowLeft,
  Clock,
  Check,
  CheckCheck,
  Shield,
  Lock,
  Unlock,
  AlertCircle,
  Ban,
  Users,
  User,
} from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import GlassCrackOverlay from "@/components/ui/GlassCrackOverlay";
import { getCached, setCached, invalidateCache } from "@/lib/fast-cache";

function formatChatTime(dateInput: Date | string | number): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatListTime(dateInput: Date | string | number): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (isToday) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear();
  if (isYesterday) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

interface ConversationItem {
  id: string;
  peer: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    department: string | null;
  };
  lastMessage: {
    id: string;
    content: string;
    createdAt: string;
    isSender: boolean;
    isRead: boolean;
  } | null;
  unreadCount: number;
  updatedAt: string;
}

interface MessageItem {
  id: string;
  content: string;
  createdAt: string;
  isSender: boolean;
  isRead: boolean;
}

interface AnonConversationItem {
  id: string;
  role: "INITIATOR" | "RECIPIENT";
  partner: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isAnonymous: boolean;
  };
  senderAlias: string;
  status: "ACTIVE" | "CONSENT_PENDING" | "UNLOCKED" | "ENDED" | "BLOCKED";
  isUnlocked: boolean;
  myMessageCount: number;
  otherMessageCount: number;
  remainingMyMessages: number;
  myConsent: "CONTINUE" | "DECLINE" | null;
  otherConsent: "CONTINUE" | "DECLINE" | null;
  lastMessage: {
    id: string;
    content: string;
    createdAt: string;
    isMine: boolean;
  } | null;
  updatedAt: string;
}

interface AnonMessageItem {
  id: string;
  content: string;
  createdAt: string;
  isMine: boolean;
  senderLabel: string;
  senderAlias: string;
}

function MessagesContent() {
  const { user, isLoading: authLoading, counts, refreshUser } = useAuth();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as "conversations" | "anonymous" | "requests") || "conversations";
  const initialConvoId = searchParams.get("id");

  const [tab, setTab] = useState<"conversations" | "anonymous" | "requests">(initialTab);

  // Connected state
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    initialTab === "conversations" ? initialConvoId : null
  );
  const [activeConversation, setActiveConversation] = useState<{
    peer: ConversationItem["peer"];
    messages: MessageItem[];
    isBlocked?: boolean;
  } | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Anonymous state
  const [anonConversations, setAnonConversations] = useState<AnonConversationItem[]>([]);
  const [activeAnonId, setActiveAnonId] = useState<string | null>(
    initialTab === "anonymous" ? initialConvoId : null
  );
  const [activeAnonDetail, setActiveAnonDetail] = useState<{
    conversation: AnonConversationItem;
    messages: AnonMessageItem[];
  } | null>(null);
  const [newAnonMessage, setNewAnonMessage] = useState("");
  const [isSendingAnon, setIsSendingAnon] = useState(false);
  const [consentActionLoading, setConsentActionLoading] = useState(false);

  // Requests state
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [respondingReqId, setRespondingReqId] = useState<string | null>(null);

  // Inline error & confirmation state (replaces native confirm())
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmBlockTarget, setConfirmBlockTarget] = useState<"anon" | "connected" | null>(null);
  const [isBlocking, setIsBlocking] = useState(false);

  // Realistic Glass Crack Animation State
  const [crackActive, setCrackActive] = useState(false);
  const [crackReason, setCrackReason] = useState<"BLOCKED" | "DECLINED">("BLOCKED");
  const [crackTitle, setCrackTitle] = useState<string | undefined>(undefined);
  const [crackSubtitle, setCrackSubtitle] = useState<string | undefined>(undefined);

  const [isLoadingList, setIsLoadingList] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const anonMessagesEndRef = useRef<HTMLDivElement>(null);
  const lastConvoScrollRef = useRef<{ id: string | null; count: number }>({ id: null, count: 0 });
  const lastAnonScrollRef = useRef<{ id: string | null; count: number }>({ id: null, count: 0 });

  const fetchListData = async () => {
    if (!user) {
      setIsLoadingList(false);
      return;
    }
    const cacheKey = `messages:list:${user.id}`;
    const cached = getCached<{
      conversations: ConversationItem[];
      anonConversations: AnonConversationItem[];
      pendingRequests: any[];
    }>(cacheKey, true);
    if (cached) {
      setConversations(cached.data.conversations);
      setAnonConversations(cached.data.anonConversations);
      setPendingRequests(cached.data.pendingRequests);
      setIsLoadingList(false);
    }
    try {
      const [convosRes, anonRes, reqRes] = await Promise.all([
        fetch("/api/messages"),
        fetch("/api/anonymous-messages"),
        fetch("/api/connections"),
      ]);

      let nextConvos = cached?.data.conversations || [];
      let nextAnon = cached?.data.anonConversations || [];
      let nextReqs = cached?.data.pendingRequests || [];

      if (convosRes.ok) {
        const d = await convosRes.json().catch(() => ({}));
        nextConvos = d.conversations || [];
        setConversations(nextConvos);
      }
      if (anonRes.ok) {
        const d = await anonRes.json().catch(() => ({}));
        nextAnon = d.conversations || [];
        setAnonConversations(nextAnon);
      }
      if (reqRes.ok) {
        const d = await reqRes.json().catch(() => ({}));
        nextReqs = d.pendingRequests || [];
        setPendingRequests(nextReqs);
      }
      setCached(
        cacheKey,
        { conversations: nextConvos, anonConversations: nextAnon, pendingRequests: nextReqs },
        30_000
      );
    } catch (e) {
      console.error("Fetch messages lists error:", e);
    } finally {
      setIsLoadingList(false);
    }
  };

  // Sync tab & active thread when URL search params change
  useEffect(() => {
    const t = searchParams.get("tab");
    const nextTab: "conversations" | "anonymous" | "requests" =
      t === "anonymous" || t === "requests" ? t : "conversations";
    const id = searchParams.get("id");
    setTab(nextTab);
    if (nextTab === "anonymous") {
      setActiveAnonId(id);
      setActiveConversationId(null);
    } else if (nextTab === "conversations") {
      setActiveConversationId(id);
      setActiveAnonId(null);
    } else {
      setActiveConversationId(null);
      setActiveAnonId(null);
    }
    setConfirmBlockTarget(null);
    setErrorMsg(null);
  }, [searchParams]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setIsLoadingList(false);
      return;
    }
    fetchListData();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchListData();
    }, 8000);
    return () => clearInterval(interval);
  }, [user, authLoading]);

  // Load connected chat
  useEffect(() => {
    setConfirmBlockTarget(null);
    setErrorMsg(null);
    if (!activeConversationId || !user) {
      setActiveConversation(null);
      lastConvoScrollRef.current = { id: null, count: 0 };
      return;
    }

    let cancelled = false;
    const loadThread = async (isPoll = false) => {
      if (isPoll && typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch(`/api/messages/${activeConversationId}`);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok) {
          setActiveConversation(data);
          const count = Array.isArray(data.messages) ? data.messages.length : 0;
          const prev = lastConvoScrollRef.current;
          if (prev.id !== activeConversationId || count > prev.count) {
            lastConvoScrollRef.current = { id: activeConversationId, count };
            setTimeout(() => {
              messagesEndRef.current?.scrollIntoView({ behavior: prev.id === activeConversationId ? "smooth" : "auto" });
            }, 80);
          }
        } else if (!isPoll) {
          setErrorMsg(data.error || "Failed to load conversation.");
        }
      } catch (e) {
        if (cancelled) return;
        console.error("Load thread error:", e);
        if (!isPoll) setErrorMsg("Network error loading conversation.");
      }
    };

    loadThread(false);
    const interval = setInterval(() => loadThread(true), 7000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeConversationId, user]);

  // Load anonymous chat
  useEffect(() => {
    setConfirmBlockTarget(null);
    setErrorMsg(null);
    if (!activeAnonId || !user) {
      setActiveAnonDetail(null);
      lastAnonScrollRef.current = { id: null, count: 0 };
      return;
    }

    let cancelled = false;
    const loadAnonThread = async (isPoll = false) => {
      if (isPoll && typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch(`/api/anonymous-messages/${activeAnonId}`);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok) {
          setActiveAnonDetail(data);
          const count = Array.isArray(data.messages) ? data.messages.length : 0;
          const prev = lastAnonScrollRef.current;
          if (prev.id !== activeAnonId || count > prev.count) {
            lastAnonScrollRef.current = { id: activeAnonId, count };
            setTimeout(() => {
              anonMessagesEndRef.current?.scrollIntoView({ behavior: prev.id === activeAnonId ? "smooth" : "auto" });
            }, 80);
          }
        } else if (!isPoll) {
          setErrorMsg(data.error || "Failed to load anonymous conversation.");
        }
      } catch (e) {
        if (cancelled) return;
        console.error("Load anon thread error:", e);
        if (!isPoll) setErrorMsg("Network error loading anonymous conversation.");
      }
    };

    loadAnonThread(false);
    const interval = setInterval(() => loadAnonThread(true), 7000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeAnonId, user]);

  // Prevent background page scroll while mobile full-screen chat overlay is open
  useEffect(() => {
    const isThreadOpen =
      (tab === "anonymous" && Boolean(activeAnonId)) ||
      (tab === "conversations" && Boolean(activeConversationId));
    if (!isThreadOpen || typeof window === "undefined") return;
    if (window.innerWidth >= 768) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [tab, activeAnonId, activeConversationId]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content || !activeConversationId || activeConversation?.isBlocked) return;

    const targetConvoId = activeConversationId;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const tempMessage: MessageItem = {
      id: tempId,
      content,
      createdAt: nowIso,
      isSender: true,
      isRead: false,
    };

    // 0ms optimistic append + instant input clear + scroll
    setErrorMsg(null);
    setNewMessage("");
    setIsSending(true);
    setActiveConversation((prev) =>
      prev ? { ...prev, messages: [...prev.messages, tempMessage] } : prev
    );
    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetConvoId
          ? {
              ...c,
              lastMessage: { id: tempId, content, createdAt: nowIso, isSender: true, isRead: false },
              updatedAt: nowIso,
            }
          : c
      )
    );
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 20);

    try {
      const res = await fetch(`/api/messages/${targetConvoId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const sendData = await res.json().catch(() => ({}));
      if (res.ok) {
        if (sendData?.message?.id) {
          setActiveConversation((prev) =>
            prev
              ? {
                  ...prev,
                  messages: prev.messages.map((m) => (m.id === tempId ? sendData.message : m)),
                }
              : prev
          );
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvoId
                ? {
                    ...c,
                    lastMessage: sendData.message,
                    updatedAt: sendData.message.createdAt,
                  }
                : c
            )
          );
        }
        invalidateCache("messages:list:");
      } else {
        setActiveConversation((prev) =>
          prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== tempId) } : prev
        );
        setNewMessage((curr) => curr || content);
        setErrorMsg(sendData.error || "Could not send message.");
      }
    } catch (e) {
      console.error("Send message error:", e);
      setActiveConversation((prev) =>
        prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== tempId) } : prev
      );
      setNewMessage((curr) => curr || content);
      setErrorMsg("Network error. Please check your connection.");
    } finally {
      setIsSending(false);
    }
  };

  const handleSendAnonMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newAnonMessage.trim();
    if (!content || !activeAnonId) return;

    const targetAnonId = activeAnonId;
    const tempId = `temp-anon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const tempMessage: AnonMessageItem = {
      id: tempId,
      content,
      createdAt: nowIso,
      isMine: true,
      senderLabel: "You",
      senderAlias: "You",
    };

    // 0ms optimistic append + instant input clear
    setErrorMsg(null);
    setNewAnonMessage("");
    setIsSendingAnon(true);
    setActiveAnonDetail((prev) =>
      prev
        ? {
            ...prev,
            conversation: {
              ...prev.conversation,
              myMessageCount: prev.conversation.myMessageCount + 1,
            },
            messages: [...prev.messages, tempMessage],
          }
        : prev
    );
    setTimeout(() => anonMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 20);

    try {
      const res = await fetch(`/api/anonymous-messages/${targetAnonId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const sendData = await res.json().catch(() => ({}));
      if (res.ok) {
        const resThread = await fetch(`/api/anonymous-messages/${targetAnonId}`);
        const data = await resThread.json().catch(() => null);
        if (resThread.ok && data) {
          setActiveAnonDetail(data);
          lastAnonScrollRef.current = { id: targetAnonId, count: data.messages?.length || 0 };
        }
      } else {
        setActiveAnonDetail((prev) =>
          prev
            ? {
                ...prev,
                conversation: {
                  ...prev.conversation,
                  myMessageCount: Math.max(0, prev.conversation.myMessageCount - 1),
                },
                messages: prev.messages.filter((m) => m.id !== tempId),
              }
            : prev
        );
        setNewAnonMessage((curr) => curr || content);
        setErrorMsg(sendData.error || "Could not send anonymous message.");
      }
    } catch (e) {
      console.error("Send anon error:", e);
      setActiveAnonDetail((prev) =>
        prev
          ? {
              ...prev,
              conversation: {
                ...prev.conversation,
                myMessageCount: Math.max(0, prev.conversation.myMessageCount - 1),
              },
              messages: prev.messages.filter((m) => m.id !== tempId),
            }
          : prev
      );
      setNewAnonMessage((curr) => curr || content);
      setErrorMsg("Network error. Please check your connection.");
    } finally {
      setIsSendingAnon(false);
    }
  };

  const handleConsent = async (consent: "CONTINUE" | "DECLINE") => {
    if (!activeAnonId || consentActionLoading) return;
    setErrorMsg(null);
    setConsentActionLoading(true);
    try {
      const res = await fetch(`/api/anonymous-messages/${activeAnonId}/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: consent, consent }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        if (consent === "DECLINE") {
          setCrackReason("DECLINED");
          setCrackTitle("Anonymous Chat Ended");
          setCrackSubtitle("You declined this anonymous conversation. Thread is now permanently closed and archived.");
          setCrackActive(true);
        }
        const resThread = await fetch(`/api/anonymous-messages/${activeAnonId}`);
        const data = await resThread.json().catch(() => null);
        if (resThread.ok && data) setActiveAnonDetail(data);
        await fetchListData();
      } else {
        setErrorMsg(payload.error || "Could not update consent.");
      }
    } catch (e) {
      console.error("Consent action error:", e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setConsentActionLoading(false);
    }
  };

  const handleBlockAnon = async () => {
    if (!activeAnonId || isBlocking) return;
    setErrorMsg(null);
    setIsBlocking(true);
    try {
      const res = await fetch(`/api/anonymous-messages/${activeAnonId}/block`, {
        method: "POST",
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        setConfirmBlockTarget(null);
        setCrackReason("BLOCKED");
        setCrackTitle("Anonymous Sender Blocked");
        setCrackSubtitle("This user has been blocked. They will never be able to send you anonymous notes again.");
        setCrackActive(true);
        const resThread = await fetch(`/api/anonymous-messages/${activeAnonId}`);
        const data = await resThread.json().catch(() => null);
        if (resThread.ok && data) setActiveAnonDetail(data);
        await fetchListData();
      } else {
        setErrorMsg(payload.error || "Failed to block anonymous sender.");
      }
    } catch (e) {
      console.error("Block sender error:", e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsBlocking(false);
    }
  };

  const handleBlockConnected = async () => {
    if (!activeConversation || !activeConversationId || isBlocking) return;
    setErrorMsg(null);
    setIsBlocking(true);
    try {
      const blockRes = await fetch("/api/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: activeConversation.peer.id }),
      });
      if (!blockRes.ok) {
        const d = await blockRes.json().catch(() => ({}));
        setErrorMsg(d.error || "Failed to block user.");
        return;
      }

      const res = await fetch("/api/connections", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peerId: activeConversation.peer.id }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErrorMsg(d.error || "User blocked, but connection cleanup failed.");
      }

      setConfirmBlockTarget(null);
      setCrackReason("BLOCKED");
      setCrackTitle("User Blocked");
      setCrackSubtitle(`You have blocked @${activeConversation.peer.username} and severed your connection.`);
      setCrackActive(true);
      await fetchListData();
    } catch (e) {
      console.error("Block connected error:", e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsBlocking(false);
    }
  };

  const handleRespondRequest = async (requestId: string, action: "ACCEPT" | "REJECT") => {
    if (respondingReqId) return;
    setErrorMsg(null);
    setRespondingReqId(requestId);
    try {
      const res = await fetch("/api/connections/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        await fetchListData();
        await refreshUser();
      } else {
        setErrorMsg(payload.error || "Could not respond to request.");
      }
    } catch (e) {
      console.error("Respond request error:", e);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setRespondingReqId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-20 text-center text-sm text-muted">
        Loading messages...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-6 py-20 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <MessageSquare className="w-6 h-6" />
        </div>
        <h1 className="font-sora text-2xl font-semibold text-text">Messages</h1>
        <p className="text-sm text-muted">
          Sign in to view your direct chats, anonymous notes, connection requests, and private groups.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            prefetch={process.env.NODE_ENV === "production"}
            href="/login"
            className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
          >
            Sign in
          </Link>
          <Link
            prefetch={process.env.NODE_ENV === "production"}
            href="/signup"
            className="px-5 py-2.5 rounded-xl hairline text-sm font-medium text-text hover:bg-soft transition-colors"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  const totalUnreadConnected = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const isMobileThreadOpen =
    (tab === "anonymous" && Boolean(activeAnonId)) ||
    (tab === "conversations" && Boolean(activeConversationId));

  return (
    <div className="max-w-5xl mx-auto px-0 md:px-14 py-0 md:py-8 flex flex-col gap-0 md:gap-6">
      {/* Header and Tabs (compact Telegram-style on mobile) */}
      <div className="px-4 md:px-0 pt-3 md:pt-0 pb-2 md:pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 md:gap-4 hairline-b bg-bg md:bg-transparent">
        <div className="flex items-center justify-between">
          <div>
            <span className="hidden md:block eyebrow text-primary mb-1">INBOX & CONVERSATIONS</span>
            <h1 className="font-sora font-semibold md:font-light text-xl md:text-3xl text-text">
              Messages
            </h1>
          </div>
          <Link
            prefetch={process.env.NODE_ENV === "production"}
            href="/groups"
            className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hairline bg-surface-elevated text-xs font-medium text-text active:scale-95 transition-transform whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5 text-primary" />
            <span>Groups</span>
            {(counts.pendingGroupInvites || 0) > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-coral inline-block" />
            )}
          </Link>
        </div>

        {/* Folder Pill Tabs on mobile, Underline Tabs on desktop */}
        <div className="flex items-center gap-2 md:gap-6 overflow-x-auto no-scrollbar pb-0.5 md:pb-0">
          <button
            type="button"
            onClick={() => {
              setTab("conversations");
              setActiveAnonId(null);
            }}
            className={`relative shrink-0 px-3.5 md:px-0 py-1.5 md:py-2 rounded-full md:rounded-none text-xs md:text-sm font-medium transition-colors flex items-center gap-1.5 ${
              tab === "conversations"
                ? "bg-primary text-on-primary md:bg-transparent md:text-text"
                : "bg-soft/70 text-muted hover:text-text md:bg-transparent"
            }`}
          >
            <span>Chats</span>
            {totalUnreadConnected > 0 ? (
              <span
                className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold inline-flex items-center justify-center tabular-nums ${
                  tab === "conversations"
                    ? "bg-white/25 text-white md:bg-primary md:text-on-primary"
                    : "bg-primary text-on-primary"
                }`}
              >
                {totalUnreadConnected}
              </span>
            ) : (
              <span className="text-[11px] opacity-75 tabular-nums">{conversations.length}</span>
            )}
            {tab === "conversations" && (
              <motion.div
                layoutId="messages-tab-underline"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
                className="hidden md:block absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("anonymous");
              setActiveConversationId(null);
            }}
            className={`relative shrink-0 px-3.5 md:px-0 py-1.5 md:py-2 rounded-full md:rounded-none text-xs md:text-sm font-medium transition-colors flex items-center gap-1.5 ${
              tab === "anonymous"
                ? "bg-primary text-on-primary md:bg-transparent md:text-text"
                : "bg-soft/70 text-muted hover:text-text md:bg-transparent"
            }`}
          >
            <span>Anon</span>
            <span className="text-[11px] opacity-75 tabular-nums">{anonConversations.length}</span>
            {tab === "anonymous" && (
              <motion.div
                layoutId="messages-tab-underline"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
                className="hidden md:block absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("requests");
              setActiveConversationId(null);
              setActiveAnonId(null);
            }}
            className={`relative shrink-0 px-3.5 md:px-0 py-1.5 md:py-2 rounded-full md:rounded-none text-xs md:text-sm font-medium transition-colors flex items-center gap-1.5 ${
              tab === "requests"
                ? "bg-primary text-on-primary md:bg-transparent md:text-text"
                : "bg-soft/70 text-muted hover:text-text md:bg-transparent"
            }`}
          >
            <span>Requests</span>
            {pendingRequests.length > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-coral text-white text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                {pendingRequests.length}
              </span>
            )}
            {tab === "requests" && (
              <motion.div
                layoutId="messages-tab-underline"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
                className="hidden md:block absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full"
              />
            )}
          </button>

          <Link
            prefetch={process.env.NODE_ENV === "production"}
            href="/groups"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg hairline text-xs font-medium text-text hover:bg-soft transition-colors whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5 text-primary" />
            <span>Groups</span>
            {(counts.pendingGroupInvites || 0) > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-coral inline-block" />
            )}
          </Link>
        </div>
      </div>

      {/* Inline Error Banner (outside thread) */}
      {errorMsg && !isMobileThreadOpen && (
        <div className="mx-4 md:mx-0 mt-3 md:mt-0 p-3 rounded-xl bg-coral/10 border border-coral/30 text-coral text-xs flex items-center justify-between gap-2">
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

      {/* TWO-PANE CHAT CONTAINER (edge-to-edge Telegram list + full-screen thread on mobile) */}
      <div className="md:hairline md:rounded-2xl bg-bg md:bg-surface-elevated/40 overflow-hidden flex md:h-[calc(100vh-210px)] md:min-h-[540px] md:shadow-sm">
        {/* ================= LEFT PANE: CONVERSATION LIST ================= */}
        <div
          className={`w-full md:w-[340px] shrink-0 md:hairline-r flex flex-col bg-bg md:bg-surface-elevated/40 min-h-[60vh] md:min-h-0 ${
            isMobileThreadOpen ? "hidden md:flex" : "flex"
          }`}
        >
          {tab === "anonymous" ? (
            /* Anonymous conversations list */
            <div className="flex-1 overflow-y-auto divide-y divide-border/50 pb-24 md:pb-0">
              {isLoadingList && anonConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">Loading chats...</div>
              ) : anonConversations.length === 0 ? (
                <div className="p-10 text-center text-xs text-muted flex flex-col items-center gap-2.5">
                  <Shield className="w-7 h-7 text-muted/60 stroke-[1.5]" />
                  <span>No anonymous messages yet. Visit a peer&apos;s profile to send one!</span>
                </div>
              ) : (
                anonConversations.map((c) => {
                  const isSelected = activeAnonId === c.id;
                  const isEnded = c.status === "ENDED" || c.status === "BLOCKED";
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveAnonId(c.id);
                        setCrackActive(false);
                      }}
                      className={`w-full px-4 py-3 md:p-4 flex items-center gap-3.5 text-left transition-colors active:bg-soft/80 ${
                        isSelected
                          ? "bg-primary/10 md:border-l-[3px] md:border-primary"
                          : "hover:bg-soft/40 md:border-l-[3px] md:border-transparent"
                      }`}
                    >
                      <Avatar isAnonymous size="lg" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sora font-semibold text-[15px] md:text-xs text-text truncate">
                            {c.partner.displayName}
                          </span>
                          <span className="text-[11px] md:text-[10px] text-muted tabular-nums shrink-0">
                            {c.lastMessage
                              ? formatListTime(c.lastMessage.createdAt)
                              : isEnded
                              ? "Ended"
                              : `${c.myMessageCount}/2`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p className="text-[13px] md:text-xs text-muted truncate">
                            {c.lastMessage?.isMine && (
                              <span className="text-primary font-medium mr-1">You:</span>
                            )}
                            {c.lastMessage?.content || "Anonymous chat started"}
                          </p>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 tabular-nums ${
                              isEnded
                                ? "bg-soft text-muted"
                                : c.isUnlocked
                                ? "bg-green/15 text-green"
                                : "bg-primary/10 text-primary"
                            }`}
                          >
                            {isEnded ? "Ended" : c.isUnlocked ? "Open" : `${c.myMessageCount}/2`}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : tab === "requests" ? (
            /* Connection requests list */
            <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-24 md:pb-4">
              {pendingRequests.length === 0 ? (
                <div className="p-10 text-center text-xs text-muted">
                  No pending connection requests.
                </div>
              ) : (
                pendingRequests.map((req) => (
                  <div key={req.id} className="hairline rounded-2xl p-3.5 bg-surface-elevated space-y-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        name={req.sender.displayName}
                        username={req.sender.username}
                        src={req.sender.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/u/${req.sender.username}`}
                          className="font-sora font-semibold text-sm md:text-xs text-text hover:text-primary truncate block"
                        >
                          {req.sender.displayName}
                        </Link>
                        <p className="text-xs md:text-[11px] text-muted truncate">
                          @{req.sender.username} · {req.sender.department || "Student"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={respondingReqId === req.id}
                        onClick={() => handleRespondRequest(req.id, "ACCEPT")}
                        className="flex-1 py-2 md:py-1.5 rounded-full bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover disabled:opacity-50 active:scale-95 transition"
                      >
                        {respondingReqId === req.id ? "..." : "Accept"}
                      </button>
                      <button
                        type="button"
                        disabled={respondingReqId === req.id}
                        onClick={() => handleRespondRequest(req.id, "REJECT")}
                        className="flex-1 py-2 md:py-1.5 rounded-full border border-border text-xs text-muted hover:text-coral disabled:opacity-50 active:scale-95 transition"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            /* Connected chats list (Telegram edge-to-edge on mobile) */
            <div className="flex-1 overflow-y-auto divide-y divide-border/50 pb-24 md:pb-0">
              {isLoadingList && conversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">Loading chats...</div>
              ) : conversations.length === 0 ? (
                <div className="p-10 text-center text-xs text-muted">
                  No connected chats yet. Connect with classmates from Explore!
                </div>
              ) : (
                conversations.map((c) => {
                  const isSelected = activeConversationId === c.id;
                  const hasUnread = (c.unreadCount || 0) > 0;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveConversationId(c.id);
                        setCrackActive(false);
                        if (hasUnread) {
                          setConversations((prev) =>
                            prev.map((item) =>
                              item.id === c.id ? { ...item, unreadCount: 0 } : item
                            )
                          );
                        }
                      }}
                      className={`w-full px-4 py-3 md:p-4 flex items-center gap-3.5 text-left transition-colors active:bg-soft/80 ${
                        isSelected
                          ? "bg-primary/10 md:border-l-[3px] md:border-primary"
                          : "hover:bg-soft/40 md:border-l-[3px] md:border-transparent"
                      }`}
                    >
                      <Avatar
                        name={c.peer.displayName}
                        username={c.peer.username}
                        src={c.peer.avatarUrl}
                        size="lg"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sora font-semibold text-[15px] md:text-xs text-text truncate">
                            {c.peer.displayName}
                          </span>
                          {c.lastMessage && (
                            <span
                              className={`text-[11px] md:text-[10px] tabular-nums shrink-0 ${
                                hasUnread ? "text-primary font-semibold" : "text-muted"
                              }`}
                            >
                              {formatListTime(c.lastMessage.createdAt)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-[13px] md:text-xs truncate flex items-center gap-1 ${
                              hasUnread ? "text-text font-medium" : "text-muted"
                            }`}
                          >
                            {c.lastMessage?.isSender &&
                              (c.lastMessage.isRead ? (
                                <CheckCheck className="w-3.5 h-3.5 text-primary shrink-0" />
                              ) : (
                                <Check className="w-3.5 h-3.5 text-muted shrink-0" />
                              ))}
                            <span className="truncate">
                              {c.lastMessage?.content || "Tap to say hi!"}
                            </span>
                          </p>
                          {hasUnread && (
                            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-on-primary text-[11px] font-semibold inline-flex items-center justify-center tabular-nums shrink-0">
                              {c.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* ================= RIGHT PANE: THREAD VIEW (Full-screen Telegram overlay on mobile) ================= */}
        <div
          className={`${
            isMobileThreadOpen
              ? "fixed inset-0 z-50 md:static md:z-auto flex flex-col h-[100dvh] md:h-auto"
              : "hidden md:flex items-center justify-center flex-col relative"
          } flex-1 bg-bg md:bg-surface-elevated min-w-0 overflow-hidden`}
        >
          {/* Glass Crack Procedural Fracturing Overlay */}
          <GlassCrackOverlay
            isActive={crackActive}
            reason={crackReason}
            title={crackTitle}
            subtitle={crackSubtitle}
            onDismiss={() => {
              setCrackActive(false);
              if (tab === "anonymous") setActiveAnonId(null);
              else setActiveConversationId(null);
            }}
          />

          {tab === "anonymous" && activeAnonDetail ? (
            /* Anonymous Chat Thread */
            <>
              {/* Telegram Header */}
              <div className="shrink-0 hairline-b px-2.5 md:px-5 py-2.5 flex items-center justify-between bg-surface-elevated/95 backdrop-blur-sm z-10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    aria-label="Back to inbox"
                    onClick={() => setActiveAnonId(null)}
                    className="md:hidden p-2 -ml-1 rounded-full text-text hover:bg-soft active:scale-95 transition shrink-0"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <Avatar isAnonymous size="sm" />
                  <div className="min-w-0">
                    <h2 className="font-sora font-semibold text-sm md:text-xs text-text truncate">
                      {activeAnonDetail.conversation.partner.displayName}
                    </h2>
                    <p className="text-[11px] text-muted truncate">
                      {activeAnonDetail.conversation.status !== "ACTIVE"
                        ? "Conversation ended"
                        : activeAnonDetail.conversation.isUnlocked
                        ? "Unlocked · Anonymous"
                        : `${activeAnonDetail.conversation.myMessageCount}/2 messages sent`}
                    </p>
                  </div>
                </div>

                {activeAnonDetail.conversation.status === "ACTIVE" && (
                  confirmBlockTarget === "anon" ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBlocking}
                        onClick={handleBlockAnon}
                        className="text-xs font-medium bg-coral text-white px-3 py-1 rounded-full hover:opacity-90 disabled:opacity-50"
                      >
                        {isBlocking ? "..." : "Block"}
                      </button>
                      <button
                        type="button"
                        disabled={isBlocking}
                        onClick={() => setConfirmBlockTarget(null)}
                        className="text-xs text-muted hover:text-text px-2 py-1"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmBlockTarget("anon")}
                      className="text-xs text-muted hover:text-coral transition-colors flex items-center gap-1.5 p-2 md:px-2.5 md:py-1 rounded-full hover:bg-coral/10 shrink-0"
                      title="Block anonymous sender"
                    >
                      <Ban className="w-4 h-4 md:w-3.5 md:h-3.5" />
                      <span className="hidden md:inline">Block</span>
                    </button>
                  )
                )}
              </div>

              {/* Inline error inside mobile overlay */}
              {errorMsg && isMobileThreadOpen && (
                <div className="shrink-0 px-3 py-2 bg-coral/10 border-b border-coral/25 text-coral text-xs flex items-center justify-between gap-2">
                  <span className="truncate">{errorMsg}</span>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="font-medium shrink-0"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* Subtle privacy bar */}
              <div className="shrink-0 hairline-b px-4 py-1.5 bg-soft/60 text-[11px] text-muted flex items-center justify-between">
                <span>
                  {activeAnonDetail.conversation.status !== "ACTIVE"
                    ? "Archived"
                    : activeAnonDetail.conversation.isUnlocked
                    ? "Mutual unlock active"
                    : "Anonymous 2-message intro"}
                </span>
                <span className="flex items-center gap-1">
                  <Shield className="w-3 h-3 text-primary" />
                  <span>Protected</span>
                </span>
              </div>

              {/* Messages Body (Telegram style bubbles) */}
              <div className="flex-1 px-3 md:px-5 py-3 overflow-y-auto space-y-1.5 bg-soft/50 dark:bg-bg/70 overscroll-contain">
                {activeAnonDetail.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.isMine ? "items-end" : "items-start"}`}
                  >
                    {!m.isMine && (
                      <span className="text-[10px] text-primary mb-0.5 px-2 font-medium">
                        {m.senderLabel}
                      </span>
                    )}
                    <div
                      className={`px-3.5 py-2 text-[15px] md:text-sm leading-snug max-w-[82%] md:max-w-[75%] break-words shadow-sm ${
                        m.isMine
                          ? "bg-primary text-on-primary rounded-[18px] rounded-br-[4px]"
                          : "bg-surface-elevated border border-border/60 text-text rounded-[18px] rounded-bl-[4px]"
                      }`}
                    >
                      <span className="whitespace-pre-wrap">{m.content}</span>
                      <span
                        className={`inline-flex items-center gap-0.5 float-right ml-2.5 mt-1.5 text-[10px] leading-none tabular-nums ${
                          m.isMine ? "opacity-75" : "text-muted"
                        }`}
                      >
                        {formatChatTime(m.createdAt)}
                        {m.isMine && <Check className="w-3 h-3" />}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Consent Card when 2-message cap is reached */}
                {activeAnonDetail.conversation.status === "ACTIVE" &&
                  !activeAnonDetail.conversation.isUnlocked &&
                  (activeAnonDetail.conversation.myMessageCount >= 2 ||
                    activeAnonDetail.conversation.otherMessageCount >= 2) && (
                    <div className="hairline rounded-2xl p-4 bg-surface-elevated space-y-3 my-3">
                      <div className="flex items-start gap-2.5">
                        <Lock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <div>
                          <h4 className="font-sora font-semibold text-xs text-text">
                            Message limit reached (2/2)
                          </h4>
                          <p className="text-xs text-muted mt-0.5 leading-relaxed">
                            Continue anonymously? Both people must agree to unlock unlimited chat.
                          </p>
                        </div>
                      </div>

                      {!activeAnonDetail.conversation.myConsent ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleConsent("CONTINUE")}
                            disabled={consentActionLoading}
                            className="flex-1 py-2 rounded-full bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors shadow-sm"
                          >
                            Continue Anonymously
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConsent("DECLINE")}
                            disabled={consentActionLoading}
                            className="px-4 py-2 rounded-full border border-border text-xs text-muted hover:text-coral transition-colors"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-primary/10 text-primary text-xs flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>You agreed! Waiting for peer&apos;s consent to unlock.</span>
                        </div>
                      )}
                    </div>
                  )}

                {/* Unlocked banner */}
                {activeAnonDetail.conversation.isUnlocked && (
                  <div className="p-2.5 my-2 rounded-xl bg-green/10 text-green text-xs flex items-center justify-center gap-2">
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Mutual consent granted · Unlimited chat unlocked</span>
                  </div>
                )}

                {/* Ended or Blocked banner */}
                {(activeAnonDetail.conversation.status === "ENDED" ||
                  activeAnonDetail.conversation.status === "BLOCKED") && (
                  <div className="p-2.5 my-2 rounded-xl bg-coral/10 border border-coral/20 text-coral text-xs flex items-center justify-center gap-2">
                    <Ban className="w-3.5 h-3.5" />
                    <span>
                      {activeAnonDetail.conversation.status === "BLOCKED"
                        ? "This anonymous participant is blocked."
                        : "This anonymous conversation has ended."}
                    </span>
                  </div>
                )}

                <div ref={anonMessagesEndRef} />
              </div>

              {/* Sticky Telegram Composer */}
              {activeAnonDetail.conversation.status === "ACTIVE" ? (
                <form
                  onSubmit={handleSendAnonMessage}
                  className="shrink-0 hairline-t px-3 md:px-4 py-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex items-center gap-2 bg-surface-elevated"
                >
                  <input
                    type="text"
                    disabled={
                      !activeAnonDetail.conversation.isUnlocked &&
                      activeAnonDetail.conversation.myMessageCount >= 2
                    }
                    value={newAnonMessage}
                    onChange={(e) => setNewAnonMessage(e.target.value)}
                    placeholder={
                      !activeAnonDetail.conversation.isUnlocked &&
                      activeAnonDetail.conversation.myMessageCount >= 2
                        ? "Awaiting mutual consent..."
                        : "Message..."
                    }
                    className="flex-1 rounded-full border border-input-border bg-input-bg px-4 py-2.5 text-[16px] md:text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 transition"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    disabled={
                      !newAnonMessage.trim() ||
                      (!activeAnonDetail.conversation.isUnlocked &&
                        activeAnonDetail.conversation.myMessageCount >= 2)
                    }
                    className="w-10 h-10 shrink-0 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-primary-hover disabled:opacity-45 active:scale-95 transition shadow-sm"
                  >
                    <Send className="w-4 h-4 -ml-0.5" />
                  </button>
                </form>
              ) : (
                <div className="shrink-0 hairline-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xs text-muted bg-soft/40">
                  Conversation concluded · Messages archived
                </div>
              )}
            </>
          ) : tab === "conversations" && activeConversation ? (
            /* Connected Chat Thread (Telegram-style on mobile) */
            <>
              {/* Telegram Header */}
              <div className="shrink-0 hairline-b px-2.5 md:px-5 py-2.5 flex items-center justify-between bg-surface-elevated/95 backdrop-blur-sm z-10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    aria-label="Back to inbox"
                    onClick={() => setActiveConversationId(null)}
                    className="md:hidden p-2 -ml-1 rounded-full text-text hover:bg-soft active:scale-95 transition shrink-0"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <Link
                    href={`/u/${activeConversation.peer.username}`}
                    className="flex items-center gap-2.5 min-w-0"
                  >
                    <Avatar
                      name={activeConversation.peer.displayName}
                      username={activeConversation.peer.username}
                      src={activeConversation.peer.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <h2 className="font-sora font-semibold text-sm md:text-xs text-text truncate">
                        {activeConversation.peer.displayName}
                      </h2>
                      <p className="text-[11px] text-muted truncate">
                        @{activeConversation.peer.username}
                      </p>
                    </div>
                  </Link>
                </div>

                <div className="flex items-center gap-1 md:gap-2 shrink-0">
                  <Link
                    href={`/u/${activeConversation.peer.username}`}
                    className="p-2 md:px-2.5 md:py-1 rounded-full text-xs text-primary hover:bg-primary/10 font-medium flex items-center gap-1 transition-colors"
                    title="View profile"
                  >
                    <User className="w-4 h-4 md:hidden" />
                    <span className="hidden md:inline">View Profile</span>
                  </Link>
                  {!activeConversation.isBlocked && (
                    confirmBlockTarget === "connected" ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBlocking}
                          onClick={handleBlockConnected}
                          className="text-xs font-medium bg-coral text-white px-3 py-1 rounded-full hover:opacity-90 disabled:opacity-50"
                        >
                          {isBlocking ? "..." : "Block"}
                        </button>
                        <button
                          type="button"
                          disabled={isBlocking}
                          onClick={() => setConfirmBlockTarget(null)}
                          className="text-xs text-muted hover:text-text px-2 py-1"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmBlockTarget("connected")}
                        className="text-xs text-muted hover:text-coral transition-colors flex items-center gap-1.5 p-2 md:px-2.5 md:py-1 rounded-full hover:bg-coral/10"
                        title="Block user"
                      >
                        <Ban className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        <span className="hidden md:inline">Block</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Inline error inside mobile overlay */}
              {errorMsg && isMobileThreadOpen && (
                <div className="shrink-0 px-3 py-2 bg-coral/10 border-b border-coral/25 text-coral text-xs flex items-center justify-between gap-2">
                  <span className="truncate">{errorMsg}</span>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="font-medium shrink-0"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* Messages Body (Telegram bubbles with inline time + read ticks) */}
              <div className="flex-1 px-3 md:px-5 py-3 overflow-y-auto space-y-1.5 bg-soft/50 dark:bg-bg/70 overscroll-contain">
                {activeConversation.messages.length === 0 ? (
                  <div className="m-auto text-center py-12 px-6 text-xs text-muted">
                    Connected! Say hello to {activeConversation.peer.displayName}.
                  </div>
                ) : (
                  activeConversation.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.isSender ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`px-3.5 py-2 text-[15px] md:text-sm leading-snug max-w-[82%] md:max-w-[75%] break-words shadow-sm ${
                          m.isSender
                            ? "bg-primary text-on-primary rounded-[18px] rounded-br-[4px]"
                            : "bg-surface-elevated border border-border/60 text-text rounded-[18px] rounded-bl-[4px]"
                        }`}
                      >
                        <span className="whitespace-pre-wrap">{m.content}</span>
                        <span
                          className={`inline-flex items-center gap-0.5 float-right ml-2.5 mt-1.5 text-[10px] leading-none tabular-nums ${
                            m.isSender ? "opacity-80" : "text-muted"
                          }`}
                        >
                          <span>{formatChatTime(m.createdAt)}</span>
                          {m.isSender &&
                            (m.isRead ? (
                              <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Check className="w-3 h-3 shrink-0" />
                            ))}
                        </span>
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Sticky Telegram Composer */}
              {activeConversation.isBlocked ? (
                <div className="shrink-0 hairline-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xs text-coral bg-coral/10 flex items-center justify-center gap-2">
                  <Ban className="w-3.5 h-3.5 shrink-0" />
                  <span>Messaging is unavailable because one of you has blocked the other.</span>
                </div>
              ) : (
                <form
                  onSubmit={handleSendMessage}
                  className="shrink-0 hairline-t px-3 md:px-4 py-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex items-center gap-2 bg-surface-elevated"
                >
                  <input
                    type="text"
                    maxLength={2000}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Message..."
                    className="flex-1 rounded-full border border-input-border bg-input-bg px-4 py-2.5 text-[16px] md:text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    disabled={!newMessage.trim()}
                    className="w-10 h-10 shrink-0 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-primary-hover disabled:opacity-45 active:scale-95 transition shadow-sm"
                  >
                    <Send className="w-4 h-4 -ml-0.5" />
                  </button>
                </form>
              )}
            </>
          ) : isMobileThreadOpen ? (
            <div className="flex-1 flex flex-col">
              <div className="shrink-0 hairline-b px-2.5 py-2.5 flex items-center gap-2 bg-surface-elevated">
                <button
                  type="button"
                  aria-label="Back to inbox"
                  onClick={() => {
                    setActiveConversationId(null);
                    setActiveAnonId(null);
                  }}
                  className="p-2 -ml-1 rounded-full text-text hover:bg-soft"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <span className="text-sm font-medium text-muted">Loading chat...</span>
              </div>
              <div className="flex-1 flex items-center justify-center text-xs text-muted">
                Opening conversation...
              </div>
            </div>
          ) : (
            <div className="m-auto text-center p-8 text-muted space-y-2">
              <MessageSquare className="w-8 h-8 text-muted/60 mx-auto stroke-[1.5]" />
              <p className="font-sora text-sm text-text">No conversation selected</p>
              <p className="text-xs">Choose a chat from the left pane to view messages.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-6 py-20 text-center text-sm text-muted">
          Loading messages...
        </div>
      }
    >
      <MessagesContent />
    </React.Suspense>
  );
}
