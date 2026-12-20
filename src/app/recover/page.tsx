"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";

export default function RecoverPage() {
  const [username, setUsername] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    if (newPassword.length < 8) {
      setErrorMsg("New password must be at least 8 characters long.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          recoveryKey: recoveryKey.trim(),
          newPassword,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Recovery failed. Please check your username and recovery key.");
      } else {
        setIsSuccess(true);
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-[440px] mx-auto px-4 py-16 md:py-24 flex flex-col gap-8">
      <div>
        <span className="eyebrow text-muted block mb-2">
          Password Reset
        </span>
        <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
          Account <span className="font-semibold">recovery.</span>
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Enter your username and the one-time master Recovery Key you saved during registration.
        </p>
      </div>

      {isSuccess ? (
        <div className="p-8 rounded-[20px] bg-soft/40 border border-border flex flex-col items-center text-center gap-5">
          <div className="w-12 h-12 rounded-full bg-green/10 text-green flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-sora font-semibold text-lg text-text">
              Password Reset Complete
            </h2>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              All active sessions have been invalidated. You can now sign in with your new password.
            </p>
          </div>
          <Link
            href="/login"
            className="w-full h-12 rounded-full bg-primary text-on-primary font-medium text-sm flex items-center justify-center gap-2 hover:opacity-95 transition"
          >
            <span>Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label className="text-xs font-medium text-muted block mb-1.5">
              Username
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted text-sm">
                @
              </span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="aarav_iit"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] pl-9 pr-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted block mb-1.5">
              Recovery Key
            </label>
            <input
              type="text"
              required
              value={recoveryKey}
              onChange={(e) => setRecoveryKey(e.target.value)}
              placeholder="LOOP-XXXX-XXXX-XXXX-XXXX"
              className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition uppercase tracking-wider font-medium"
            />
            <p className="text-[11px] text-muted/70 mt-1">
              Demo accounts recovery key: <span className="text-primary font-medium">LOOP-DEMO-TEST-KEY1-2026</span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted block mb-1.5">
                New Password
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-muted block mb-1.5">
                Confirm
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-[14px] bg-coral/10 border border-coral/30 flex items-center gap-2.5 text-xs text-coral">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || !username.trim() || !recoveryKey.trim() || !newPassword}
            className="w-full h-12 rounded-full bg-primary text-on-primary font-medium text-sm hover:opacity-95 disabled:opacity-40 transition flex items-center justify-center gap-2 mt-1"
          >
            <span>{isLoading ? "Resetting..." : "Reset Password"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-center text-xs text-muted pt-2">
            Remembered your credentials?{" "}
            <Link href="/login" className="text-primary font-medium hover:underline">
              Sign In
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
