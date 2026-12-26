"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import ThemeToggle from "@/components/ui/ThemeToggle";
import Avatar from "@/components/ui/Avatar";
import BrandLogo from "@/components/ui/BrandLogo";
import {
  Home,
  Compass,
  Bell,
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
import { getCached, setCached, invalidateCache } from "@/lib/fast-cache";

const ENABLE_PREFETCH = process.env.NODE_ENV === "production";

function warmDataCache(href: string) {
  if (href === "/explore" && !getCached("discover:", false)) {
    fetch("/api/discover")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.students) setCached("discover:", d.students, 30_000);
      })
      .catch(() => {});
  } else if (href === "/leaderboard" && !getCached("leaderboard:timeframe=overall", false)) {
    fetch("/api/leaderboard?timeframe=overall")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.leaderboard) setCached("leaderboard:timeframe=overall", d.leaderboard, 30_000);
      })
      .catch(() => {});
  } else if (href === "/anonymous" && !getCached("posts:latest", false)) {
    fetch("/api/posts?tab=latest")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.posts) setCached("posts:latest", d.posts, 20_000);
      })
      .catch(() => {});
  }
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, counts, logout } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setPendingHref(null);
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    };
  }, []);

  const handleNavClick = (href: string) => {
    if (href === pathname) return;
    setPendingHref(href);
    if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    pendingTimerRef.current = setTimeout(() => setPendingHref(null), 5000);
  };

  const handleNavIntent = (href: string) => {
    // Never eagerly prefetch the heavy 3D /race bundle until explicitly clicked
    if (ENABLE_PREFETCH && href !== "/race") {
      router.prefetch(href);
    }
    warmDataCache(href);
  };

  // Pre-warm core routes & public data during browser idle time for instant 0ms tab switches
  // Intentionally excludes /race so the 3D racing engine only loads on demand
  useEffect(() => {
    const warm = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (ENABLE_PREFETCH) {
        ["/home", "/explore", "/leaderboard", "/anonymous", "/messages", "/groups", "/notifications"].forEach(
          (route) => {
            try {
              router.prefetch(route);
            } catch {}
          }
        );
      }
      warmDataCache("/explore");
      warmDataCache("/leaderboard");
      warmDataCache("/anonymous");
    };
    const timer = setTimeout(warm, 800);
    return () => clearTimeout(timer);
  }, [router]);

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
        { label: "Hive Buzz", href: "/anonymous" },
        { label: "Games", href: "/race" },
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
        { label: "Hive Buzz", href: "/anonymous" },
        { label: "Games", href: "/race" },
      ];

  const effectivePath = pendingHref || pathname;

  const isLinkActive = (href: string) => {
    if (href === "/" || href === "/home") {
      return effectivePath === "/" || effectivePath === "/home";
    }
    return effectivePath.startsWith(href);
  };

  const mobileNavItems = [
    { label: "Home", href: user ? "/home" : "/", icon: Home },
    { label: "Explore", href: "/explore", icon: Compass },
    { label: "Games", href: "/race", icon: Gamepad2 },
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
      {/* SLIM INSTANT ROUTE TRANSITION BAR */}
      <AnimatePresence>
        {pendingHref && (
          <motion.div
            key="nav-progress"
            initial={{ scaleX: 0, opacity: 1 }}
            animate={{ scaleX: 0.85, opacity: 1 }}
            exit={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            style={{ transformOrigin: "left" }}
            className="fixed top-0 inset-x-0 z-50 h-[2.5px] bg-primary pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* DESKTOP STICKY ARCHITECTURAL HEADER (>= 1024px) */}
      <header className="hidden lg:block fixed top-0 inset-x-0 z-40 h-16 glass-strong hairline-b">
        <div className="mx-auto max-w-6xl h-full px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Clean Single-Line Brand Wordmark */}
          <Link
            prefetch={ENABLE_PREFETCH}
            href={user ? "/home" : "/"}
            onClick={() => handleNavClick(user ? "/home" : "/")}
            className="flex items-center group whitespace-nowrap shrink-0"
          >
            <BrandLogo size="md" />
          </Link>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="flex items-center gap-7">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  prefetch={ENABLE_PREFETCH && link.href !== "/race"}
                  key={link.href}
                  href={link.href}
                  onMouseEnter={() => handleNavIntent(link.href)}
                  onFocus={() => handleNavIntent(link.href)}
                  onTouchStart={() => handleNavIntent(link.href)}
                  onClick={() => handleNavClick(link.href)}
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
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle />

            {user ? (
              <>
                <Link
                  prefetch={ENABLE_PREFETCH}
                  href="/notifications"
                  aria-label="Notifications"
                  onClick={() => handleNavClick("/notifications")}
                  className="relative w-10 h-10 rounded-full flex items-center justify-center text-muted hover:text-text hover:bg-soft/70 transition-colors"
                >
                  <Bell className="w-[18px] h-[18px] stroke-[1.9]" />
                  {counts.unreadNotifications > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                      {counts.unreadNotifications > 99 ? "99+" : counts.unreadNotifications}
                    </span>
                  )}
                </Link>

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
                          prefetch={ENABLE_PREFETCH}
                          href={`/u/${user.username}`}
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                        >
                          <User className="w-4 h-4 text-muted stroke-[1.8]" />
                          <span>My Profile</span>
                        </Link>

                        <Link
                          prefetch={ENABLE_PREFETCH}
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
                          prefetch={ENABLE_PREFETCH}
                          href="/crushes"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                        >
                          <Heart className="w-4 h-4 text-coral stroke-[1.8]" />
                          <span>Secret Crushes</span>
                        </Link>

                        <Link
                          prefetch={ENABLE_PREFETCH}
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
                          prefetch={ENABLE_PREFETCH}
                          href="/settings"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-sm text-text hover:bg-soft rounded-lg transition-colors"
                        >
                          <Settings className="w-4 h-4 text-muted stroke-[1.8]" />
                          <span>Settings</span>
                        </Link>

                        {user.role === "ADMIN" && (
                          <Link
                            prefetch={ENABLE_PREFETCH}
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
                  prefetch={ENABLE_PREFETCH}
                  href="/login"
                  className="text-[13.5px] font-medium text-muted hover:text-text transition-colors whitespace-nowrap shrink-0"
                >
                  Sign in
                </Link>
                <Link
                  prefetch={ENABLE_PREFETCH}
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
          prefetch={ENABLE_PREFETCH}
          href={user ? "/home" : "/"}
          className="flex items-center group whitespace-nowrap shrink-0"
        >
          <BrandLogo size="sm" />
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          {user && (
            <Link
              prefetch={ENABLE_PREFETCH}
              href="/notifications"
              aria-label="Notifications"
              onClick={() => handleNavClick("/notifications")}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-muted hover:text-text hover:bg-soft/70 transition-colors"
            >
              <Bell className="w-[18px] h-[18px] stroke-[1.9]" />
              {counts.unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                  {counts.unreadNotifications > 99 ? "99+" : counts.unreadNotifications}
                </span>
              )}
            </Link>
          )}

          {user ? (
            <Link prefetch={ENABLE_PREFETCH} href={`/u/${user.username}`}>
              <Avatar
                name={user.profile?.displayName}
                username={user.username}
                src={user.profile?.avatarUrl}
                size="xs"
              />
            </Link>
          ) : (
            <Link
              prefetch={ENABLE_PREFETCH}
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
                prefetch={ENABLE_PREFETCH && item.href !== "/race"}
                key={item.href}
                href={item.href}
                onClick={() => handleNavClick(item.href)}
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
          invalidateCache("posts:");
          window.dispatchEvent(new CustomEvent("hive:posts-updated"));
          router.refresh();
        }}
      />
    </>
  );
}
