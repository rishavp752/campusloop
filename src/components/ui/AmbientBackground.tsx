"use client";

import React from "react";

export default function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
    >
      {/* Top-right floating primary violet orb */}
      <div
        className="absolute -top-32 -right-32 w-[520px] h-[520px] rounded-full opacity-40 dark:opacity-25 filter blur-[110px] animate-float-1"
        style={{
          background:
            "radial-gradient(circle, var(--primary) 0%, rgba(139, 92, 246, 0.3) 50%, transparent 75%)",
        }}
      />

      {/* Bottom-left floating coral accent orb */}
      <div
        className="absolute top-1/2 -left-36 w-[440px] h-[440px] rounded-full opacity-25 dark:opacity-15 filter blur-[120px] animate-float-2"
        style={{
          background:
            "radial-gradient(circle, var(--coral) 0%, rgba(251, 113, 133, 0.25) 50%, transparent 75%)",
        }}
      />

      {/* Subtle bottom-right grounding glow */}
      <div
        className="absolute -bottom-40 right-1/4 w-[600px] h-[450px] rounded-full opacity-25 dark:opacity-15 filter blur-[130px] animate-float-1"
        style={{
          background:
            "radial-gradient(circle, var(--lavender) 0%, rgba(112, 65, 217, 0.15) 60%, transparent 80%)",
        }}
      />
    </div>
  );
}
