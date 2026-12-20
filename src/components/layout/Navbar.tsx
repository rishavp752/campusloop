"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import ThemeToggle from "@/components/ui/ThemeToggle";
import Avatar from "@/components/ui/Avatar";
import {
  Home,
  Compass,
  Trophy,
  User,
  Plus,
  MessageSquare,
  Heart,
  Settings,
  ShieldAlert,
  LogOut,
  Send,
  Gamepad2,
  Users,
} from "lucide-react";
import CreatePostModal from "@/components/posts/CreatePostModal";
import { motion, AnimatePresence } from "framer-motion";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, counts, logout } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    function handleOpenCreate() {
      setIsCreateOpen(true);
    }
    window.addEventListener("open-create-post", handleOpenCreate);
    return () => window.removeEventListener("open-create-post", handleOpenCreate);
  }, []);

  const navLinks = user
    ? [
        { label: "Home", href: "/home" },
        { label: "Explore", href: "/explore" },
        { label: "Leaderboard", href: "/leaderboard" },
        { label: "Campus Buzz", href: "/anonymous" },
        { label: "Race", href: "/race" },
        {
          label: "Messages",
          href: "/messages",
          hasUnread: counts.unreadMessages + counts.pendingRequests > 0,
        },
        {
          label: "Groups",
          href: "/groups",
          hasUnread: (counts.pendingGroupInvites || 0) > 0,
        },
      ]
    : [
        { label: "Home", href: "/" },
        { label: "Explore", href: "/explore" },
        { label: "Leaderboard", href: "/leaderboard" },
        { label: "Campus Buzz", href: "/anonymous" },
        { label: "Race", href: "/race" },
      ];

  const isLinkActive = (href: string) => {
    if (href === "/" || href === "/home") {
      return pathname === "/" || pathname === "/home";
    }
    return pathname.startsWith(href);
  };

  const mobileNavItems = [
    { label: "Home", href: user ? "/home" : "/", icon: Home },
    { label: "Explore", href: "/explore", icon: Compass },
    { label: "Race", href: "/race", icon: Gamepad2 },
    { label: "Buzz", href: "/anonymous", icon: MessageSquare },
    ...(user
      ? [
          {
            label: "Chats",
            href: "/messages",
            icon: Send,
            hasUnread: counts.unreadMessages + counts.pendingRequests > 0,
          },
        ]
      : [{ label: "Sign in", href: "/login", icon: User }]),
  ];

  return (
    <>
      {/* DESKTOP STICKY ARCHITECTURAL HEADER (>= 1024px) */}
      <header className="hidden lg:block fixed top-0 inset-x-0 z-40 h-16 glass-strong hairline-b">
        <div className="mx-auto max-w-6xl h-full px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Clean Single-Line Brand Wordmark */}
          <Link
            prefetch={false}
            href={user ? "/home" : "/"}
            className="flex items-center gap-2.5 group whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="3"
                  width="12"
                  height="12"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="2.2"
                />
                <rect
                  x="9"
                  y="9"
                  width="12"
                  height="12"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="2.2"
                />
              </svg>
            </span>
            <span className="font-display font-bold text-[17px] tracking-tight text-text">
              Campus<span className="text-campus-primary-bright dark:text-text">Loop</span>
            </span>
          </Link>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="flex items-center gap-7">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  prefetch={false}
                  key={link.href}
                  href={link.href}
                  className={`relative py-5 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active ? "text-text" : "text-muted hover:text-text"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {link.label}
                    {link.hasUnread && (
                      <span className="w-1.5 h-1.5 rounded-full bg-coral inline-block" />
                    )}
                  </span>
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-underline"
                      transition={{ type: "spring", stiffness: 500, damping: 38 }}
                      className="absolute bottom-0 inset-x-0 h-[2px] bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action + Controls */}
          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle />

            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
                  <span>New Buzz</span>
                </button>

                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    aria-label="User navigation menu"
                    className="rounded-full ring-1 ring-border hover:ring-primary/50 transition-all p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Avatar
                      name={user.profile?.displayName}
                      username={user.username}
                      src={user.profile?.avatarUrl}
                      size="sm"
                    />
                  </button>

                  <AnimatePresence>
                    {isUserMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.97, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97, y: -4 }}
                        transition={{ duration: 0.14 }}
                        className="absolute right-0 mt-2 w-56 rounded-xl bg-surface-elevated hairline shadow-lg p-1.5 z-50 focus:outline-none"
                      >
                        <div className="px-3 py-2 border-b border-border mb-1">
                          <p className="font-display font-semibold text-sm text-text truncate">
                            {user.profile?.displayName || user.username}
                          </p>
                          <p className="text-xs text-muted truncate">@{user.username}</p>
                        </div>

                        <Link
                          prefetch={false}
                          href={`/u/${user.username}`}
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                        >
                          <User className="w-4 h-4 text-muted stroke-[1.8]" />
                          <span>My Profile</span>
                        </Link>

                        <Link
                          prefetch={false}
                          href="/groups"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center justify-between px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                        >
                          <span className="flex items-center gap-2.5">
                            <Users className="w-4 h-4 text-primary stroke-[1.8]" />
                            <span>Private Groups</span>
                          </span>
                          {(counts.pendingGroupInvites || 0) > 0 && (
                            <span className="text-xs font-mono text-coral tabular-nums">
                              {counts.pendingGroupInvites}
                            </span>
                          )}
                        </Link>

                        <Link
                          prefetch={false}
                          href="/crushes"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                        >
                          <Heart className="w-4 h-4 text-coral stroke-[1.8]" />
                          <span>Secret Crushes</span>
                        </Link>

                        <Link
                          prefetch={false}
                          href="/notifications"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center justify-between px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                        >
                          <span>Alerts</span>
                          {counts.unreadNotifications > 0 && (
                            <span className="text-xs font-mono text-coral tabular-nums">
                              {counts.unreadNotifications}
                            </span>
                          )}
                        </Link>

                        <Link
                          prefetch={false}
                          href="/settings"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                        >
                          <Settings className="w-4 h-4 text-muted stroke-[1.8]" />
                          <span>Settings</span>
                        </Link>

                        {user.role === "ADMIN" && (
                          <Link
                            prefetch={false}
                            href="/admin"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                          >
                            <ShieldAlert className="w-4 h-4 text-primary stroke-[1.8]" />
                            <span>Admin Hub</span>
                          </Link>
                        )}

                        <div className="border-t border-border mt-1 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              logout();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-coral hover:bg-coral/10 rounded-lg transition-colors text-left"
                          >
                            <LogOut className="w-4 h-4 stroke-[1.8]" />
                            <span>Log out</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-4">
                <Link
                  prefetch={false}
                  href="/login"
                  className="text-[13.5px] font-medium text-muted hover:text-text transition-colors whitespace-nowrap shrink-0"
                >
                  Sign in
                </Link>
                <Link
                  prefetch={false}
                  href="/signup"
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-medium hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0"
                >
                  Join Campus
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MOBILE TOP BAR (< 1024px) */}
      <header className="lg:hidden fixed top-0 inset-x-0 h-14 glass-strong hairline-b px-4 flex items-center justify-between z-40">
        <Link
          prefetch={false}
          href={user ? "/home" : "/"}
          className="flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <span className="w-7 h-7 rounded-lg bg-primary text-on-primary flex items-center justify-center shadow-sm">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="12" height="12" rx="3" stroke="currentColor" strokeWidth="2.2" />
              <rect x="9" y="9" width="12" height="12" rx="3" stroke="currentColor" strokeWidth="2.2" />
            </svg>
          </span>
          <span className="font-display font-bold text-[16px] tracking-tight text-text">
            Campus<span className="text-campus-primary-bright dark:text-text">Loop</span>
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />

          {user ? (
            <Link prefetch={false} href={`/u/${user.username}`}>
              <Avatar
                name={user.profile?.displayName}
                username={user.username}
                src={user.profile?.avatarUrl}
                size="xs"
              />
            </Link>
          ) : (
            <Link
              prefetch={false}
              href="/signup"
              className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-medium whitespace-nowrap shrink-0"
            >
              Join
            </Link>
          )}
        </div>
      </header>

      {/* MOBILE COMPACT BOTTOM BAR (< 1024px) */}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 h-14 glass-strong hairline-t px-2">
        <div className="mx-auto flex h-full max-w-md items-center justify-around">
          {mobileNavItems.map((item) => {
            const active = isLinkActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                prefetch={false}
                key={item.href}
                href={item.href}
                className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 h-full transition-colors ${
                  active ? "text-primary font-medium" : "text-muted hover:text-text"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                    className="absolute top-0 inset-x-4 h-[2px] bg-primary"
                  />
                )}
                <div className="relative">
                  <Icon className="h-[18px] w-[18px] stroke-[1.9]" />
                  {item.hasUnread && (
                    <span className="absolute -top-0.5 -right-1 w-1.5 h-1.5 rounded-full bg-coral" />
                  )}
                </div>
                <span className="text-[10.5px] leading-none">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Create Post Modal */}
      <CreatePostModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => {
          setIsCreateOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}
