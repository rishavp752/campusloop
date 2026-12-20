"use client";

import React, { useState } from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { useAuth } from "@/context/AuthContext";
import {
  Key,
  Copy,
  Download,
  Check,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

export default function SignUpPage() {
  const { setUserDirect } = useAuth();
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    confirmPassword: "",
    displayName: "",
    collegeSelection: siteConfig.college.featuredColleges[0],
    customCollege: "",
    department: siteConfig.college.departments[0],
    academicYear: siteConfig.college.years[0],
    acceptTerms: false,
  });

  const resolvedCollege =
    formData.collegeSelection === "__other__"
      ? formData.customCollege.trim()
      : formData.collegeSelection;

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Recovery Key Display State (Shown exactly once!)
  const [createdAccount, setCreatedAccount] = useState<{
    user: any;
    recoveryKey: string;
    college: string;
  } | null>(null);

  const [hasCopied, setHasCopied] = useState(false);
  const [hasDownloaded, setHasDownloaded] = useState(false);
  const [confirmedBackup, setConfirmedBackup] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg(null);

    if (!formData.acceptTerms) {
      setErrorMsg("You must accept the community guidelines and public visibility policy.");
      return;
    }

    if (!resolvedCollege) {
      setErrorMsg("Please select or enter your college or university name.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    if (formData.password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: formData.username.trim(),
          password: formData.password,
          displayName: formData.displayName.trim() || formData.username.trim(),
          college: resolvedCollege,
          department: formData.department,
          academicYear: formData.academicYear,
          acceptTerms: formData.acceptTerms,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to create account.");
      } else {
        setUserDirect(data.user);
        setCreatedAccount({
          user: data.user,
          recoveryKey: data.recoveryKey,
          college: resolvedCollege,
        });
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!createdAccount) return;
    navigator.clipboard
      .writeText(createdAccount.recoveryKey)
      .then(() => {
        setHasCopied(true);
        setTimeout(() => setHasCopied(false), 2000);
      })
      .catch(() => {});
  };

  const downloadKeyFile = () => {
    if (!createdAccount) return;
    const content = `=====================================================
${siteConfig.name} — ACCOUNT RECOVERY KEY
=====================================================
Username: ${createdAccount.user.username}
User ID:  ${createdAccount.user.id}
College:  ${createdAccount.college}

RECOVERY KEY:
${createdAccount.recoveryKey}

IMPORTANT SECURITY NOTICE:
Store this key in a secure location. CampusLoop does not store
plain text recovery keys or passwords. If you lose your password
and this recovery key, account restoration is impossible.
=====================================================`;

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `campusloop-recovery-${createdAccount.user.username}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setHasDownloaded(true);
  };

  // ================= STEP 2: RECOVERY KEY DISPLAY =================
  if (createdAccount) {
    return (
      <div className="max-w-[480px] mx-auto px-4 py-16 md:py-24 flex flex-col gap-8">
        <div>
          <span className="eyebrow text-primary block mb-2">
            Critical Security Step
          </span>
          <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
            Save your recovery <span className="font-semibold">key.</span>
          </h1>
          <p className="text-sm text-muted mt-2 leading-relaxed">
            CampusLoop does not store personal emails or phone numbers. This key is the <strong>only way</strong> to restore your account if you forget your password.
          </p>
        </div>

        {/* User ID & Key Box */}
        <div className="p-6 rounded-[20px] bg-soft/40 border border-border flex flex-col gap-4">
          <div className="flex items-center justify-between text-xs text-muted pb-3 border-b border-border">
            <span>Student Account</span>
            <span className="font-semibold text-text">
              @{createdAccount.user.username}
            </span>
          </div>

          <div>
            <span className="eyebrow text-muted block mb-2">
              One-Time Master Recovery Key
            </span>
            <div className="p-4 rounded-[14px] bg-bg border border-primary/30 font-sora text-base md:text-lg font-medium tracking-wider text-primary text-center select-all">
              {createdAccount.recoveryKey}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={copyToClipboard}
              className="flex-1 h-11 flex items-center justify-center gap-2 rounded-full bg-soft border border-border hover:border-primary text-xs font-medium text-text transition"
            >
              {hasCopied ? <Check className="w-4 h-4 text-green" /> : <Copy className="w-4 h-4 text-muted" />}
              <span>{hasCopied ? "Copied" : "Copy Key"}</span>
            </button>

            <button
              type="button"
              onClick={downloadKeyFile}
              className="flex-1 h-11 flex items-center justify-center gap-2 rounded-full bg-soft border border-border hover:border-primary text-xs font-medium text-text transition"
            >
              {hasDownloaded ? <Check className="w-4 h-4 text-green" /> : <Download className="w-4 h-4 text-muted" />}
              <span>{hasDownloaded ? "Downloaded" : "Download .txt"}</span>
            </button>
          </div>
        </div>

        {/* Confirmation Checkbox */}
        <label className="flex items-start gap-3 p-4 rounded-[16px] border border-border bg-soft/20 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={confirmedBackup}
            onChange={(e) => setConfirmedBackup(e.target.checked)}
            className="mt-0.5 accent-primary w-4 h-4 rounded"
          />
          <span className="text-xs text-muted leading-relaxed">
            I have safely copied or downloaded my Recovery Key. I understand that losing both password and Recovery Key permanently prevents recovery.
          </span>
        </label>

        {/* Continue button */}
        <Link
          href="/home"
          className={`w-full h-12 rounded-full bg-primary text-on-primary font-medium text-sm flex items-center justify-center gap-2 transition-all ${
            confirmedBackup
              ? "hover:opacity-95"
              : "opacity-40 pointer-events-none"
          }`}
        >
          <span>Enter CampusLoop</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  // ================= STEP 1: REGISTRATION FORM =================
  return (
    <div className="max-w-[460px] mx-auto px-6 py-16 md:py-24 flex flex-col gap-8">
      <div>
        <p className="text-xs font-medium text-primary mb-2">
          Open to All Colleges & Universities
        </p>
        <h1 className="font-display font-bold text-3xl md:text-4xl text-text tracking-tight">
          Join CampusLoop
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Create your student identity from any college or university. Direct signup with zero tracking or personal email required.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* Username */}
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
              maxLength={20}
              value={formData.username}
              onChange={(e) => {
                setFormData({ ...formData, username: e.target.value });
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="aarav_iit"
              className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] pl-9 pr-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
            />
          </div>
          <p className="text-[11px] text-muted/70 mt-1">
            3-20 characters: lowercase letters, numbers, underscores.
          </p>
        </div>

        {/* Display Name */}
        <div>
          <label className="text-xs font-medium text-muted block mb-1.5">
            Full Name
          </label>
          <input
            type="text"
            required
            value={formData.displayName}
            onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
            placeholder="Aarav Sharma"
            className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
          />
        </div>

        {/* College / University */}
        <div>
          <label className="text-xs font-medium text-muted block mb-1.5">
            College / University
          </label>
          <select
            value={formData.collegeSelection}
            onChange={(e) => setFormData({ ...formData, collegeSelection: e.target.value })}
            className="w-full bg-input-bg border border-input-border text-input-text rounded-[14px] px-3.5 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
          >
            {siteConfig.college.featuredColleges.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
            <option value="__other__">Other (Enter your college / university)</option>
          </select>

          {formData.collegeSelection === "__other__" && (
            <input
              type="text"
              required
              value={formData.customCollege}
              onChange={(e) => setFormData({ ...formData, customCollege: e.target.value })}
              placeholder="e.g. Delhi University, Anna University, Amity..."
              className="mt-2.5 w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
            />
          )}
        </div>

        {/* Department & Academic Year */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted block mb-1.5">
              Department
            </label>
            <select
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              className="w-full bg-input-bg border border-input-border text-input-text rounded-[14px] px-3.5 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
            >
              {siteConfig.college.departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-muted block mb-1.5">
              Academic Year
            </label>
            <select
              value={formData.academicYear}
              onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
              className="w-full bg-input-bg border border-input-border text-input-text rounded-[14px] px-3.5 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
            >
              {siteConfig.college.years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Password & Confirm */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted block mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={formData.password}
                onChange={(e) => {
                  setFormData({ ...formData, password: e.target.value });
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="••••••••"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-muted block mb-1.5">
                Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={formData.confirmPassword}
                onChange={(e) => {
                  setFormData({ ...formData, confirmPassword: e.target.value });
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="••••••••"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition"
              />
            </div>
          </div>
          <p className="text-[11px] text-muted/70">Minimum 8 characters.</p>
        </div>

        {/* Public Visibility Notice Checkbox */}
        <label className="flex items-start gap-3 p-3.5 rounded-[14px] border border-border bg-soft/20 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={formData.acceptTerms}
            onChange={(e) => setFormData({ ...formData, acceptTerms: e.target.checked })}
            className="mt-0.5 accent-primary w-4 h-4 rounded shrink-0"
          />
          <span className="text-xs text-muted leading-relaxed">
            I understand that my student profile and campus discussions are visible on the web. I agree to the{" "}
            <Link href="/community-guidelines" target="_blank" className="text-primary underline font-medium">
              Community Guidelines
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="text-primary underline font-medium">
              Privacy Notice
            </Link>.
          </span>
        </label>

        {errorMsg && (
          <div className="p-3.5 rounded-[14px] bg-coral/10 border border-coral/30 flex items-center gap-2.5 text-xs text-coral">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Submit button */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-11 rounded-lg bg-primary text-on-primary font-medium text-sm hover:bg-primary-hover disabled:opacity-40 transition flex items-center justify-center gap-2 mt-1"
        >
          <span>{isLoading ? "Creating Account..." : "Create Account"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <p className="text-center text-xs text-muted pt-2">
          Already have a CampusLoop account?{" "}
          <Link href="/login" className="text-primary font-medium hover:underline">
            Sign In
          </Link>
        </p>
      </form>
    </div>
  );
}
