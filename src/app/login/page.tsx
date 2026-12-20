"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { siteConfig } from "@/config/site";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, AlertCircle, Key } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { setUserDirect } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || !username.trim() || !password) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Login failed. Please check credentials.");
      } else {
        setUserDirect(data.user);
        const dest = data.user.role === "ADMIN" ? "/admin" : "/home";
        router.replace(dest);
        router.refresh();
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemoFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setErrorMsg(null);
  };

  return (
    <div className="max-w-[440px] mx-auto px-6 py-16 md:py-24 flex flex-col gap-8">
      <div>
        <p className="text-xs font-medium text-primary mb-2">
          Multi-Campus Student Sign In
        </p>
        <h1 className="font-display font-bold text-3xl md:text-4xl text-text tracking-tight">
          Welcome back
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Sign in to your {siteConfig.name} student profile across colleges & universities.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <label className="text-xs font-medium text-muted block mb-1.5">
            Username
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted text-sm">
              @
            </span>
            <input
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="aarav_iit"
              className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-lg pl-8 pr-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/20 transition"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-muted">
              Password
            </label>
            <Link
              href="/recover"
              className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
            >
              <Key className="w-3 h-3" />
              <span>Forgot password?</span>
            </Link>
          </div>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="••••••••"
            className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/20 transition"
          />
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-coral/10 border border-coral/30 flex items-center gap-2.5 text-xs text-coral">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || !username.trim() || !password}
          className="w-full h-11 rounded-lg bg-primary text-on-primary font-medium text-sm hover:bg-primary-hover disabled:opacity-40 transition flex items-center justify-center gap-2 mt-1"
        >
          <span>{isLoading ? "Signing in..." : "Sign In"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="pt-6 border-t border-border flex flex-col gap-3">
        <span className="text-xs font-medium text-muted">
          Quick Demo Accounts
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleQuickDemoFill("aarav_iit", "Aarav@2026")}
            className="text-xs px-3 py-1.5 rounded-lg bg-surface-elevated border border-border hover:border-primary text-text transition"
          >
            Student (@aarav_iit)
          </button>
          <button
            type="button"
            onClick={() => handleQuickDemoFill("campus_admin", "Admin@Loop2026")}
            className="text-xs px-3 py-1.5 rounded-lg bg-surface-elevated border border-border hover:border-primary text-text transition"
          >
            Admin (@campus_admin)
          </button>
        </div>
      </div>

      <div className="pt-2 text-center text-xs text-muted">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="text-primary font-medium hover:underline">
          Join CampusLoop
        </Link>
      </div>
    </div>
  );
}
