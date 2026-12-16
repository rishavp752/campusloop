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
  Bell,
  Settings,
  ShieldAlert,
  LogOut,
  Send,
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

  // Close user menu on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Listen to global open-create-post event
  useEffect(() => {
    function handleOpenCreate() {
      setIsCreateOpen(true);
    }
    window.addEventListener("open-create-post", handleOpenCreate);
    return () => window.removeEventListener("open-create-post", handleOpenCreate);
  }, []);

  const navLinks = [
    { label: "Home", href: user ? "/home" : "/" },
    { label: "Explore", href: "/explore" },
    { label: "Leaderboard", href: "/leaderboard" },
    { label: "Anonymous", href: "/anonymous" },
    ...(user
      ? [
          {
            label: "Crushes",
            href: "/crushes",
            badge: null,
          },
          {
            label: "Messages",
            href: "/messages",
            hasUnread: counts.unreadMessages + counts.pendingRequests > 0,
          },
          {
            label: "Alerts",
            href: "/notifications",
            hasUnread: counts.unreadNotifications > 0,
          },
        ]
      : []),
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
    { label: "Ranks", href: "/leaderboard", icon: Trophy },
    { label: "Buzz", href: "/anonymous", icon: MessageSquare },
    ...(user
      ? [
          { label: "Crush", href: "/crushes", icon: Heart },
          {
            label: "Chats",
            href: "/messages",
            icon: Send,
            hasUnread: counts.unreadMessages + counts.pendingRequests > 0,
          },
        ]
      : [{ label: "Login", href: "/login", icon: User }]),
  ];

  return (
    <>
      {/* DESKTOP FLOATING PILL NAVBAR (>= 1024px) */}
      <header className="hidden lg:flex fixed top-0 inset-x-0 z-40 px-6 pt-4 pointer-events-none">
        <div className="glass-strong mx-auto w-full max-w-5xl rounded-full px-4 py-2 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.85)] flex items-center justify-between pointer-events-auto">
          {/* Left: Brand Logo */}
          <Link href={user ? "/home" : "/"} className="flex items-center gap-2.5 group pl-1">
            <span className="relative grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-primary to-[#5E32C2] dark:from-[#3DFFA2] dark:to-[#0f6b45] text-[13px] font-bold text-white dark:text-[#04160e] shadow-[0_0_20px_-3px_rgba(167,139,250,0.6)] dark:shadow-[0_0_24px_-4px_rgba(61,255,162,0.8)] transition-transform group-hover:scale-105">
              CL
            </span>
            <span className="font-display font-semibold text-[17px] tracking-tight text-text">
              CampusLoop
            </span>
          </Link>

          {/* Center: Nav Pills with Inset Active Glow */}
          <nav className="flex items-center gap-1">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all flex items-center ${
                    active
                      ? "text-text font-semibold"
                      : "text-muted hover:text-text hover:bg-soft/40"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill-active"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-full bg-primary/10 dark:bg-white/10 ring-1 ring-inset ring-primary/20 dark:ring-white/10"
                    />
                  )}
                  <span className="relative">{link.label}</span>
                  {link.hasUnread && (
                    <span className="relative w-[6px] h-[6px] rounded-full bg-coral inline-block ml-1.5 -translate-y-0.5" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Actions & User Avatar */}
          <div className="flex items-center gap-3">
            {user && (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="hidden xl:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary/10 hover:bg-primary/20 text-primary text-[12px] font-semibold transition-all border border-primary/20 hover:scale-105 active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>New Buzz</span>
              </button>
            )}

            <ThemeToggle />

            {user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  aria-label="User navigation menu"
                  className="rounded-full ring-2 ring-transparent hover:ring-primary/30 transition-all p-0.5 focus:outline-none"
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
                      initial={{ opacity: 0, scale: 0.96, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-52 rounded-2xl bg-surface-elevated hairline shadow-xl p-1.5 z-50 focus:outline-none"
                    >
                      <div className="px-3 py-2 border-b border-border mb-1">
                        <p className="font-display font-semibold text-sm text-text truncate">
                          {user.profile?.displayName || user.username}
                        </p>
                        <p className="text-xs text-muted truncate">@{user.username}</p>
                      </div>

                      <Link
                        href={`/u/${user.username}`}
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-xl transition-colors"
                      >
                        <User className="w-4 h-4 text-muted stroke-[2]" />
                        <span>My Profile</span>
                      </Link>

                      <Link
                        href="/crushes"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-xl transition-colors"
                      >
                        <Heart className="w-4 h-4 text-coral stroke-[2]" />
                        <span>Secret Crushes</span>
                      </Link>

                      <Link
                        href="/settings"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-xl transition-colors"
                      >
                        <Settings className="w-4 h-4 text-muted stroke-[2]" />
                        <span>Settings</span>
                      </Link>

                      {user.role === "ADMIN" && (
                        <Link
                          href="/admin"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-xl transition-colors"
                        >
                          <ShieldAlert className="w-4 h-4 text-primary stroke-[2]" />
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
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-coral hover:bg-coral/10 rounded-xl transition-colors text-left"
                        >
                          <LogOut className="w-4 h-4 stroke-[2]" />
                          <span>Log out</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="text-xs font-semibold text-muted hover:text-text px-3 py-1.5 transition-colors"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover transition-colors shadow-sm"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MOBILE TOP BAR (< 1024px) */}
      <header className="lg:hidden fixed top-0 inset-x-0 h-[56px] glass-strong px-4 flex items-center justify-between z-40">
        <Link href={user ? "/home" : "/"} className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-[#5E32C2] dark:from-[#3DFFA2] dark:to-[#0f6b45] text-white dark:text-[#04160e] flex items-center justify-center font-display font-bold text-xs tracking-tight shadow-sm">
            CL
          </span>
          <span className="font-display font-semibold text-[16px] tracking-tight text-text">
            CampusLoop
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          {user && (
            <Link href={`/u/${user.username}`}>
              <Avatar
                name={user.profile?.displayName}
                username={user.username}
                src={user.profile?.avatarUrl}
                size="xs"
              />
            </Link>
          )}

          {!user && (
            <Link
              href="/login"
              className="px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-semibold"
            >
              Log in
            </Link>
          )}
        </div>
      </header>

      {/* MOBILE FLOATING BOTTOM DOCK (< 1024px) */}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pb-3 pointer-events-none">
        <div className="glass-strong mx-auto flex max-w-md items-center justify-between rounded-[26px] px-2 py-1.5 shadow-[0_-10px_40px_-12px_rgba(0,0,0,0.85)] pointer-events-auto">
          {mobileNavItems.map((item) => {
            const active = isLinkActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-1 flex-col items-center gap-1 rounded-[20px] py-2 transition-colors ${
                  active ? "text-text font-semibold" : "text-muted hover:text-text"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-active"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-[20px] bg-primary/10 dark:bg-white/10"
                  />
                )}
                <div className="relative">
                  <Icon
                    className={`h-[18px] w-[18px] transition-colors ${
                      active ? "text-primary dark:text-[#3DFFA2]" : "text-muted"
                    }`}
                  />
                  {item.hasUnread && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-coral ring-2 ring-bg" />
                  )}
                </div>
                <span className="relative text-[10px] font-medium tracking-wide">
                  {item.label}
                </span>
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
