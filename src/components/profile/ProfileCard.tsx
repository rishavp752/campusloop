"use client";

import React from "react";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { ArrowUpRight } from "lucide-react";

interface ProfileCardProps {
  student: {
    id: string;
    username: string;
    displayName: string;
    bio?: string | null;
    college?: string | null;
    department?: string | null;
    academicYear?: string | null;
    avatarUrl?: string | null;
    greenCount: number;
    redCount: number;
    greenPercentage: number;
    totalVotes: number;
    secretLoverCount: number;
    statusText: string;
    interests?: string[];
    skills?: string[];
  };
}

export default function ProfileCard({ student }: ProfileCardProps) {
  const shortDept = student.department
    ? student.department
        .replace("Engineering", "Engg")
        .replace("Computer Science & Engg", "CSE")
        .replace("Electronics & Communication Engg", "ECE")
        .replace("Electronics & Communication", "ECE")
        .replace("Information Technology", "IT")
    : "Student";

  const isTopRated = student.totalVotes >= 3 && student.greenPercentage >= 80;

  return (
    <Link
      href={`/u/${student.username}`}
      className={`hairline rounded-2xl p-5 bg-surface-elevated transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] flex flex-col justify-between group ${
        isTopRated
          ? "hover:border-amber-400/60"
          : "hover:border-primary/50"
      }`}
    >
      <div className="space-y-3.5">
        {/* Top: Avatar, Name & Unboxed Tabular Percentage */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              name={student.displayName}
              username={student.username}
              src={student.avatarUrl}
              size="lg"
              className={isTopRated ? "ring-2 ring-amber-400/40" : ""}
            />
            <div className="min-w-0">
              <h3 className="font-display font-semibold text-[15px] text-text truncate group-hover:text-primary transition-colors">
                {student.displayName}
              </h3>
              <p className="text-xs text-muted truncate">@{student.username}</p>
            </div>
          </div>

          {student.totalVotes > 0 && (
            <span
              className={`shrink-0 font-mono font-semibold text-xs tabular-nums pt-0.5 ${
                isTopRated ? "text-amber-600 dark:text-amber-400" : "text-green"
              }`}
            >
              {student.greenPercentage}%
            </span>
          )}
        </div>

        {/* Clean Unboxed Metadata */}
        <div className="space-y-1">
          {student.college && (
            <p className="text-xs font-medium text-text/80 truncate">
              {student.college}
            </p>
          )}
          <div className="flex items-center gap-1.5 text-xs text-muted flex-wrap">
            <span>{shortDept}</span>
            {student.academicYear && (
              <>
                <span aria-hidden="true">·</span>
                <span>{student.academicYear}</span>
              </>
            )}
          </div>
        </div>

        {/* Mini Reputation Bar */}
        {student.totalVotes > 0 && (
          <div className="w-full h-[3px] rounded-full bg-border/70 overflow-hidden flex">
            <div
              style={{ width: `${student.greenPercentage}%` }}
              className="h-full bg-green rounded-l-full"
            />
            <div
              style={{ width: `${Math.max(0, 100 - student.greenPercentage)}%` }}
              className="h-full bg-coral rounded-r-full"
            />
          </div>
        )}

        {/* Bio or Interests */}
        {student.bio ? (
          <p className="text-xs text-muted line-clamp-2 leading-relaxed">
            {student.bio}
          </p>
        ) : student.interests && student.interests.length > 0 ? (
          <p className="text-xs text-muted truncate">
            {student.interests.slice(0, 3).join(" · ")}
          </p>
        ) : null}
      </div>

      {/* Footer link */}
      <div className="pt-3.5 mt-4 hairline-t flex items-center justify-between text-xs text-muted group-hover:text-primary transition-colors">
        <span>
          {student.totalVotes > 0
            ? `${student.greenCount} green · ${student.totalVotes} vote${student.totalVotes === 1 ? "" : "s"}`
            : "View profile"}
        </span>
        <ArrowUpRight className="w-3.5 h-3.5 stroke-[2] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
    </Link>
  );
}
