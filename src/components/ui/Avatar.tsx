"use client";

import React, { useState, useEffect } from "react";

interface AvatarProps {
  name?: string | null;
  username?: string | null;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "hero";
  className?: string;
  isAnonymous?: boolean;
}

const sizeClasses = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-xs",
  md: "w-9 h-9 text-xs",
  lg: "w-12 h-12 text-sm",
  xl: "w-16 h-16 text-base",
  hero: "w-24 h-24 text-2xl",
};

export default function Avatar({
  name,
  username,
  src,
  size = "md",
  className = "",
  isAnonymous = false,
}: AvatarProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [src]);

  if (isAnonymous) {
    return (
      <div
        className={`rounded-full bg-soft flex items-center justify-center text-muted border border-border select-none shrink-0 transition-transform duration-200 hover:scale-[1.02] ${sizeClasses[size]} ${className}`}
      >
        <svg
          className="w-1/2 h-1/2 stroke-current fill-none stroke-[2]"
          viewBox="0 0 24 24"
        >
          <path d="M12 2a5 5 0 0 0-5 5v3a5 5 0 0 0 10 0V7a5 5 0 0 0-5-5z" />
          <path d="M19 11v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="18" x2="12" y2="22" />
        </svg>
      </div>
    );
  }

  const displayName = name || username || "Campus Student";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "CL";

  if (src && !imageError) {
    return (
      <img
        src={src}
        alt={displayName}
        onError={() => setImageError(true)}
        className={`rounded-full object-cover shrink-0 border border-border/40 transition-transform duration-200 hover:scale-[1.03] ${sizeClasses[size]} ${className}`}
      />
    );
  }

  return (
    <div
      className={`rounded-full bg-gradient-to-tr from-primary via-[#4F63FF] to-[#1E34E0] text-on-primary font-display font-semibold flex items-center justify-center shrink-0 tracking-tight shadow-sm select-none transition-transform duration-200 hover:scale-[1.03] ${sizeClasses[size]} ${className}`}
    >
      <span>{initials}</span>
    </div>
  );
}
