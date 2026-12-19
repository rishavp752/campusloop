"use client";

import React, { useState } from "react";
import SwipeDeck, { DeckCardProfile } from "@/components/deck/SwipeDeck";
import PostCard, { PostItem } from "@/components/posts/PostCard";
import { Layers, MessageSquare } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface HomeDualFeedProps {
  initialCards: DeckCardProfile[];
  posts: PostItem[];
}

export default function HomeDualFeed({ initialCards, posts }: HomeDualFeedProps) {
  const [mode, setMode] = useState<"deck" | "feed">("deck");

  return (
    <div className="w-full flex flex-col">
      {/* Clean Segmented Mode Switcher */}
      <div className="flex items-center gap-1 mb-7 p-1 rounded-lg bg-soft w-fit">
        <button
          type="button"
          onClick={() => setMode("deck")}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-medium transition-colors ${
            mode === "deck"
              ? "bg-surface-elevated text-text shadow-subtle"
              : "text-muted hover:text-text"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Swipe Deck</span>
        </button>

        <button
          type="button"
          onClick={() => setMode("feed")}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-medium transition-colors ${
            mode === "feed"
              ? "bg-surface-elevated text-text shadow-subtle"
              : "text-muted hover:text-text"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Campus Feed</span>
        </button>
      </div>

      {/* Dynamic Content View */}
      <AnimatePresence mode="wait">
        {mode === "deck" ? (
          <motion.div
            key="deck-mode"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="w-full pt-1"
          >
            <SwipeDeck initialCards={initialCards} />
          </motion.div>
        ) : (
          <motion.div
            key="feed-mode"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="w-full flex flex-col"
          >
            {posts.length === 0 ? (
              <div className="py-16 text-center text-muted border border-border rounded-xl bg-surface-elevated">
                <p className="font-display font-medium text-base text-text">
                  No campus posts yet.
                </p>
                <p className="text-xs mt-1">
                  Be the first to share something with campus.
                </p>
              </div>
            ) : (
              posts.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
