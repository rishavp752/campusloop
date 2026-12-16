"use client";

import React, { useState, useEffect } from "react";
import { siteConfig } from "@/config/site";
import { Search } from "lucide-react";
import ProfileCard from "@/components/profile/ProfileCard";

export default function ExplorePage() {
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("");
  const [selectedYear, setSelectedYear] = useState("");

  const fetchStudents = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set("q", searchQuery);
      if (selectedDept) params.set("department", selectedDept);
      if (selectedYear) params.set("year", selectedYear);

      const res = await fetch(`/api/discover?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setStudents(data.students || []);
      }
    } catch (e) {
      console.error("Explore fetch error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStudents();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedDept, selectedYear]);

  return (
    <div className="max-w-5xl mx-auto px-6 md:px-14 py-8 md:py-12 flex flex-col gap-8">
      {/* Page Header: Large Sora 300 Title */}
      <div>
        <span className="eyebrow text-primary block mb-2">CAMPUS DIRECTORY</span>
        <h1 className="font-sora font-light text-3xl md:text-5xl tracking-[-0.03em] text-text">
          Explore AEC Students
        </h1>
        <p className="text-sm text-muted mt-2 max-w-xl">
          Discover classmates across branches, find project partners, and explore campus recognition.
        </p>
      </div>

      {/* Search & Filters Controls (Pill search, pill dropdowns) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {/* Pill search input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 stroke-[2]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, @username, or interest..."
            className="w-full pl-11 pr-5 py-2.5 rounded-full border border-input-border bg-input-bg focus:border-input-border-focus focus:outline-none focus:ring-2 focus:ring-primary/25 text-sm text-input-text placeholder:text-input-placeholder transition-all"
          />
        </div>

        {/* Department Select Pill */}
        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          className="px-4 py-2.5 rounded-full border border-input-border bg-input-bg text-xs text-input-text focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-colors cursor-pointer"
        >
          <option value="">All Branches</option>
          {siteConfig.college.departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>

        {/* Academic Year Select Pill */}
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          className="px-4 py-2.5 rounded-full border border-input-border bg-input-bg text-xs text-input-text focus:outline-none focus:border-input-border-focus focus:ring-2 focus:ring-primary/25 transition-colors cursor-pointer"
        >
          <option value="">All Years</option>
          {siteConfig.college.years.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
      </div>

      {/* Hairline Divider */}
      <div className="hairline-b" />

      {/* Student Results Grid: 3 cols desktop, 1 col mobile */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="hairline rounded-2xl p-5 bg-soft/20 animate-pulse h-44" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <div className="py-20 text-center text-muted">
          <p className="font-sora text-base">No students found matching your filters.</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedDept("");
              setSelectedYear("");
            }}
            className="mt-4 px-4 py-2 rounded-full border border-border text-xs text-text hover:bg-soft transition-colors"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {students.map((student) => (
            <ProfileCard key={student.id} student={student} />
          ))}
        </div>
      )}
    </div>
  );
}
