"use client";

import React, { useState } from "react";
import SwipeDeck, { DeckCardProfile } from "@/components/deck/SwipeDeck";
import PostCard, { PostItem } from "@/components/posts/PostCard";
import { Layers, MessageSquare } from "lucide-react";

interface HomeDualFeedProps {
  initialCards: DeckCardProfile[];
  posts: PostItem[];
}

export default function HomeDualFeed({ initialCards, posts }: HomeDualFeedProps) {
  const [mode, setMode] = useState<"deck" | "feed">("deck");

  return (
    <div className="w-full flex flex-col">
      {/* Clean Segmented Mode Switcher — 0ms instant toggle */}
      <div className="flex items-center gap-1 mb-7 p-1 rounded-xl bg-soft w-fit">
        <button
          type="button"
          onClick={() => setMode("deck")}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium transition-colors active:scale-[0.98] ${
            mode === "deck"
              ? "bg-surface-elevated text-text shadow-sm"
              : "text-muted hover:text-text"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Swipe Deck</span>
        </button>

        <button
          type="button"
          onClick={() => setMode("feed")}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium transition-colors active:scale-[0.98] ${
            mode === "feed"
              ? "bg-surface-elevated text-text shadow-sm"
              : "text-muted hover:text-text"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Hive Feed</span>
        </button>
      </div>

      {/* Instant 0ms Content View */}
      {mode === "deck" ? (
        <div className="w-full pt-1">
          <SwipeDeck initialCards={initialCards} />
        </div>
      ) : (
        <div className="w-full flex flex-col">
          {posts.length === 0 ? (
            <div className="py-16 text-center text-muted border border-border rounded-xl bg-surface-elevated">
              <p className="font-display font-medium text-base text-text">
                No buzz posts yet.
              </p>
              <p className="text-xs mt-1">
                Be the first to share something with campus.
              </p>
            </div>
          ) : (
            posts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}
    </div>
  );
}
