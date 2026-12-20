"use client";

import React, { useState } from "react";
import { X, Plus, Trash2, Shield, BarChart2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function CreatePostModal({
  isOpen,
  onClose,
  onSuccess,
}: CreatePostModalProps) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [selectedTag, setSelectedTag] = useState<"confession" | "hot take" | "question" | "crush">("confession");
  const [hasPoll, setHasPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [durationDays, setDurationDays] = useState(7);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleAddOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions([...pollOptions, ""]);
    }
  };

  const handleRemoveOption = (index: number) => {
    if (pollOptions.length > 2) {
      setPollOptions(pollOptions.filter((_, i) => i !== index));
    }
  };

  const handleOptionChange = (index: number, val: string) => {
    const updated = [...pollOptions];
    updated[index] = val;
    setPollOptions(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!content.trim()) {
      setErrorMsg("Please write some content for your campus post.");
      return;
    }

    if (hasPoll) {
      if (!pollQuestion.trim()) {
        setErrorMsg("Please enter a poll question.");
        return;
      }
      const validOpts = pollOptions.filter((o) => o.trim().length > 0);
      if (validOpts.length < 2) {
        setErrorMsg("Please fill at least 2 poll options.");
        return;
      }
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const payload: any = {
        content: `[${selectedTag}] ${content.trim()}`,
      };

      if (hasPoll) {
        payload.poll = {
          question: pollQuestion.trim(),
          options: pollOptions.filter((o) => o.trim().length > 0),
          durationDays,
        };
      }

      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to publish post.");
      } else {
        setContent("");
        setHasPoll(false);
        setPollQuestion("");
        setPollOptions(["", ""]);
        onClose();
        if (onSuccess) {
          onSuccess();
        } else {
          router.push("/anonymous");
          router.refresh();
        }
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-bg/80 backdrop-blur-md"
        />

        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className="relative w-full max-w-lg rounded-modal bg-surface-elevated hairline shadow-2xl overflow-hidden flex flex-col max-h-[90vh] z-10"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 hairline-b">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-soft flex items-center justify-center text-primary">
                <Shield className="w-4 h-4 stroke-[2]" />
              </div>
              <div>
                <h2 className="font-sora font-semibold text-base text-text">
                  New Campus Buzz
                </h2>
                <p className="text-xs text-muted">
                  Anonymous discussion · Visible across CampusLoop
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-1.5 rounded-full text-muted hover:text-text hover:bg-soft transition-colors"
            >
              <X className="w-5 h-5 stroke-[2]" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Category Tag Selection */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted font-medium">Tag:</span>
              {(["confession", "hot take", "question", "crush"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTag(t)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize border transition-all ${
                    selectedTag === t
                      ? "border-primary bg-primary/15 text-primary shadow-sm"
                      : "border-border text-muted hover:text-text hover:bg-soft/50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="What's happening on campus? Vivas, chai spots, honest thoughts..."
                rows={4}
                maxLength={2000}
                className="w-full bg-input-bg border border-input-border rounded-xl p-3.5 text-input-text font-sora text-sm md:text-base placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none transition-all"
              />
              <div className="flex justify-between items-center text-xs text-muted mt-1 px-1 gap-2">
                <span>Anonymous to peers · Vulgar words auto-mask as *******</span>
                <span className="shrink-0">{content.length}/2000</span>
              </div>
            </div>

            {/* Poll Toggle Button */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setHasPoll(!hasPoll)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors border ${
                  hasPoll
                    ? "bg-primary/10 border-primary text-primary"
                    : "border-border text-muted hover:text-text hover:bg-soft"
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>{hasPoll ? "Remove Poll" : "Attach Campus Poll"}</span>
              </button>
            </div>

            {/* Poll Builder Fields */}
            {hasPoll && (
              <div className="p-4 rounded-xl bg-soft/30 hairline space-y-3">
                <span className="eyebrow block">POLL SETUP</span>
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Poll Question (e.g. Best canteen snack?)"
                  maxLength={150}
                  className="w-full bg-input-bg border border-input-border rounded-lg px-3 py-2 text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                />

                <div className="space-y-2">
                  {pollOptions.map((opt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => handleOptionChange(i, e.target.value)}
                        placeholder={`Option ${i + 1}`}
                        maxLength={80}
                        className="flex-1 bg-input-bg border border-input-border rounded-lg px-3 py-1.5 text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(i)}
                          className="p-1.5 text-muted hover:text-coral transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {pollOptions.length < 4 && (
                  <button
                    type="button"
                    onClick={handleAddOption}
                    className="flex items-center gap-1.5 text-xs text-primary hover:underline font-medium pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add option ({pollOptions.length}/4)</span>
                  </button>
                )}
              </div>
            )}

            {errorMsg && (
              <p className="text-xs text-coral">{errorMsg}</p>
            )}

            {/* Actions */}
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-muted hover:text-text transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !content.trim()}
                className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm"
              >
                {isSubmitting ? "Publishing..." : "Publish Post"}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
