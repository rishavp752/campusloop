"use client";

import React, { useState } from "react";
import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { invalidateCache } from "@/lib/fast-cache";
import {
  Shield,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface PollOption {
  id: string;
  text: string;
  votesCount: number;
  percentage: number;
}

interface PollData {
  id: string;
  question: string;
  expiresAt: string;
  isExpired: boolean;
  totalVotes: number;
  userSelectedOptionId: string | null;
  options: PollOption[];
}

export interface PostItem {
  id: string;
  content: string;
  createdAt: string;
  isAnonymous: boolean;
  author: {
    isAnonymous: boolean;
    label: string;
    badge: string;
  };
  commentsCount: number;
  reactionsCount: number;
  reactionCounts: Record<string, number>;
  userReactions: string[];
  poll: PollData | null;
}

const REACTION_CONFIG: { type: string; label: string }[] = [
  { type: "FIRE", label: "Resonate" },
  { type: "LOVE", label: "Support" },
  { type: "HAHA", label: "Relatable" },
];

const TAG_LABELS: Record<string, string> = {
  confession: "Confession",
  "hot take": "Hot Take",
  question: "Question",
  crush: "Crush Note",
};

export default function PostCard({ post }: { post: PostItem }) {
  const { user } = useAuth();
  const [reactions, setReactions] = useState(post.reactionCounts || {});
  const [userReactions, setUserReactions] = useState<string[]>(post.userReactions || []);
  const [poll, setPoll] = useState<PollData | null>(post.poll);
  const [isVotingPoll, setIsVotingPoll] = useState(false);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);
  const [commentInput, setCommentInput] = useState("");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pendingReactionsRef = React.useRef<Set<string>>(new Set());

  const handleReaction = async (type: string) => {
    if (!user) {
      setErrorMessage("Please sign in to react to posts.");
      return;
    }
    if (pendingReactionsRef.current.has(type)) return;
    pendingReactionsRef.current.add(type);

    setErrorMessage(null);
    const prevUserReactions = userReactions;
    const prevReactions = reactions;

    const isCurrentActive = userReactions.includes(type);
    const updatedUserReactions = isCurrentActive
      ? userReactions.filter((r) => r !== type)
      : [...userReactions, type];

    const currentCount = reactions[type] || 0;
    const updatedCount = isCurrentActive ? Math.max(0, currentCount - 1) : currentCount + 1;

    setUserReactions(updatedUserReactions);
    setReactions((prev) => ({ ...prev, [type]: updatedCount }));

    try {
      const res = await fetch(`/api/posts/${post.id}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, emojiType: type }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setUserReactions(prevUserReactions);
        setReactions(prevReactions);
        setErrorMessage(data?.error || "Could not update reaction.");
        return;
      }
      if (data?.reactionCounts) {
        setReactions(data.reactionCounts);
      }
      if (Array.isArray(data?.userReactions)) {
        setUserReactions(data.userReactions);
      }
      invalidateCache("posts:");
    } catch {
      setUserReactions(prevUserReactions);
      setReactions(prevReactions);
      setErrorMessage("Network error while updating reaction.");
    } finally {
      pendingReactionsRef.current.delete(type);
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!user) {
      setErrorMessage("Please sign in to participate in campus polls.");
      return;
    }
    if (!poll || poll.isExpired || poll.userSelectedOptionId === optionId || isVotingPoll) return;

    const prevPoll = poll;
    const isSwitch = Boolean(poll.userSelectedOptionId);
    const nextTotal = isSwitch ? poll.totalVotes : poll.totalVotes + 1;
    const nextOptions = poll.options.map((opt) => {
      let nextVotes = opt.votesCount;
      if (opt.id === poll.userSelectedOptionId) nextVotes = Math.max(0, nextVotes - 1);
      if (opt.id === optionId) nextVotes += 1;
      return {
        ...opt,
        votesCount: nextVotes,
        percentage: nextTotal > 0 ? Math.round((nextVotes / nextTotal) * 100) : 0,
      };
    });

    setErrorMessage(null);
    setIsVotingPoll(true);
    setPoll({
      ...poll,
      totalVotes: nextTotal,
      userSelectedOptionId: optionId,
      options: nextOptions,
    });

    try {
      const res = await fetch(`/api/posts/${post.id}/poll-vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId, pollOptionId: optionId }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.poll) {
        setPoll(data.poll);
        invalidateCache("posts:");
      } else if (res.ok && data?.options) {
        setPoll((prev) =>
          prev
            ? {
                ...prev,
                totalVotes: data.totalVotes ?? prev.totalVotes,
                userSelectedOptionId: data.selectedOptionId ?? optionId,
                options: data.options,
              }
            : prev
        );
        invalidateCache("posts:");
      } else {
        setPoll(prevPoll);
        setErrorMessage(data?.error || "Failed to cast poll vote.");
      }
    } catch {
      setPoll(prevPoll);
      setErrorMessage("Failed to cast poll vote.");
    } finally {
      setIsVotingPoll(false);
    }
  };

  const loadComments = async () => {
    if (showComments) {
      setShowComments(false);
      return;
    }
    setShowComments(true);
    setIsLoadingComments(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/comments`);
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setComments(data.comments || []);
      } else {
        setErrorMessage(data?.error || "Failed to load replies.");
      }
    } catch {
      setErrorMessage("Failed to load replies.");
    } finally {
      setIsLoadingComments(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setErrorMessage("Please sign in to comment.");
      return;
    }
    if (!commentInput.trim() || isSubmittingComment) return;

    setErrorMessage(null);
    setIsSubmittingComment(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentInput.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.comment) {
        setComments((prev) => [...prev, data.comment]);
        setCommentsCount((prev) => prev + 1);
        setCommentInput("");
        invalidateCache("posts:");
      } else {
        setErrorMessage(data?.error || "Could not submit comment.");
      }
    } catch {
      setErrorMessage("Could not submit comment.");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const timeAgo = formatRelativeTime(post.createdAt);

  let tag = "confession";
  let displayContent = post.content;
  const tagMatch = post.content.match(/^\[(confession|hot take|question|crush)\]\s*/i);
  if (tagMatch) {
    tag = tagMatch[1].toLowerCase();
    displayContent = post.content.slice(tagMatch[0].length);
  }

  return (
    <article className="hairline-b pb-7 mb-7 last:border-b-0">
      {/* Header Row: Clean Unboxed Metadata */}
      <div className="flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-soft flex items-center justify-center text-primary shrink-0 border border-border">
            <Shield className="w-4 h-4 stroke-[1.8]" />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <span className="font-display font-semibold text-sm text-text">
              Anonymous Student
            </span>
            <span className="text-muted">·</span>
            <span className="text-muted">{timeAgo}</span>
            <span className="text-muted">·</span>
            <span className="text-primary font-medium">{TAG_LABELS[tag] || "Note"}</span>
          </div>
        </div>
      </div>

      {/* Body Prose */}
      <div className="my-3.5">
        <p className="font-display font-normal text-[16px] md:text-[18px] leading-[1.6] tracking-[-0.01em] text-text whitespace-pre-line">
          {displayContent}
        </p>
      </div>

      {/* Poll (if attached) */}
      {poll && (
        <div className="my-4 space-y-2 max-w-xl">
          {poll.question && (
            <p className="font-sans font-medium text-sm text-text mb-2.5">
              {poll.question}
            </p>
          )}

          <div className="space-y-2">
            {poll.options.map((opt) => {
              const isSelected = poll.userSelectedOptionId === opt.id;
              const hasVoted = Boolean(poll.userSelectedOptionId);

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isSelected || isVotingPoll || poll.isExpired}
                  onClick={() => handleVotePoll(opt.id)}
                  className={`relative w-full text-left rounded-lg overflow-hidden py-2.5 px-4 flex items-center justify-between text-sm transition-colors ${
                    isSelected
                      ? "border border-primary font-medium"
                      : "border border-border hover:border-muted"
                  }`}
                >
                  <div
                    style={{ width: `${hasVoted ? opt.percentage : 0}%` }}
                    className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                      isSelected ? "bg-primary/15" : "bg-soft"
                    }`}
                  />

                  <span className="relative z-10 text-text truncate pr-2 flex items-center gap-2">
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                    )}
                    {opt.text}
                  </span>

                  {hasVoted && (
                    <span className="relative z-10 font-mono text-xs text-muted tabular-nums shrink-0">
                      {opt.percentage}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted pt-1 font-mono tabular-nums">
            <span>{poll.totalVotes} votes cast</span>
            <span>{poll.isExpired ? "Poll concluded" : "Active poll"}</span>
          </div>
        </div>
      )}

      {/* Reaction Row */}
      <div className="flex items-center justify-between text-xs pt-1">
        <div className="flex items-center gap-3">
          {REACTION_CONFIG.map(({ type, label }) => {
            const count = reactions[type] || 0;
            const isActive = userReactions.includes(type);

            return (
              <button
                key={type}
                type="button"
                onClick={() => handleReaction(type)}
                className={`transition-all active:scale-95 font-sans cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs ${
                  isActive
                    ? "text-primary font-medium bg-primary/10"
                    : "text-muted hover:text-text hover:bg-soft"
                }`}
              >
                <span>{label}</span>
                <span className="font-mono tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadComments}
          className="text-muted hover:text-text transition-colors text-xs font-medium"
        >
          {commentsCount} {commentsCount === 1 ? "reply" : "replies"}
        </button>
      </div>

      {errorMessage && (
        <p className="text-xs text-coral mt-2 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5" />
          {errorMessage}
        </p>
      )}

      {/* Expandable Comments Section */}
      <AnimatePresence>
        {showComments && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mt-4 pt-4 border-t border-border"
          >
            {user ? (
              <form onSubmit={handleAddComment} className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  maxLength={1000}
                  placeholder="Add a reply..."
                  className="flex-1 bg-input-bg border border-input-border rounded-lg px-3.5 py-2 text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
                <button
                  type="submit"
                  disabled={isSubmittingComment || !commentInput.trim()}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors shrink-0"
                >
                  Reply
                </button>
              </form>
            ) : (
              <p className="text-xs text-muted mb-3">
                <Link href="/login" className="text-primary hover:underline font-medium">
                  Sign in
                </Link>{" "}
                to join this campus discussion.
              </p>
            )}

            {isLoadingComments ? (
              <p className="text-xs text-muted py-2">Loading replies...</p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-muted py-2">No replies yet. Be the first to respond.</p>
            ) : (
              <div className="space-y-3">
                {comments.map((c) => (
                  <div key={c.id} className="text-xs py-1.5 border-b border-border/50 last:border-b-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-text">
                        {c.author?.displayName || c.author?.username || "Campus Student"}
                      </span>
                      <span className="text-muted text-[11px]">
                        · {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-text/90 leading-relaxed font-sans text-sm">
                      {c.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
