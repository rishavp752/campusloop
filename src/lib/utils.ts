import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(dateInput: Date | string | number): string {
  const date = new Date(dateInput);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 5) return "just now";
  if (diffInSeconds < 60) return `${diffInSeconds}s ago`;

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) return "yesterday";
  if (diffInDays < 7) return `${diffInDays}d ago`;

  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInWeeks < 4) return `${diffInWeeks}w ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

export function calculateRating(greenVotes: number, redVotes: number) {
  const totalVotes = greenVotes + redVotes;
  if (totalVotes === 0) {
    return {
      totalVotes: 0,
      greenVotes: 0,
      redVotes: 0,
      greenPercentage: 0,
      redPercentage: 0,
      statusText: "Waiting for the first flag.",
      isUnrated: true,
    };
  }

  const greenPercentage = Math.round((greenVotes / totalVotes) * 100);
  const redPercentage = 100 - greenPercentage;

  let statusText = "Certified Fresh";
  if (greenPercentage >= 90) statusText = "Campus Icon ⭐";
  else if (greenPercentage >= 75) statusText = "Green Flag Energy ✨";
  else if (greenPercentage >= 50) statusText = "Balanced Vibe 🌱";
  else if (greenPercentage >= 35) statusText = "Proceed with Caution ⚠️";
  else statusText = "Red Flag Territory 🚩";

  return {
    totalVotes,
    greenVotes,
    redVotes,
    greenPercentage,
    redPercentage,
    statusText,
    isUnrated: false,
  };
}

export function formatCount(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return num.toString();
}
