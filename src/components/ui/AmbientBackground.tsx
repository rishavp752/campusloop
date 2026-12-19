"use client";

import React from "react";

export default function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
    >
      {/* Subtle architectural hairline grid */}
      <div
        className="absolute inset-0 opacity-[0.045] dark:opacity-[0.05]"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--primary) 1px, transparent 1px), linear-gradient(to bottom, var(--primary) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage:
            "radial-gradient(ellipse 90% 70% at 50% 0%, #000 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 90% 70% at 50% 0%, #000 35%, transparent 100%)",
        }}
      />

      {/* Top atmospheric cobalt studio wash (richer in Day mode, sleek in Night mode) */}
      <div
        className="absolute -top-44 left-1/2 -translate-x-1/2 w-[1000px] h-[460px] rounded-full opacity-[0.16] dark:opacity-[0.14] blur-[110px]"
        style={{
          background:
            "radial-gradient(circle, var(--primary) 0%, transparent 72%)",
        }}
      />

      {/* Soft left sky wash (Day freshness) */}
      <div
        className="absolute top-[18%] -left-40 w-[520px] h-[520px] rounded-full opacity-[0.12] dark:opacity-[0.06] blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, #38BDF8 0%, transparent 70%)",
        }}
      />

      {/* Subtle warm coral accent wash on right */}
      <div
        className="absolute top-[34%] -right-40 w-[480px] h-[480px] rounded-full opacity-[0.09] dark:opacity-[0.06] blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, var(--coral) 0%, transparent 72%)",
        }}
      />
    </div>
  );
}
