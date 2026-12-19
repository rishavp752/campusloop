"use client";

import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { formatRelativeTime } from "@/lib/utils";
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
} from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import GlassCrackOverlay from "@/components/ui/GlassCrackOverlay";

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
  const { user, refreshUser } = useAuth();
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

  // Realistic Glass Crack Animation State
  const [crackActive, setCrackActive] = useState(false);
  const [crackReason, setCrackReason] = useState<"BLOCKED" | "DECLINED">("BLOCKED");
  const [crackTitle, setCrackTitle] = useState<string | undefined>(undefined);
  const [crackSubtitle, setCrackSubtitle] = useState<string | undefined>(undefined);

  const [isLoadingList, setIsLoadingList] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const anonMessagesEndRef = useRef<HTMLDivElement>(null);

  const fetchListData = async () => {
    try {
      const [convosRes, anonRes, reqRes] = await Promise.all([
        fetch("/api/messages"),
        fetch("/api/anonymous-messages"),
        fetch("/api/connections"),
      ]);

      if (convosRes.ok) {
        const d = await convosRes.json();
        setConversations(d.conversations || []);
      }
      if (anonRes.ok) {
        const d = await anonRes.json();
        setAnonConversations(d.conversations || []);
      }
      if (reqRes.ok) {
        const d = await reqRes.json();
        setPendingRequests(d.pendingRequests || []);
      }
    } catch (e) {
      console.error("Fetch messages lists error:", e);
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    fetchListData();
  }, []);

  // Poll for updates every 5s
  useEffect(() => {
    const interval = setInterval(fetchListData, 5000);
    return () => clearInterval(interval);
  }, []);

  // Load connected chat
  useEffect(() => {
    if (!activeConversationId) {
      setActiveConversation(null);
      return;
    }

    const loadThread = async () => {
      try {
        const res = await fetch(`/api/messages/${activeConversationId}`);
        const data = await res.json();
        if (res.ok) {
          setActiveConversation(data);
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 100);
        }
      } catch (e) {
        console.error("Load thread error:", e);
      }
    };

    loadThread();
    const interval = setInterval(loadThread, 4000);
    return () => clearInterval(interval);
  }, [activeConversationId]);

  // Load anonymous chat
  useEffect(() => {
    if (!activeAnonId) {
      setActiveAnonDetail(null);
      return;
    }

    const loadAnonThread = async () => {
      try {
        const res = await fetch(`/api/anonymous-messages/${activeAnonId}`);
        const data = await res.json();
        if (res.ok) {
          setActiveAnonDetail(data);
          setTimeout(() => {
            anonMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 100);
        }
      } catch (e) {
        console.error("Load anon thread error:", e);
      }
    };

    loadAnonThread();
    const interval = setInterval(loadAnonThread, 4000);
    return () => clearInterval(interval);
  }, [activeAnonId]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeConversationId || isSending) return;

    setIsSending(true);
    try {
      const res = await fetch(`/api/messages/${activeConversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newMessage.trim() }),
      });
      if (res.ok) {
        setNewMessage("");
        const resThread = await fetch(`/api/messages/${activeConversationId}`);
        const data = await resThread.json();
        if (resThread.ok) setActiveConversation(data);
      }
    } catch (e) {
      console.error("Send message error:", e);
    } finally {
      setIsSending(false);
    }
  };

  const handleSendAnonMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnonMessage.trim() || !activeAnonId || isSendingAnon) return;

    setIsSendingAnon(true);
    try {
      const res = await fetch(`/api/anonymous-messages/${activeAnonId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newAnonMessage.trim() }),
      });
      if (res.ok) {
        setNewAnonMessage("");
        const resThread = await fetch(`/api/anonymous-messages/${activeAnonId}`);
        const data = await resThread.json();
        if (resThread.ok) setActiveAnonDetail(data);
      }
    } catch (e) {
      console.error("Send anon error:", e);
    } finally {
      setIsSendingAnon(false);
    }
  };

  const handleConsent = async (consent: "CONTINUE" | "DECLINE") => {
    if (!activeAnonId || consentActionLoading) return;
    if (consent === "DECLINE") {
      setCrackReason("DECLINED");
      setCrackTitle("Anonymous Chat Ended");
      setCrackSubtitle("You declined this anonymous conversation. Thread is now permanently closed and archived.");
      setCrackActive(true);
    }
    setConsentActionLoading(true);
    try {
      const res = await fetch(`/api/anonymous-messages/${activeAnonId}/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: consent, consent }),
      });
      if (res.ok) {
        const resThread = await fetch(`/api/anonymous-messages/${activeAnonId}`);
        const data = await resThread.json();
        if (resThread.ok) setActiveAnonDetail(data);
        await fetchListData();
      }
    } catch (e) {
      console.error("Consent action error:", e);
    } finally {
      setConsentActionLoading(false);
    }
  };

  const handleBlockAnon = async () => {
    if (!activeAnonId) return;
    if (!confirm("Are you sure you want to block this anonymous sender? This conversation will end permanently.")) return;
    setCrackReason("BLOCKED");
    setCrackTitle("Anonymous Sender Blocked");
    setCrackSubtitle("This user has been blocked. They will never be able to send you anonymous notes again.");
    setCrackActive(true);
    try {
      const res = await fetch(`/api/anonymous-messages/${activeAnonId}/block`, {
        method: "POST",
      });
      if (res.ok) {
        const resThread = await fetch(`/api/anonymous-messages/${activeAnonId}`);
        const data = await resThread.json();
        if (resThread.ok) setActiveAnonDetail(data);
        await fetchListData();
      }
    } catch (e) {
      console.error("Block sender error:", e);
    }
  };

  const handleBlockConnected = async () => {
    if (!activeConversation || !activeConversationId) return;
    if (!confirm(`Are you sure you want to block @${activeConversation.peer.username}? Connection will be severed.`)) return;
    setCrackReason("BLOCKED");
    setCrackTitle("Connection Severed");
    setCrackSubtitle(`You have severed your connection with @${activeConversation.peer.username}.`);
    setCrackActive(true);
    try {
      const res = await fetch("/api/connections", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peerId: activeConversation.peer.id }),
      });
      if (res.ok) {
        await fetchListData();
      }
    } catch (e) {
      console.error("Block connected error:", e);
    }
  };

  const handleRespondRequest = async (requestId: string, action: "ACCEPT" | "REJECT") => {
    try {
      const res = await fetch("/api/connections/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });
      if (res.ok) {
        await fetchListData();
        await refreshUser();
      }
    } catch (e) {
      console.error("Respond request error:", e);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 md:px-14 py-8 flex flex-col gap-6">
      {/* Header and Underline Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 hairline-b pb-4">
        <div>
          <span className="eyebrow text-primary block mb-1">INBOX & CONVERSATIONS</span>
          <h1 className="font-sora font-light text-2xl md:text-3xl text-text">
            Messages
          </h1>
        </div>

        {/* Underline Tabs: Messages vs Anonymous vs Requests */}
        <div className="flex items-center gap-7">
          <button
            type="button"
            onClick={() => {
              setTab("conversations");
              setActiveAnonId(null);
            }}
            className={`relative py-2 text-sm font-medium transition-colors ${
              tab === "conversations" ? "text-text" : "text-muted hover:text-text"
            }`}
          >
            <span>Connected ({conversations.length})</span>
            {tab === "conversations" && (
              <motion.div
                layoutId="messages-tab-underline"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("anonymous");
              setActiveConversationId(null);
            }}
            className={`relative py-2 text-sm font-medium transition-colors flex items-center gap-1.5 ${
              tab === "anonymous" ? "text-text" : "text-muted hover:text-text"
            }`}
          >
            <span>Anonymous ({anonConversations.length})</span>
            {tab === "anonymous" && (
              <motion.div
                layoutId="messages-tab-underline"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full"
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
            className={`relative py-2 text-sm font-medium transition-colors flex items-center gap-1.5 ${
              tab === "requests" ? "text-text" : "text-muted hover:text-text"
            }`}
          >
            <span>Requests</span>
            {pendingRequests.length > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-coral inline-block" />
            )}
            {tab === "requests" && (
              <motion.div
                layoutId="messages-tab-underline"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full"
              />
            )}
          </button>
        </div>
      </div>

      {/* TWO-PANE CHAT CONTAINER (340px list + flexible thread) */}
      <div className="hairline rounded-2xl bg-surface-elevated/40 overflow-hidden flex h-[calc(100vh-210px)] min-h-[540px] shadow-sm">
        {/* ================= LEFT PANE: CONVERSATION LIST (340px) ================= */}
        <div
          className={`w-full md:w-[340px] shrink-0 hairline-r flex flex-col bg-surface-elevated/40 ${
            (tab === "anonymous" && activeAnonId) ||
            (tab === "conversations" && activeConversationId)
              ? "hidden md:flex"
              : "flex"
          }`}
        >
          {tab === "anonymous" ? (
            /* Anonymous conversations list */
            <div className="flex-1 overflow-y-auto divide-y divide-border/60">
              {anonConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted flex flex-col items-center gap-2">
                  <Shield className="w-6 h-6 text-muted/60 stroke-[1.5]" />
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
                      className={`w-full p-4 flex items-start gap-3 text-left transition-all ${
                        isSelected
                          ? "bg-primary/10 border-l-[3px] border-primary"
                          : "hover:bg-soft/40 border-l-[3px] border-transparent"
                      }`}
                    >
                      <Avatar isAnonymous size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-sora font-semibold text-xs text-text truncate">
                            {c.partner.displayName}
                          </span>
                          <span className="text-[10px] text-muted tabular-nums">
                            {isEnded ? "Ended" : `${c.myMessageCount}/2 sent`}
                          </span>
                        </div>
                        <p className="text-xs text-muted truncate mt-1">
                          {c.lastMessage?.content || "Conversation started"}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : tab === "requests" ? (
            /* Connection requests list */
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {pendingRequests.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">
                  No pending connection requests.
                </div>
              ) : (
                pendingRequests.map((req) => (
                  <div key={req.id} className="hairline rounded-xl p-3 bg-surface-elevated space-y-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar
                        name={req.sender.displayName}
                        username={req.sender.username}
                        src={req.sender.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/u/${req.sender.username}`}
                          className="font-sora font-semibold text-xs text-text hover:text-primary truncate block"
                        >
                          {req.sender.displayName}
                        </Link>
                        <p className="text-[11px] text-muted truncate">
                          @{req.sender.username} · {req.sender.department || "Student"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRespondRequest(req.id, "ACCEPT")}
                        className="flex-1 py-1 rounded-full bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors shadow-sm"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondRequest(req.id, "REJECT")}
                        className="flex-1 py-1 rounded-full border border-border text-xs text-muted hover:text-coral transition-colors"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            /* Connected chats list */
            <div className="flex-1 overflow-y-auto divide-y divide-border/60">
              {conversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">
                  No connected chats yet. Connect with classmates from the Explore directory!
                </div>
              ) : (
                conversations.map((c) => {
                  const isSelected = activeConversationId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveConversationId(c.id);
                        setCrackActive(false);
                      }}
                      className={`w-full p-4 flex items-start gap-3 text-left transition-all ${
                        isSelected
                          ? "bg-primary/10 border-l-[3px] border-primary"
                          : "hover:bg-soft/40 border-l-[3px] border-transparent"
                      }`}
                    >
                      <Avatar
                        name={c.peer.displayName}
                        username={c.peer.username}
                        src={c.peer.avatarUrl}
                        size="md"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-sora font-semibold text-xs text-text truncate">
                            {c.peer.displayName}
                          </span>
                          {c.lastMessage && (
                            <span className="text-[10px] text-muted tabular-nums">
                              {formatRelativeTime(c.lastMessage.createdAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted truncate mt-1">
                          {c.lastMessage?.content || "Conversation started"}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* ================= RIGHT PANE: THREAD VIEW (Flexible & Bounded) ================= */}
        <div
          className={`flex-1 flex flex-col bg-surface-elevated min-w-0 relative overflow-hidden ${
            (tab === "anonymous" && !activeAnonId) ||
            (tab === "conversations" && !activeConversationId) ||
            tab === "requests"
              ? "hidden md:flex items-center justify-center"
              : "flex"
          }`}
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
              {/* Header */}
              <div className="hairline-b p-3.5 px-5 flex items-center justify-between bg-surface-elevated/70 backdrop-blur-sm z-10">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveAnonId(null)}
                    className="md:hidden p-1.5 text-muted hover:text-text"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <Avatar isAnonymous size="sm" />
                  <div>
                    <h2 className="font-sora font-semibold text-xs text-text">
                      {activeAnonDetail.conversation.partner.displayName}
                    </h2>
                    <p className="text-[11px] text-muted">
                      {activeAnonDetail.conversation.role === "INITIATOR"
                        ? "You initiated this anonymous note"
                        : "Anonymous message received"}
                    </p>
                  </div>
                </div>

                {activeAnonDetail.conversation.status === "ACTIVE" && (
                  <button
                    type="button"
                    onClick={handleBlockAnon}
                    className="text-xs text-muted hover:text-coral transition-colors flex items-center gap-1.5 px-2.5 py-1 rounded-full hover:bg-coral/10"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Block</span>
                  </button>
                )}
              </div>

              {/* Status Strip */}
              <div className="hairline-b px-5 py-2 bg-soft/20 text-[11px] text-muted flex items-center justify-between">
                <span>
                  {activeAnonDetail.conversation.status !== "ACTIVE"
                    ? "Conversation concluded"
                    : activeAnonDetail.conversation.isUnlocked
                    ? "Unlimited messaging unlocked"
                    : `${activeAnonDetail.conversation.myMessageCount} of 2 messages sent`}
                </span>
                <span className="flex items-center gap-1">
                  <Shield className="w-3 h-3 text-primary" />
                  <span>Protected by CampusLoop</span>
                </span>
              </div>

              {/* Messages Body */}
              <div className="flex-1 p-5 overflow-y-auto space-y-4">
                {activeAnonDetail.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.isMine ? "items-end" : "items-start"}`}
                  >
                    {!m.isMine && (
                      <span className="text-[10px] text-muted mb-1 px-1 font-medium">
                        {m.senderLabel}
                      </span>
                    )}
                    <div
                      className={`px-4 py-2.5 text-sm leading-relaxed max-w-[80%] whitespace-pre-wrap ${
                        m.isMine
                          ? "bg-primary text-on-primary rounded-2xl rounded-br-xs shadow-sm"
                          : "bg-surface-elevated hairline text-text rounded-2xl rounded-bl-xs shadow-sm"
                      }`}
                    >
                      {m.content}
                    </div>
                    <span className="text-[10px] text-muted mt-1 px-1 tabular-nums">
                      {formatRelativeTime(m.createdAt)}
                    </span>
                  </div>
                ))}

                {/* Consent Card when 2-message cap is reached */}
                {activeAnonDetail.conversation.status === "ACTIVE" &&
                  !activeAnonDetail.conversation.isUnlocked &&
                  (activeAnonDetail.conversation.myMessageCount >= 2 ||
                    activeAnonDetail.conversation.otherMessageCount >= 2) && (
                    <div className="hairline rounded-2xl p-4 bg-soft/40 space-y-3 my-4">
                      <div className="flex items-start gap-2.5">
                        <Lock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <div>
                          <h4 className="font-sora font-semibold text-xs text-text">
                            Message limit reached (2/2)
                          </h4>
                          <p className="text-xs text-muted mt-0.5 leading-relaxed">
                            Enjoying this anonymous conversation? Continue Anonymously. Both participants must agree to unlock.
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
                            Decline & End
                          </button>
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-primary/10 text-primary text-xs flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>You agreed! Awaiting peer&apos;s consent to unlock.</span>
                        </div>
                      )}
                    </div>
                  )}

                {/* Unlocked banner */}
                {activeAnonDetail.conversation.isUnlocked && (
                  <div className="p-3 rounded-xl bg-green/10 text-green text-xs flex items-center gap-2">
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Mutual consent granted! Unlimited messages unlocked.</span>
                  </div>
                )}

                {/* Ended or Blocked banner */}
                {(activeAnonDetail.conversation.status === "ENDED" ||
                  activeAnonDetail.conversation.status === "BLOCKED") && (
                  <div className="p-3 rounded-xl bg-coral/10 border border-coral/20 text-coral text-xs flex items-center gap-2">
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

              {/* Composer */}
              {activeAnonDetail.conversation.status === "ACTIVE" ? (
                <form onSubmit={handleSendAnonMessage} className="hairline-t p-3.5 px-5 flex items-center gap-2 bg-surface-elevated/70">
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
                        ? "Limit reached · Awaiting mutual consent"
                        : "Type your message..."
                    }
                    className="flex-1 rounded-full border border-input-border bg-input-bg px-4 py-2.5 text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 transition"
                  />
                  <button
                    type="submit"
                    disabled={
                      isSendingAnon ||
                      !newAnonMessage.trim() ||
                      (!activeAnonDetail.conversation.isUnlocked &&
                        activeAnonDetail.conversation.myMessageCount >= 2)
                    }
                    className="p-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="hairline-t p-3 px-5 text-center text-xs text-muted bg-soft/20">
                  Conversation concluded · Messages archived
                </div>
              )}
            </>
          ) : tab === "conversations" && activeConversation ? (
            /* Connected Chat Thread */
            <>
              {/* Header */}
              <div className="hairline-b p-3.5 px-5 flex items-center justify-between bg-surface-elevated/70 backdrop-blur-sm z-10">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveConversationId(null)}
                    className="md:hidden p-1.5 text-muted hover:text-text"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <Avatar
                    name={activeConversation.peer.displayName}
                    username={activeConversation.peer.username}
                    src={activeConversation.peer.avatarUrl}
                    size="sm"
                  />
                  <div>
                    <h2 className="font-sora font-semibold text-xs text-text">
                      {activeConversation.peer.displayName}
                    </h2>
                    <p className="text-[11px] text-muted">
                      @{activeConversation.peer.username}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Link
                    href={`/u/${activeConversation.peer.username}`}
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    View Profile
                  </Link>
                  <button
                    type="button"
                    onClick={handleBlockConnected}
                    className="text-xs text-muted hover:text-coral transition-colors flex items-center gap-1.5 px-2.5 py-1 rounded-full hover:bg-coral/10"
                    title="Sever connection"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Block</span>
                  </button>
                </div>
              </div>

              {/* Messages Body */}
              <div className="flex-1 p-5 overflow-y-auto space-y-4">
                {activeConversation.messages.length === 0 ? (
                  <div className="m-auto text-center p-8 text-xs text-muted">
                    Connected! Say hello to {activeConversation.peer.displayName}.
                  </div>
                ) : (
                  activeConversation.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.isSender ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`px-4 py-2.5 text-sm leading-relaxed max-w-[80%] whitespace-pre-wrap ${
                          m.isSender
                            ? "bg-primary text-on-primary rounded-2xl rounded-br-xs shadow-sm"
                            : "bg-surface-elevated hairline text-text rounded-2xl rounded-bl-xs shadow-sm"
                        }`}
                      >
                        {m.content}
                      </div>
                      <span className="text-[10px] text-muted mt-1 px-1 tabular-nums flex items-center gap-1">
                        <span>{formatRelativeTime(m.createdAt)}</span>
                        {m.isSender && (
                          m.isRead ? (
                            <CheckCheck className="w-3 h-3 text-primary shrink-0" />
                          ) : (
                            <Check className="w-3 h-3 text-muted shrink-0" />
                          )
                        )}
                      </span>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form onSubmit={handleSendMessage} className="hairline-t p-3.5 px-5 flex items-center gap-2 bg-surface-elevated/70">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={`Message @${activeConversation.peer.username}...`}
                  className="flex-1 rounded-full border border-input-border bg-input-bg px-4 py-2.5 text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                />
                <button
                  type="submit"
                  disabled={isSending || !newMessage.trim()}
                  className="p-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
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
