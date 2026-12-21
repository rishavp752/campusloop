"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import PostCard, { PostItem } from "@/components/posts/PostCard";
import CreatePostModal from "@/components/posts/CreatePostModal";
import Link from "next/link";
import { motion } from "framer-motion";
import { BarChart2, AlertCircle } from "lucide-react";
import { getCached, setCached, invalidateCache } from "@/lib/fast-cache";

const TABS = [
  { id: "latest", label: "Latest" },
  { id: "trending", label: "Trending" },
  { id: "polls", label: "Polls" },
];

export default function AnonymousFeedPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [tab, setTab] = useState<"latest" | "trending" | "polls">("latest");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | "confession" | "hot take" | "question" | "crush"
  >("all");
  const [inlineTag, setInlineTag] = useState<
    "confession" | "hot take" | "question" | "crush"
  >("confession");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [inlineContent, setInlineContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const fetchPosts = async (forceRefresh = false, signal?: AbortSignal) => {
    const cacheKey = `posts:${tab}`;
    const cached = !forceRefresh ? getCached<PostItem[]>(cacheKey, true) : null;
    if (cached) {
      setPosts(cached.data);
      setIsLoading(false);
      if (cached.isFresh) return;
    } else if (!forceRefresh) {
      setIsLoading(true);
    }

    try {
      const res = await fetch(`/api/posts?tab=${tab}`, { signal });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const list = data.posts || [];
        setPosts(list);
        setCached(cacheKey, list, 20_000);
      } else if (!cached) {
        setErrorMsg(data.error || "Could not load campus buzz posts.");
      }
    } catch (e: any) {
      if (e?.name !== "AbortError" && !cached) {
        console.error("Posts fetch error:", e);
        setErrorMsg("Network error loading posts. Please try again.");
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchPosts(false, controller.signal);
    return () => controller.abort();
  }, [tab]);

  useEffect(() => {
    const onPostsUpdated = () => {
      invalidateCache("posts:");
      fetchPosts(true);
    };
    window.addEventListener("hive:posts-updated", onPostsUpdated);
    return () => window.removeEventListener("hive:posts-updated", onPostsUpdated);
  }, [tab]);

  const handleInlineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineContent.trim() || isSubmitting) return;

    setErrorMsg(null);
    setNoticeMsg(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: `[${inlineTag}] ${inlineContent.trim()}` }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setInlineContent("");
        if (data.censored) {
          setNoticeMsg("Post published! Inappropriate words were replaced with *******.");
          setTimeout(() => setNoticeMsg(null), 5000);
        }
        invalidateCache("posts:");
        fetchPosts(true);
      } else {
        setErrorMsg(data.error || "Failed to publish post.");
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredPosts = posts.filter((p) => {
    if (categoryFilter === "all") return true;
    const match = p.content.match(/^\[(confession|hot take|question|crush)\]/i);
    if (!match) return categoryFilter === "confession";
    return match[1].toLowerCase() === categoryFilter;
  });

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 md:py-12 flex flex-col gap-6 md:gap-7">
      {/* Header — 0ms instant mount */}
      <div>
        <p className="text-xs font-medium text-primary mb-2">
          Campus Conversations
        </p>
        <h1 className="font-display font-bold text-3xl md:text-5xl tracking-tight text-text">
          Hive Buzz
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Candid discussions, student polls, and honest campus updates. Identities stay hidden—vulgar words are automatically masked as *******.
        </p>
      </div>

      {/* Inline Composer */}
      {user ? (
        <div className="hairline rounded-2xl p-4 bg-surface-elevated space-y-3">
          <form onSubmit={handleInlineSubmit}>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-soft w-fit max-w-full overflow-x-auto no-scrollbar mb-3">
              {(["confession", "hot take", "question", "crush"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setInlineTag(t)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                    inlineTag === t
                      ? "bg-surface-elevated text-text shadow-subtle"
                      : "text-muted hover:text-text"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <textarea
              value={inlineContent}
              maxLength={2000}
              onChange={(e) => {
                setInlineContent(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={`Share an anonymous ${inlineTag} with campus...`}
              rows={2}
              className="w-full bg-transparent border-none text-sm text-input-text placeholder:text-input-placeholder focus:outline-none resize-none"
            />
            {errorMsg && (
              <div className="mb-2 flex items-center gap-1.5 text-xs text-coral">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {noticeMsg && (
              <div className="mb-2 text-xs text-primary font-medium">
                {noticeMsg}
              </div>
            )}
            <div className="flex items-center justify-between pt-3 border-t border-border">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(true)}
                  className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-primary transition-colors"
                >
                  <BarChart2 className="w-4 h-4 stroke-[1.8]" />
                  <span>Attach a poll</span>
                </button>
                <span className="text-[11px] text-muted tabular-nums">
                  {inlineContent.length}/2000
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !inlineContent.trim()}
                className="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
              >
                {isSubmitting ? "Posting..." : "Publish"}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="hairline rounded-xl p-4 bg-surface-elevated flex items-center justify-between gap-4 text-xs">
          <span className="text-muted">Sign in with your Hive student profile to publish or vote.</span>
          <Link
            href="/login"
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-medium hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0"
          >
            Sign in
          </Link>
        </div>
      )}

      {/* Underline Tabs */}
      <div className="flex items-center gap-7 hairline-b">
        {TABS.map((t) => {
          const isActive = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`relative py-2.5 text-sm font-medium transition-colors ${
                isActive ? "text-text" : "text-muted hover:text-text"
              }`}
            >
              <span>{t.label}</span>
              {isActive && (
                <motion.div
                  layoutId="anon-tabs-underline"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Segmented Category Filter */}
      <div className="flex items-center gap-1 p-1 bg-soft rounded-lg w-fit overflow-x-auto max-w-full no-scrollbar">
        {[
          { id: "all", label: "All Buzz" },
          { id: "confession", label: "Confessions" },
          { id: "hot take", label: "Hot Takes" },
          { id: "question", label: "Questions" },
          { id: "crush", label: "Crushes" },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id as any)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              categoryFilter === cat.id
                ? "bg-surface-elevated text-text shadow-subtle"
                : "text-muted hover:text-text"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Feed List */}
      {isLoading ? (
        <div className="space-y-6 pt-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="hairline-b pb-6 space-y-3 animate-pulse">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-soft" />
                <div className="h-4 w-32 bg-soft rounded" />
              </div>
              <div className="h-6 w-full bg-soft rounded" />
              <div className="h-4 w-3/4 bg-soft rounded" />
            </div>
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="py-20 text-center text-muted border border-border rounded-xl bg-surface-elevated">
          <p className="font-display font-medium text-base text-text">
            {posts.length === 0 ? "No anonymous threads yet." : `No ${categoryFilter} posts yet.`}
          </p>
          <p className="text-xs text-muted mt-1">
            {posts.length === 0
              ? "Be the first to share a note or start a campus poll."
              : "Try switching filters or be the first to share one."}
          </p>
          {categoryFilter !== "all" && (
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className="mt-4 px-4 py-2 rounded-lg border border-border text-xs font-medium text-text hover:bg-soft transition-colors"
            >
              Show All Buzz
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col pt-2">
          {filteredPosts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      <CreatePostModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => {
          setIsCreateOpen(false);
          invalidateCache("posts:");
          fetchPosts(true);
        }}
      />
    </div>
  );
}
