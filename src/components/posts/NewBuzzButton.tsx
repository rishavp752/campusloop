"use client";

import React from "react";
import { Plus } from "lucide-react";

export default function NewBuzzButton({
  className = "",
  variant = "pill",
}: {
  className?: string;
  variant?: "pill" | "icon";
}) {
  const handleClick = () => {
    window.dispatchEvent(new CustomEvent("open-create-post"));
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label="New Campus Buzz"
        className={`w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-primary-hover transition-colors shadow-sm active:scale-95 ${className}`}
      >
        <Plus className="w-5 h-5 stroke-[2.5]" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`w-full py-3 px-6 rounded-full bg-primary text-on-primary font-sans font-medium text-sm hover:bg-primary-hover transition-colors shadow-sm active:scale-98 flex items-center justify-center ${className}`}
    >
      <span>New Campus Buzz</span>
    </button>
  );
}
