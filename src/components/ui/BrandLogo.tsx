"use client";

import React from "react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}

const SIZE_STYLES = {
  sm: { box: "w-7 h-7 rounded-lg", svg: 18, text: "text-[17px]" },
  md: { box: "w-8 h-8 rounded-xl", svg: 20, text: "text-[18.5px]" },
  lg: { box: "w-10 h-10 rounded-xl", svg: 24, text: "text-[22px]" },
} as const;

export default function BrandLogo({
  size = "md",
  showWordmark = true,
  className = "",
}: BrandLogoProps) {
  const s = SIZE_STYLES[size];
  const bgId = `hive-bg-${size}`;
  const hexId = `hive-hex-${size}`;
  const glowId = `hive-glow-${size}`;

  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${className}`}>
      <span
        className={`${s.box} relative flex items-center justify-center shrink-0 overflow-hidden shadow-sm ring-1 ring-amber-400/25 transition-transform duration-200 group-hover:scale-105`}
      >
        <svg
          width={s.svg}
          height={s.svg}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id={bgId} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
            <radialGradient id={glowId} cx="0.5" cy="0.38" r="0.65">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={hexId} x1="8" y1="6" x2="28" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="48%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
          </defs>
          <rect width="36" height="36" rx="10" fill={`url(#${bgId})`} />
          <rect width="36" height="36" rx="10" fill={`url(#${glowId})`} />
          {/* Signature Geometric Hive Honeycomb Cluster (3 interlocking cells) */}
          <path
            d="M18 6.8L23.2 9.8V15.8L18 18.8L12.8 15.8V9.8L18 6.8Z"
            fill={`url(#${hexId})`}
          />
          <path
            d="M12.3 16.9L17.5 19.9V25.9L12.3 28.9L7.1 25.9V19.9L12.3 16.9Z"
            stroke={`url(#${hexId})`}
            strokeWidth="2.1"
            strokeLinejoin="round"
            fill="#FBBF24"
            fillOpacity="0.22"
          />
          <path
            d="M23.7 16.9L28.9 19.9V25.9L23.7 28.9L18.5 25.9V19.9L23.7 16.9Z"
            stroke={`url(#${hexId})`}
            strokeWidth="2.1"
            strokeLinejoin="round"
            fill="#F59E0B"
            fillOpacity="0.88"
          />
        </svg>
      </span>
      {showWordmark && (
        <span className={`font-display font-extrabold ${s.text} tracking-tight text-text leading-none`}>
          Hive
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 ml-0.5 mb-0.5 align-baseline" />
        </span>
      )}
    </span>
  );
}
