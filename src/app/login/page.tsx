"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { siteConfig } from "@/config/site";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, AlertCircle, Key } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Login failed. Please check credentials.");
      } else {
        await refreshUser();
        if (data.user.role === "ADMIN") {
          router.push("/admin");
        } else {
          router.push("/home");
        }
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
  };

  return (
    <div className="max-w-[440px] mx-auto px-4 py-16 md:py-24 flex flex-col gap-8">
      {/* Header */}
      <div>
        <span className="eyebrow text-muted block mb-2">
          AEC Student Sign In
        </span>
        <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
          Welcome <span className="font-semibold">back.</span>
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Sign in to your {siteConfig.college.name} student profile.
        </p>
      </div>

      {/* Form */}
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
              placeholder="rohit_aec"
              className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] pl-9 pr-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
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
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
          />
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-[14px] bg-coral/10 border border-coral/30 flex items-center gap-2.5 text-xs text-coral">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || !username.trim() || !password}
          className="w-full h-12 rounded-full bg-primary text-on-primary font-medium text-sm hover:opacity-95 disabled:opacity-40 transition flex items-center justify-center gap-2 mt-1"
        >
          <span>{isLoading ? "Signing in..." : "Sign In"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      {/* Demo Fast Access Pills */}
      <div className="pt-6 border-t border-border flex flex-col gap-3">
        <span className="eyebrow text-muted">
          Quick Demo Accounts
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleQuickDemoFill("rohit_aec", "StudentPassword2026!")}
            className="text-xs px-3.5 py-1.5 rounded-full bg-soft/50 border border-border hover:border-primary text-primary transition"
          >
            Student (@rohit_aec)
          </button>
          <button
            type="button"
            onClick={() => handleQuickDemoFill("admin_aec", "AdminSecurePassword2026!")}
            className="text-xs px-3.5 py-1.5 rounded-full bg-soft/50 border border-border hover:border-primary text-primary transition"
          >
            Admin (@admin_aec)
          </button>
        </div>
      </div>

      {/* Switch to Signup */}
      <div className="pt-2 text-center text-xs text-muted">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="text-primary font-medium hover:underline">
          Join CampusLoop
        </Link>
      </div>
    </div>
  );
}
