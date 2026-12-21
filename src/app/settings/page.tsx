"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { siteConfig } from "@/config/site";
import Link from "next/link";
import { Save, AlertCircle, CheckCircle2 } from "lucide-react";
import AvatarUpload from "@/components/profile/AvatarUpload";
import { invalidateCache } from "@/lib/fast-cache";

export default function SettingsPage() {
  const { user, isLoading: isAuthLoading, refreshUser } = useAuth();

  const [formData, setFormData] = useState({
    displayName: "",
    bio: "",
    college: "",
    department: siteConfig.college.departments[0],
    academicYear: siteConfig.college.years[0],
    interests: "",
    skills: "",
    github: "",
    linkedin: "",
    instagram: "",
    twitter: "",
    avatarUrl: "",
    showDepartment: true,
    showYear: true,
    showInterests: true,
    showSkills: true,
    showSocials: true,
  });

  const [interactionSettings, setInteractionSettings] = useState({
    allowAnonymousMessages: true,
    allowSecretLovers: true,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user && user.profile) {
      let interestsArr: string[] = [];
      let skillsArr: string[] = [];
      let socialsObj: any = {};
      try {
        interestsArr = JSON.parse(user.profile.interests || "[]");
      } catch {}
      try {
        skillsArr = JSON.parse(user.profile.skills || "[]");
      } catch {}
      try {
        socialsObj = JSON.parse(user.profile.socialLinks || "{}");
      } catch {}

      setFormData({
        displayName: user.profile.displayName || "",
        bio: user.profile.bio || "",
        college: user.profile.college || "",
        department: user.profile.department || siteConfig.college.departments[0],
        academicYear: user.profile.academicYear || siteConfig.college.years[0],
        interests: interestsArr.join(", "),
        skills: skillsArr.join(", "),
        github: socialsObj.github || "",
        linkedin: socialsObj.linkedin || "",
        instagram: socialsObj.instagram || "",
        twitter: socialsObj.twitter || "",
        avatarUrl: user.profile.avatarUrl || "",
        showDepartment: user.profile.showDepartment ?? true,
        showYear: user.profile.showYear ?? true,
        showInterests: user.profile.showInterests ?? true,
        showSkills: user.profile.showSkills ?? true,
        showSocials: user.profile.showSocials ?? true,
      });
    }

    if (user && (user as any).settings) {
      const s = (user as any).settings;
      setInteractionSettings({
        allowAnonymousMessages: s.allowAnonymousMessages ?? true,
        allowSecretLovers: s.allowSecretLovers ?? true,
      });
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setIsSuccess(false);
    setErrorMsg(null);

    const trimmedName = formData.displayName.trim();
    if (!trimmedName) {
      setErrorMsg("Display name cannot be blank.");
      return;
    }

    setIsLoading(true);

    try {
      const interestsArray = formData.interests
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const skillsArray = formData.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const socialLinksObj: Record<string, string> = {};
      if (formData.github.trim()) socialLinksObj.github = formData.github.trim();
      if (formData.linkedin.trim()) socialLinksObj.linkedin = formData.linkedin.trim();
      if (formData.instagram.trim()) socialLinksObj.instagram = formData.instagram.trim();
      if (formData.twitter.trim()) socialLinksObj.twitter = formData.twitter.trim();

      const [profRes, setRes] = await Promise.all([
        fetch("/api/users/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: trimmedName,
            bio: formData.bio.trim(),
            college: formData.college.trim(),
            department: formData.department,
            academicYear: formData.academicYear,
            avatarUrl: formData.avatarUrl ? formData.avatarUrl.trim() : null,
            interests: interestsArray,
            skills: skillsArray,
            socialLinks: socialLinksObj,
            showDepartment: formData.showDepartment,
            showYear: formData.showYear,
            showInterests: formData.showInterests,
            showSkills: formData.showSkills,
            showSocials: formData.showSocials,
          }),
        }),
        fetch("/api/users/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(interactionSettings),
        }),
      ]);

      if (!profRes.ok || !setRes.ok) {
        const failedRes = !profRes.ok ? profRes : setRes;
        const d = await failedRes.json().catch(() => ({}));
        setErrorMsg(d.error || "Failed to update profile settings.");
      } else {
        setIsSuccess(true);
        invalidateCache("discover:");
        invalidateCache("leaderboard:");
        await refreshUser();
        setTimeout(() => setIsSuccess(false), 3000);
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center text-sm text-muted">
        Loading settings...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl text-text">Sign in required</h1>
        <p className="text-sm text-muted">Please sign in to manage your student profile and privacy preferences.</p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8 md:py-12 flex flex-col gap-8">
      {/* Header */}
      <div>
        <span className="eyebrow text-primary block mb-2">PREFERENCES & PROFILE</span>
        <h1 className="font-sora font-light text-3xl md:text-5xl tracking-[-0.03em] text-text">
          Settings
        </h1>
        <p className="text-sm text-muted mt-2">
          Manage your student profile, photo, academic credentials, and privacy controls.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        {/* ================= PROFILE IDENTITY & PHOTO ================= */}
        <section className="space-y-4">
          <span className="eyebrow block">STUDENT PROFILE</span>

          {/* Photo Upload System */}
          <AvatarUpload
            currentAvatarUrl={formData.avatarUrl}
            displayName={formData.displayName || user?.username || "Student"}
            username={user?.username || "student"}
            onAvatarUpdated={(newUrl) => {
              setFormData((prev) => ({ ...prev, avatarUrl: newUrl || "" }));
            }}
          />

          <div className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-medium text-text block mb-1">
                Display Name
              </label>
              <input
                type="text"
                maxLength={60}
                value={formData.displayName}
                onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                required
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-text block mb-1">
                Bio
              </label>
              <textarea
                value={formData.bio}
                maxLength={300}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                rows={3}
                placeholder="Share a short bio with campus..."
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] p-3 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 resize-none transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-text block mb-1">
                College / University
              </label>
              <input
                type="text"
                maxLength={100}
                list="campusloop-colleges"
                value={formData.college}
                onChange={(e) => setFormData({ ...formData, college: e.target.value })}
                placeholder="Enter your college or university name"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-all"
              />
              <datalist id="campusloop-colleges">
                {siteConfig.college.featuredColleges.map((col) => (
                  <option key={col} value={col} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-text block mb-1">
                  Department
                </label>
                <select
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full bg-input-bg border border-input-border text-input-text rounded-[14px] px-3.5 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 cursor-pointer"
                >
                  {siteConfig.college.departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-text block mb-1">
                  Academic Year
                </label>
                <select
                  value={formData.academicYear}
                  onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                  className="w-full bg-input-bg border border-input-border text-input-text rounded-[14px] px-3.5 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 cursor-pointer"
                >
                  {siteConfig.college.years.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        <div className="hairline-b" />

        {/* ================= INTERESTS & SKILLS ================= */}
        <section className="space-y-4">
          <span className="eyebrow block">TAGS & HIGHLIGHTS</span>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-text block mb-1">
                Interests (comma separated)
              </label>
              <input
                type="text"
                value={formData.interests}
                onChange={(e) => setFormData({ ...formData, interests: e.target.value })}
                placeholder="e.g. Web Dev, Robotics, Valorant, Chai, Music"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-text block mb-1">
                Skills (comma separated)
              </label>
              <input
                type="text"
                value={formData.skills}
                onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                placeholder="e.g. React, Python, Figma, Circuit Design"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-all"
              />
            </div>
          </div>
        </section>

        <div className="hairline-b" />

        {/* ================= SOCIAL LINKS ================= */}
        <section className="space-y-4">
          <span className="eyebrow block">SOCIAL LINKS (OPTIONAL)</span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-text block mb-1">GitHub</label>
              <input
                type="url"
                maxLength={200}
                value={formData.github}
                onChange={(e) => setFormData({ ...formData, github: e.target.value })}
                placeholder="https://github.com/username"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-text block mb-1">LinkedIn</label>
              <input
                type="url"
                maxLength={200}
                value={formData.linkedin}
                onChange={(e) => setFormData({ ...formData, linkedin: e.target.value })}
                placeholder="https://linkedin.com/in/username"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-text block mb-1">Instagram</label>
              <input
                type="url"
                maxLength={200}
                value={formData.instagram}
                onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
                placeholder="https://instagram.com/username"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-text block mb-1">Twitter / X</label>
              <input
                type="url"
                maxLength={200}
                value={formData.twitter}
                onChange={(e) => setFormData({ ...formData, twitter: e.target.value })}
                placeholder="https://x.com/username"
                className="w-full bg-input-bg border border-input-border text-input-text placeholder:text-input-placeholder rounded-[14px] px-4 py-2.5 text-sm focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-all"
              />
            </div>
          </div>
        </section>

        <div className="hairline-b" />

        {/* ================= INTERACTION SAFETY ================= */}
        <section className="space-y-4">
          <span className="eyebrow block">SAFETY & INTERACTION CONTROLS</span>

          <div className="space-y-3">
            <label className="hairline rounded-[14px] p-4 bg-input-bg border border-input-border flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm font-medium text-text">Allow Anonymous Messages</p>
                <p className="text-xs text-muted mt-0.5">
                  Permit classmates to send you initial 2-message anonymous notes
                </p>
              </div>
              <input
                type="checkbox"
                checked={interactionSettings.allowAnonymousMessages}
                onChange={(e) =>
                  setInteractionSettings({
                    ...interactionSettings,
                    allowAnonymousMessages: e.target.checked,
                  })
                }
                className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
              />
            </label>

            <label className="hairline rounded-[14px] p-4 bg-input-bg border border-input-border flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm font-medium text-text">Allow Secret Admirer Tokens</p>
                <p className="text-xs text-muted mt-0.5">
                  Permit students to secretly admire you (senders always remain hidden)
                </p>
              </div>
              <input
                type="checkbox"
                checked={interactionSettings.allowSecretLovers}
                onChange={(e) =>
                  setInteractionSettings({
                    ...interactionSettings,
                    allowSecretLovers: e.target.checked,
                  })
                }
                className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* Status Alerts */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-coral/10 border border-coral/30 flex items-center gap-2 text-coral text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isSuccess && (
          <div className="p-3.5 rounded-xl bg-green/10 border border-green/30 flex items-center gap-2 text-green text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Settings saved successfully!</span>
          </div>
        )}

        {/* Save Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-6 rounded-full bg-primary text-on-primary font-sans font-medium text-sm hover:opacity-95 disabled:opacity-50 transition-colors shadow-sm flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{isLoading ? "Saving..." : "Save Preferences"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
