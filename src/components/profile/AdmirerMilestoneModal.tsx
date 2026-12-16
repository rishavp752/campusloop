"use client";

import React, { useEffect } from "react";
import { Heart, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";

interface AdmirerMilestoneModalProps {
  milestone: number | null;
  isOpen: boolean;
  onClose: () => void;
  onAcknowledge: (milestone: number) => void;
}

export default function AdmirerMilestoneModal({
  milestone,
  isOpen,
  onClose,
  onAcknowledge,
}: AdmirerMilestoneModalProps) {
  useEffect(() => {
    if (isOpen && milestone) {
      try {
        const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!prefersReducedMotion) {
          confetti({
            particleCount: 40,
            spread: 55,
            origin: { y: 0.6 },
            colors: ["#FB7185", "#A78BFA", "#EDE8F5"],
            ticks: 120,
          });
        }
      } catch {}
    }
  }, [isOpen, milestone]);

  if (!isOpen || !milestone) return null;

  const handleDismiss = () => {
    onAcknowledge(milestone);
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleDismiss}
          className="fixed inset-0 bg-bg/80 backdrop-blur-md"
        />

        {/* Modal Sheet */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className="relative w-full max-w-[420px] rounded-modal bg-surface-elevated hairline shadow-2xl p-8 flex flex-col items-center text-center z-10"
        >
          {/* Close button */}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close celebration modal"
            className="absolute top-4 right-4 p-2 text-muted hover:text-text rounded-full transition-colors"
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>

          {/* Heart icon container */}
          <div className="w-14 h-14 rounded-full bg-soft flex items-center justify-center text-coral mb-4">
            <Heart className="w-7 h-7 fill-coral stroke-coral" />
          </div>

          {/* Big Milestone Number */}
          <div className="font-sora font-light text-[76px] leading-none text-coral my-2 tabular-nums">
            {milestone}
          </div>

          {/* Headline */}
          <h2 className="font-sora font-semibold text-xl md:text-2xl text-text mt-1">
            {milestone === 1 ? "1 person secretly admires you" : `${milestone} people secretly admire you`}
          </h2>

          {/* Subline */}
          <p className="text-muted text-sm mt-2 max-w-[280px]">
            Nobody knows who. Keep glowing on campus.
          </p>

          {/* Action button */}
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full mt-7 py-3 px-6 rounded-full bg-primary text-on-primary font-sans text-sm font-medium hover:bg-primary-hover transition-colors shadow-sm"
          >
            Keep Glowing
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
