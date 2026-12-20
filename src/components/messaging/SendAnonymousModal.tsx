"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Shield, Send, X, AlertCircle, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface SendAnonymousModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUserId: string;
  targetUsername: string;
  targetDisplayName: string;
}

const PRESET_ALIASES = [
  "Secret Admirer",
  "Anonymous Owl",
  "Campus Detective",
  "Library Ghost",
  "Coding Ninja",
  "Canteen Philosopher",
];

export default function SendAnonymousModal({
  isOpen,
  onClose,
  targetUserId,
  targetUsername,
  targetDisplayName,
}: SendAnonymousModalProps) {
  const router = useRouter();
  const [alias, setAlias] = useState("Secret Admirer");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleSafeClose = () => {
    if (isLoading) return;
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    onClose();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isLoading) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/anonymous-messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId,
          initialMessage: message.trim(),
          senderAlias: alias,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error || "Failed to send anonymous message");
      } else {
        setSentSuccess(true);
        redirectTimerRef.current = setTimeout(() => {
          onClose();
          router.push(`/messages?tab=anonymous&id=${data?.conversationId || ""}`);
        }, 1200);
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsLoading(false);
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
          onClick={handleSafeClose}
          className="fixed inset-0 bg-bg/80 backdrop-blur-md"
        />

        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className="relative w-full max-w-md rounded-modal bg-surface-elevated hairline shadow-2xl p-6 md:p-7 z-10"
        >
          {/* Close button */}
          <button
            type="button"
            onClick={handleSafeClose}
            disabled={isLoading}
            aria-label="Close dialog"
            className="absolute top-4 right-4 p-2 text-muted hover:text-text rounded-full transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-full bg-soft flex items-center justify-center text-primary shrink-0">
              <Shield className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <h2 className="font-sora font-semibold text-base text-text">
                Send Anonymous Message
              </h2>
              <p className="text-xs text-muted">
                To <span className="text-text font-medium">{targetDisplayName}</span> (@{targetUsername})
              </p>
            </div>
          </div>

          {sentSuccess ? (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-green/10 text-green flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 stroke-[2]" />
              </div>
              <h3 className="font-sora font-semibold text-base text-text">
                Message Dispatched!
              </h3>
              <p className="text-xs text-muted max-w-xs">
                Your anonymous message has been safely delivered under the persona &ldquo;{alias}&rdquo;.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSend} className="space-y-4">
              {/* Alias Selector */}
              <div>
                <label className="eyebrow block mb-2">
                  CHOOSE YOUR PERSONA
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_ALIASES.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAlias(a)}
                      className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
                        alias === a
                          ? "bg-primary text-on-primary font-medium"
                          : "bg-soft text-muted hover:text-text"
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message text area */}
              <div>
                <label className="eyebrow block mb-2">
                  YOUR MESSAGE
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Say something friendly, intriguing, or supportive..."
                  rows={4}
                  maxLength={1000}
                  className="w-full bg-input-bg border border-input-border rounded-xl p-3 text-sm text-input-text placeholder:text-input-placeholder focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none transition-all"
                />
                <div className="flex justify-between items-center text-[11px] text-muted mt-1 px-1">
                  <span>Max 2 messages each before mutual consent</span>
                  <span>{message.length}/1000</span>
                </div>
              </div>

              {/* Privacy guarantee pill */}
              <div className="p-3 rounded-xl bg-soft/30 border border-border/50 text-[11px] text-muted flex items-start gap-2 leading-relaxed">
                <Shield className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span>
                  The recipient will only see &ldquo;{alias}&rdquo;. Your actual identity, username, and account ID are strictly masked on the server.
                </span>
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-coral/10 text-coral text-xs flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Action buttons */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleSafeClose}
                  disabled={isLoading}
                  className="px-4 py-2 text-sm font-medium text-muted hover:text-text transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading || !message.trim()}
                  className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm flex items-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isLoading ? "Sending..." : "Send Anonymously"}</span>
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
