"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "@/context/ThemeContext";
import { Sun, Moon } from "lucide-react";
import { motion } from "framer-motion";

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className={`w-[60px] h-[32px] rounded-full border border-border bg-soft/40 ${className}`} />
    );
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`relative flex items-center justify-between w-[62px] h-[32px] p-[3px] rounded-full border border-border bg-soft/30 hover:border-primary/40 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 ${className}`}
    >
      <div className="z-10 flex items-center justify-center w-[24px] h-[24px]">
        <Sun
          className={`w-3.5 h-3.5 transition-colors ${
            !isDark ? "text-primary stroke-[2.2]" : "text-muted/60 stroke-[1.8]"
          }`}
        />
      </div>
      <div className="z-10 flex items-center justify-center w-[24px] h-[24px]">
        <Moon
          className={`w-3.5 h-3.5 transition-colors ${
            isDark ? "text-primary stroke-[2.2]" : "text-muted/60 stroke-[1.8]"
          }`}
        />
      </div>

      <motion.div
        layout
        transition={{ type: "spring", stiffness: 450, damping: 32 }}
        className={`absolute top-[3px] w-[26px] h-[26px] rounded-full border ${
          isDark
            ? "left-[31px] bg-soft border-primary/30"
            : "left-[3px] bg-white border-border shadow-sm"
        }`}
      />
    </button>
  );
}
