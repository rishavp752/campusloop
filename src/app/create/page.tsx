"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Plus, Trash2, ArrowLeft, Shield } from "lucide-react";
import Link from "next/link";
import { invalidateCache } from "@/lib/fast-cache";

export default function CreatePage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [content, setContent] = useState("");
  const [hasPoll, setHasPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [durationDays, setDurationDays] = useState(7);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    if (!content.trim()) {
      setErrorMsg("Please write some content for your campus post.");
      return;
    }

    if (hasPoll) {
      if (!pollQuestion.trim()) {
        setErrorMsg("Please enter a question for your poll.");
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
      const payload: any = { content: content.trim() };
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
        invalidateCache("posts:");
        router.push("/anonymous");
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="max-w-[600px] mx-auto px-4 py-20 text-center text-sm text-muted">
        Loading composer...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[440px] mx-auto px-4 py-20 text-center flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-soft/60 flex items-center justify-center text-muted">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="font-sora font-semibold text-lg text-text">
          Sign In Required
        </h2>
        <p className="text-xs text-muted leading-relaxed">
          Only signed-in students can publish anonymous posts and campus polls.
        </p>
        <Link
          href="/login"
          className="mt-2 h-11 px-6 rounded-full bg-primary text-on-primary font-medium text-xs flex items-center justify-center hover:opacity-95 transition"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[600px] mx-auto px-4 md:px-6 py-8 md:py-12 flex flex-col gap-6">
      <Link
        href="/anonymous"
        className="inline-flex items-center gap-2 text-xs text-muted hover:text-primary transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Hive Buzz</span>
      </Link>

      <div>
        <span className="eyebrow text-muted block mb-2">
          Anonymous Discussion
        </span>
        <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
          New <span className="font-semibold">buzz.</span>
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Your identity is never shown to peers. Any vulgar or abusive words in public posts and polls are automatically masked as *******.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5 pt-2">
        <textarea
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share an anonymous thought, ask advice, discuss campus updates..."
          className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[16px] p-4 text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 resize-none leading-relaxed transition"
          maxLength={2000}
        />

        {/* Poll toggle */}
        <div className="flex items-center justify-between p-4 rounded-[14px] bg-soft/30 border border-border">
          <div>
            <span className="text-sm font-medium text-text block">
              Attach Campus Poll
            </span>
            <span className="text-xs text-muted">
              Add voting options for fellow students across campus
            </span>
          </div>
          <button
            type="button"
            onClick={() => setHasPoll(!hasPoll)}
            className={`w-12 h-7 rounded-full transition-colors relative ${
              hasPoll ? "bg-primary" : "bg-soft border border-border"
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white absolute top-1 transition-transform ${
                hasPoll ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        {/* Poll inputs */}
        {hasPoll && (
          <div className="p-5 rounded-[16px] bg-soft/20 border border-border flex flex-col gap-4">
            <div>
              <label className="text-xs font-medium text-muted block mb-1.5">
                Poll Question
              </label>
              <input
                type="text"
                maxLength={150}
                aria-label="Poll question"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="e.g. Which lab has the best AC on hot days?"
                className="w-full bg-input-bg border border-input-border rounded-[12px] px-3.5 py-2.5 text-xs text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              <label className="text-xs font-medium text-muted block">
                Options (2 - 4)
              </label>
              {pollOptions.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    aria-label={`Poll option ${i + 1}`}
                    value={opt}
                    onChange={(e) => handleOptionChange(i, e.target.value)}
                    placeholder={`Option ${i + 1}`}
                    className="flex-1 bg-input-bg border border-input-border rounded-[12px] px-3.5 py-2 text-xs text-input-text placeholder:text-input-placeholder focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove option ${i + 1}`}
                      onClick={() => handleRemoveOption(i)}
                      className="p-2 text-muted hover:text-coral transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}

              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="self-start text-xs text-primary flex items-center gap-1 font-medium py-1 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add option</span>
                </button>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-muted block mb-1.5">
                Poll Duration
              </label>
              <div className="flex items-center gap-2">
                {[
                  { days: 1, label: "1 Day" },
                  { days: 3, label: "3 Days" },
                  { days: 7, label: "7 Days" },
                ].map((d) => (
                  <button
                    key={d.days}
                    type="button"
                    onClick={() => setDurationDays(d.days)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      durationDays === d.days
                        ? "bg-primary text-on-primary border-primary"
                        : "bg-input-bg text-muted border-input-border hover:text-text"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-[14px] bg-coral/10 border border-coral/30 text-xs text-coral">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || !content.trim()}
          className="w-full h-12 rounded-full bg-primary text-on-primary font-medium text-sm hover:opacity-95 disabled:opacity-40 transition flex items-center justify-center gap-2 mt-1"
        >
          {isSubmitting ? "Publishing..." : "Post Anonymously"}
        </button>
      </form>
    </div>
  );
}
