"use client";

import React, { useState } from "react";
import { formatRelativeTime } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import {
  Shield,
  MessageSquare,
  Send,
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
  { type: "FIRE", label: "Fire" },
  { type: "LOVE", label: "Love" },
  { type: "HAHA", label: "Haha" },
];

export default function PostCard({ post }: { post: PostItem }) {
  const { user } = useAuth();
  const [reactions, setReactions] = useState(post.reactionCounts || {});
  const [userReactions, setUserReactions] = useState<string[]>(post.userReactions || []);
  const [poll, setPoll] = useState<PollData | null>(post.poll);
  const [isVotingPoll, setIsVotingPoll] = useState(false);

  // Comments state
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);
  const [commentInput, setCommentInput] = useState("");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleReaction = async (type: string) => {
    if (!user) {
      setErrorMessage("Please sign in to react to posts.");
      return;
    }

    const isCurrentActive = userReactions.includes(type);
    const updatedUserReactions = isCurrentActive
      ? userReactions.filter((r) => r !== type)
      : [...userReactions, type];

    const currentCount = reactions[type] || 0;
    const updatedCount = isCurrentActive ? Math.max(0, currentCount - 1) : currentCount + 1;

    setUserReactions(updatedUserReactions);
    setReactions((prev) => ({ ...prev, [type]: updatedCount }));

    try {
      await fetch(`/api/posts/${post.id}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
    } catch {
      // rollback
      setUserReactions(userReactions);
      setReactions(reactions);
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!user) {
      setErrorMessage("Please sign in to participate in campus polls.");
      return;
    }
    if (!poll || poll.isExpired || poll.userSelectedOptionId) return;

    setIsVotingPoll(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/poll-vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId }),
      });
      const data = await res.json();
      if (res.ok && data.poll) {
        setPoll(data.poll);
      }
    } catch {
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
    try {
      const res = await fetch(`/api/posts/${post.id}/comments`);
      const data = await res.json();
      if (res.ok) {
        setComments(data.comments || []);
      }
    } catch {
      // fail silently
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
    if (!commentInput.trim()) return;

    setIsSubmittingComment(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.comment) {
        setComments((prev) => [data.comment, ...prev]);
        setCommentsCount((prev) => prev + 1);
        setCommentInput("");
      }
    } catch {
      setErrorMessage("Could not submit comment.");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const timeAgo = formatRelativeTime(post.createdAt);

  // Extract category tag if present (e.g. "[hot take] ...", "[crush] ...")
  let tag: "confession" | "hot take" | "question" | "crush" = "confession";
  let displayContent = post.content;
  const tagMatch = post.content.match(/^\[(confession|hot take|question|crush)\]\s*/i);
  if (tagMatch) {
    tag = tagMatch[1].toLowerCase() as any;
    displayContent = post.content.slice(tagMatch[0].length);
  }

  const TAG_STYLES: Record<string, string> = {
    confession: "border-[#b98cff]/35 bg-[#b98cff]/12 text-[#d8b4fe]",
    "hot take": "border-coral/35 bg-coral/12 text-coral",
    question: "border-[#38bdf8]/35 bg-[#38bdf8]/12 text-[#7dd3fc]",
    crush: "border-[#f472b6]/35 bg-[#f472b6]/12 text-[#fbcfe8]",
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="hairline-b pb-7 mb-7 last:border-b-0"
    >
      {/* Header Row: 32px mask icon, "Anonymous Student", Tag Badge, "· 58m · AEC" */}
      <div className="flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-soft flex items-center justify-center text-primary shrink-0 border border-border/40">
            <Shield className="w-4 h-4 stroke-[2]" />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-sans font-semibold text-sm text-text">
              Anonymous Student
            </span>
            <span className="text-muted text-xs">
              · {timeAgo} · AEC
            </span>
          </div>
        </div>

        {/* Category Tag Pill */}
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold tracking-wide uppercase border ${
            TAG_STYLES[tag] || TAG_STYLES.confession
          }`}
        >
          {tag}
        </span>
      </div>

      {/* Body: Sora 400, 20px desktop / 17px mobile, line-height 1.55 */}
      <div className="my-3.5">
        <p className="font-sora font-normal text-[17px] md:text-[20px] leading-[1.55] tracking-[-0.01em] text-text whitespace-pre-line">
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
                  disabled={hasVoted || isVotingPoll}
                  onClick={() => handleVotePoll(opt.id)}
                  className={`relative w-full text-left rounded-xl overflow-hidden py-3 px-4 flex items-center justify-between text-sm transition-all ${
                    isSelected
                      ? "border border-primary font-medium"
                      : "border border-border/60 hover:border-border"
                  }`}
                >
                  {/* Soft fill bar */}
                  <div
                    style={{ width: `${hasVoted ? opt.percentage : 0}%` }}
                    className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                      isSelected ? "bg-primary/20" : "bg-soft"
                    }`}
                  />

                  {/* Label */}
                  <span className="relative z-10 text-text truncate pr-2 flex items-center gap-2">
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                    )}
                    {opt.text}
                  </span>

                  {/* Percentage */}
                  {hasVoted && (
                    <span className="relative z-10 font-sora font-normal text-xs text-muted tabular-nums shrink-0">
                      {opt.percentage}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted pt-1">
            <span>{poll.totalVotes} votes cast</span>
            {poll.isExpired ? (
              <span>Poll concluded</span>
            ) : (
              <span>Active poll</span>
            )}
          </div>
        </div>
      )}

      {/* Reaction Row: plain text reactions + comment count on right */}
      <div className="flex items-center justify-between text-[13px] pt-1">
        <div className="flex items-center gap-4">
          {REACTION_CONFIG.map(({ type, label }) => {
            const count = reactions[type] || 0;
            const isActive = userReactions.includes(type);

            return (
              <motion.button
                key={type}
                type="button"
                whileTap={{ scale: 0.86 }}
                whileHover={{ scale: 1.05 }}
                transition={{ type: "spring", stiffness: 500, damping: 22 }}
                onClick={() => handleReaction(type)}
                className={`transition-all font-sans cursor-pointer flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${
                  isActive
                    ? "text-primary font-medium bg-primary/10"
                    : "text-muted hover:text-text hover:bg-soft/50"
                }`}
              >
                <span>{label}</span>{" "}
                <span className="tabular-nums">{count}</span>
              </motion.button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadComments}
          className="text-muted hover:text-text transition-colors text-xs"
        >
          {commentsCount} {commentsCount === 1 ? "comment" : "comments"}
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
            className="overflow-hidden mt-4 pt-4 border-t border-border/50"
          >
            {/* Comment composer */}
            {user ? (
              <form onSubmit={handleAddComment} className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Add a reply..."
                  className="flex-1 bg-input-bg border border-input-border rounded-full px-4 py-2 text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
                <button
                  type="submit"
                  disabled={isSubmittingComment || !commentInput.trim()}
                  className="px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm shrink-0"
                >
                  Reply
                </button>
              </form>
            ) : (
              <p className="text-xs text-muted mb-3">
                <a href="/login" className="text-primary hover:underline">
                  Log in
                </a>{" "}
                to join this campus discussion.
              </p>
            )}

            {/* Comments list */}
            {isLoadingComments ? (
              <p className="text-xs text-muted py-2">Loading discussion...</p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-muted py-2">No replies yet. Be the first to chime in.</p>
            ) : (
              <div className="space-y-3">
                {comments.map((c) => (
                  <div key={c.id} className="text-xs py-1.5 border-b border-border/30 last:border-b-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-text">
                        {c.author?.displayName || c.author?.username || "AEC Student"}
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
    </motion.article>
  );
}
