"use client";

import React, { useState } from "react";
import { Shield } from "lucide-react";
import { useRouter } from "next/navigation";
import SendAnonymousModal from "@/components/messaging/SendAnonymousModal";

interface AnonymousMessageButtonProps {
  targetUserId: string;
  targetUsername: string;
  targetDisplayName: string;
  isAuthenticated: boolean;
}

export default function AnonymousMessageButton({
  targetUserId,
  targetUsername,
  targetDisplayName,
  isAuthenticated,
}: AnonymousMessageButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);

  const handleClick = () => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    setIsOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-full border border-border hover:border-primary/50 text-text hover:text-primary font-sans text-sm font-medium transition-colors"
      >
        <Shield className="w-4 h-4 text-primary stroke-[2]" />
        <span>Send Anonymous Note</span>
      </button>

      {isOpen && (
        <SendAnonymousModal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          targetUserId={targetUserId}
          targetUsername={targetUsername}
          targetDisplayName={targetDisplayName}
        />
      )}
    </>
  );
}
