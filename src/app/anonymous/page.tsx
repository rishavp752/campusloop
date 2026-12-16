"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import PostCard, { PostItem } from "@/components/posts/PostCard";
import CreatePostModal from "@/components/posts/CreatePostModal";
import Link from "next/link";
import { motion } from "framer-motion";
import { BarChart2, Send, Shield } from "lucide-react";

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
  const [categoryFilter, setCategoryFilter] = useState<"all" | "confession" | "hot take" | "question" | "crush">("all");
  const [inlineTag, setInlineTag] = useState<"confession" | "hot take" | "question" | "crush">("confession");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Inline Composer state
  const [inlineContent, setInlineContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchPosts = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/posts?tab=${tab}`);
      const data = await res.json();
      if (res.ok) {
        setPosts(data.posts || []);
      }
    } catch (e) {
      console.error("Posts fetch error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, [tab]);

  const handleInlineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineContent.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: `[${inlineTag}] ${inlineContent.trim()}` }),
      });
      if (res.ok) {
        setInlineContent("");
        fetchPosts();
      }
    } catch {
      // fallback
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[620px] mx-auto px-6 py-8 md:py-12 flex flex-col gap-6">
      {/* Header */}
      <div>
        <span className="eyebrow text-primary block mb-2">CAMPUS CONVERSATIONS</span>
        <h1 className="font-sora font-light text-3xl md:text-5xl tracking-[-0.03em] text-text">
          Campus Buzz
        </h1>
        <p className="text-sm text-muted mt-2">
          Real conversations, honest polls, student experiences. 100% anonymous author identities.
        </p>
      </div>

      {/* Minimal Inline Composer (Top) */}
      {user ? (
        <div className="hairline rounded-2xl p-4 bg-input-bg border border-input-border space-y-3 shadow-sm">
          <form onSubmit={handleInlineSubmit}>
            {/* Inline tag picker */}
            <div className="flex items-center gap-1.5 mb-2 flex-wrap">
              {(["confession", "hot take", "question", "crush"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setInlineTag(t)}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize border transition-all ${
                    inlineTag === t
                      ? "border-primary bg-primary/20 text-primary"
                      : "border-border/60 text-muted hover:text-text"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <textarea
              value={inlineContent}
              onChange={(e) => setInlineContent(e.target.value)}
              placeholder={`Share an anonymous ${inlineTag} with campus...`}
              rows={2}
              className="w-full bg-transparent border-none text-sm text-input-text placeholder:text-input-placeholder focus:outline-none resize-none font-sora"
            />
            <div className="flex items-center justify-between pt-2 border-t border-border/50">
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="flex items-center gap-1.5 text-xs text-muted hover:text-primary transition-colors"
              >
                <BarChart2 className="w-4 h-4 stroke-[2]" />
                <span>Create with Poll</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting || !inlineContent.trim()}
                className="px-4 py-1.5 rounded-full bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm"
              >
                {isSubmitting ? "Posting..." : "Post"}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="hairline rounded-2xl p-4 bg-soft/20 flex items-center justify-between text-xs">
          <span className="text-muted">Sign in with your AEC account to share or vote.</span>
          <Link
            href="/login"
            className="px-4 py-1.5 rounded-full bg-primary text-on-primary font-medium hover:bg-primary-hover transition-colors"
          >
            Log in
          </Link>
        </div>
      )}

      {/* Underline Tabs: Latest, Trending, Polls */}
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
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Category Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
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
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
              categoryFilter === cat.id
                ? "border-primary bg-primary text-on-primary shadow-sm"
                : "border-border text-muted hover:text-text hover:bg-soft/40"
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
                <div className="w-8 h-8 rounded-full bg-soft/40" />
                <div className="h-4 w-32 bg-soft/40 rounded" />
              </div>
              <div className="h-6 w-full bg-soft/40 rounded" />
              <div className="h-4 w-3/4 bg-soft/40 rounded" />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="py-20 text-center text-muted">
          <p className="font-sora text-base">Quiet on campus tonight. Start something.</p>
        </div>
      ) : (
        <div className="flex flex-col pt-2">
          {posts
            .filter((p) => {
              if (categoryFilter === "all") return true;
              const match = p.content.match(/^\[(confession|hot take|question|crush)\]/i);
              if (!match) return categoryFilter === "confession";
              return match[1].toLowerCase() === categoryFilter;
            })
            .map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
        </div>
      )}

      {/* Full Modal Composer */}
      <CreatePostModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => {
          setIsCreateOpen(false);
          fetchPosts();
        }}
      />
    </div>
  );
}
