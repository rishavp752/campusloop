"use client";

import React, { useState } from "react";
import SwipeDeck, { DeckCardProfile } from "@/components/deck/SwipeDeck";
import PostCard, { PostItem } from "@/components/posts/PostCard";
import { Sparkles, MessageSquare } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface HomeDualFeedProps {
  initialCards: DeckCardProfile[];
  posts: PostItem[];
}

export default function HomeDualFeed({ initialCards, posts }: HomeDualFeedProps) {
  const [mode, setMode] = useState<"deck" | "feed">("deck");

  return (
    <div className="w-full flex flex-col">
      {/* Dual Mode Switcher Pill */}
      <div className="flex items-center gap-1.5 mb-7 p-1 rounded-full bg-soft/40 hairline max-w-fit">
        <button
          type="button"
          onClick={() => setMode("deck")}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
            mode === "deck"
              ? "bg-primary text-on-primary shadow-sm scale-100"
              : "text-muted hover:text-text"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Swipe Deck</span>
        </button>

        <button
          type="button"
          onClick={() => setMode("feed")}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
            mode === "feed"
              ? "bg-primary text-on-primary shadow-sm scale-100"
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
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="w-full pt-1"
          >
            <SwipeDeck initialCards={initialCards} />
          </motion.div>
        ) : (
          <motion.div
            key="feed-mode"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="w-full flex flex-col"
          >
            {posts.length === 0 ? (
              <div className="py-16 text-center text-muted">
                <p className="font-display text-base">No campus posts yet.</p>
                <p className="text-xs mt-1">Be the first to share something with campus.</p>
              </div>
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                />
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
