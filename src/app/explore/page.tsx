"use client";

import React, { useState, useEffect, useRef } from "react";
import { siteConfig } from "@/config/site";
import { Search, X } from "lucide-react";
import ProfileCard from "@/components/profile/ProfileCard";
import { getCached, setCached } from "@/lib/fast-cache";

export default function ExplorePage() {
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCollege, setSelectedCollege] = useState("");
  const [selectedDept, setSelectedDept] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const lastQueryRef = useRef("");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (searchQuery) params.set("q", searchQuery);
    if (selectedCollege) params.set("college", selectedCollege);
    if (selectedDept) params.set("department", selectedDept);
    if (selectedYear) params.set("year", selectedYear);
    const cacheKey = `discover:${params.toString()}`;

    const cached = getCached<any[]>(cacheKey, true);
    if (cached) {
      setStudents(cached.data);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    const queryChanged = lastQueryRef.current !== searchQuery;
    lastQueryRef.current = searchQuery;
    const delayMs = queryChanged && searchQuery.length > 0 ? 180 : 0;

    const timer = setTimeout(async () => {
      if (cached?.isFresh) return;
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/discover?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          const list = data.students || [];
          setStudents(list);
          setCached(cacheKey, list, 30_000);
        } else if (!cached) {
          setErrorMsg(data.error || "Could not load student directory.");
        }
      } catch (e: any) {
        if (e?.name !== "AbortError" && !cached) {
          console.error("Explore fetch error:", e);
          setErrorMsg("Network error loading students. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, delayMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, selectedCollege, selectedDept, selectedYear]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-8 md:py-12 flex flex-col gap-6 md:gap-8">
      {/* Page Header — 0ms instant mount */}
      <div>
        <p className="text-xs font-medium text-primary mb-2">
          Multi-Campus Directory
        </p>
        <h1 className="font-display font-bold text-3xl md:text-5xl tracking-tight text-text">
          Explore Campus Students
        </h1>
        <p className="text-sm text-muted mt-2 max-w-xl leading-relaxed">
          Discover peers across colleges and universities, find project collaborators, and browse campus reputation profiles.
        </p>
      </div>

      {/* Search & Filters Controls */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 stroke-[1.8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, @username, college, or interest..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-input-border bg-input-bg focus:border-input-border-focus focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm text-input-text placeholder:text-input-placeholder transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted hover:text-text hover:bg-soft transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select
          value={selectedCollege}
          onChange={(e) => setSelectedCollege(e.target.value)}
          className="px-3.5 py-2.5 rounded-lg border border-input-border bg-input-bg text-xs text-input-text focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/20 transition-colors cursor-pointer"
        >
          <option value="">All Colleges</option>
          {siteConfig.college.featuredColleges.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>

        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          className="px-3.5 py-2.5 rounded-lg border border-input-border bg-input-bg text-xs text-input-text focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/20 transition-colors cursor-pointer"
        >
          <option value="">All Branches</option>
          {siteConfig.college.departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>

        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          className="px-3.5 py-2.5 rounded-lg border border-input-border bg-input-bg text-xs text-input-text focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/20 transition-colors cursor-pointer"
        >
          <option value="">All Years</option>
          {siteConfig.college.years.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
      </div>

      <div className="hairline-b pb-3 flex items-center justify-between text-xs text-muted">
        <span className="tabular-nums">
          {isLoading
            ? "Loading directory..."
            : `Showing ${students.length} student${students.length === 1 ? "" : "s"}`}
        </span>
        {(searchQuery || selectedCollege || selectedDept || selectedYear) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedCollege("");
              setSelectedDept("");
              setSelectedYear("");
            }}
            className="text-primary hover:underline font-medium"
          >
            Reset filters
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-coral/10 border border-coral/30 text-coral text-xs">
          {errorMsg}
        </div>
      )}

      {/* Student Results Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="hairline rounded-xl p-5 bg-soft/40 animate-pulse h-44" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <div className="py-20 text-center text-muted border border-border rounded-xl bg-surface-elevated">
          <p className="font-display font-medium text-base text-text">
            No student profiles found yet.
          </p>
          <p className="text-xs text-muted mt-1">
            Adjust your filters or create a student account to appear in the directory.
          </p>
          {(searchQuery || selectedCollege || selectedDept || selectedYear) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedCollege("");
                setSelectedDept("");
                setSelectedYear("");
              }}
              className="mt-4 px-4 py-2 rounded-lg border border-border text-xs font-medium text-text hover:bg-soft transition-colors"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {students.map((student) => (
            <div key={student.id}>
              <ProfileCard student={student} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
