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
    ? student.department.replace("Engineering", "Engg").replace("Computer Science & Engg", "CSE")
    : "AEC";

  return (
    <Link
      href={`/u/${student.username}`}
      className="hairline rounded-2xl p-5 bg-surface-elevated/40 hover:bg-surface-elevated hover:border-primary/40 transition-all flex flex-col justify-between group"
    >
      <div className="space-y-4">
        {/* Top: Avatar, Name & Green % Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              name={student.displayName}
              username={student.username}
              src={student.avatarUrl}
              size="lg"
            />
            <div className="min-w-0">
              <h3 className="font-sora font-semibold text-base text-text truncate group-hover:text-primary transition-colors">
                {student.displayName}
              </h3>
              <p className="text-xs text-muted truncate">@{student.username}</p>
            </div>
          </div>

          {student.totalVotes > 0 && (
            <span className="shrink-0 bg-green/10 text-green font-sora font-medium text-xs px-2.5 py-0.5 rounded-full tabular-nums">
              {student.greenPercentage}%
            </span>
          )}
        </div>

        {/* Department + Year Chips */}
        <div className="flex flex-wrap gap-1.5">
          <span className="bg-soft px-2.5 py-0.5 rounded-full text-xs text-text">
            {shortDept}
          </span>
          {student.academicYear && (
            <span className="bg-soft px-2.5 py-0.5 rounded-full text-xs text-text">
              {student.academicYear}
            </span>
          )}
        </div>

        {/* Bio or Interests */}
        {student.bio ? (
          <p className="text-xs text-muted line-clamp-2 leading-relaxed">
            {student.bio}
          </p>
        ) : student.interests && student.interests.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {student.interests.slice(0, 3).map((item, idx) => (
              <span key={idx} className="text-xs text-muted">
                #{item}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Footer link */}
      <div className="pt-4 mt-3 hairline-t flex items-center justify-between text-xs text-muted group-hover:text-primary transition-colors">
        <span>View profile</span>
        <ArrowUpRight className="w-3.5 h-3.5 stroke-[2] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
    </Link>
  );
}
