"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Flag,
  Gamepad2,
  Heart,
  Lock,
  MessageSquare,
  Shield,
} from "lucide-react";
import ProfileCard from "@/components/profile/ProfileCard";
import heroCampusImg from "@/assets/images/hero_campus_courtyard_1797602097474.jpg";
import libraryCollabImg from "@/assets/images/campus_library_collab_1797602098076.jpg";
import eveningWalkwayImg from "@/assets/images/campus_evening_walkway_1797602097695.jpg";
import buggyHeroImg from "@/assets/images/buggy_blitz_hero_1797608993264.jpg";

interface FeaturedStudent {
  id: string;
  username: string;
  displayName: string;
  bio?: string | null;
  college?: string | null;
  department?: string | null;
  academicYear?: string | null;
  avatarUrl?: string | null;
  greenCount: number;
  redCount: number;
  greenPercentage: number;
  totalVotes: number;
  secretLoverCount: number;
  statusText: string;
  interests?: string[];
}

interface LandingShowcaseProps {
  featuredStudents: FeaturedStudent[];
}

const DEPARTMENTS = [
  "Computer Science & Engineering",
  "Electronics & Communication",
  "Information Technology",
  "AI & Machine Learning",
  "Mechanical Engineering",
  "Electrical Engineering",
  "Civil Engineering",
  "Applied Electronics",
];

const STEPS = [
  {
    index: "01",
    title: "Peer Flag Index",
    subtitle: "Constructive campus reputation",
  },
  {
    index: "02",
    title: "2-Note Anon Gate",
    subtitle: "Mutual consent before full chat",
  },
  {
    index: "03",
    title: "Mutual Secret Crushes",
    subtitle: "Sealed until both peers match",
  },
  {
    index: "04",
    title: "Campus Buzz & Polls",
    subtitle: "Real threads without social pressure",
  },
];

const REVEAL_EASE = [0.16, 1, 0.3, 1] as const;

export default function LandingShowcase({
  featuredStudents,
}: LandingShowcaseProps) {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  // Hero Parallax
  const heroContainerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroContainerRef,
    offset: ["start start", "end start"],
  });
  const heroImageY = useTransform(heroProgress, [0, 1], ["0%", "14%"]);
  const heroImageScale = useTransform(heroProgress, [0, 1], [1.04, 1.12]);

  // Sticky Storytelling Active Step
  const [activeStep, setActiveStep] = useState(0);

  // Interactive Demo States inside Story Cards (so every control works!)
  const [demoFlags, setDemoFlags] = useState({ green: 42, red: 3, voted: null as "GREEN" | "RED" | null });
  const [demoPollChoice, setDemoPollChoice] = useState<number | null>(null);
  const [demoConsentUnlocked, setDemoConsentUnlocked] = useState(false);

  const demoTotalFlags = demoFlags.green + demoFlags.red;
  const demoGreenPct = Math.round((demoFlags.green / demoTotalFlags) * 100);

  const pollOptions = [
    { label: "Indie Acoustic Night", baseVotes: 64 },
    { label: "Live Rock & Bangla Band", baseVotes: 48 },
    { label: "Late-Night DJ Set", baseVotes: 29 },
  ];
  const pollTotalVotes =
    pollOptions.reduce((sum, o) => sum + o.baseVotes, 0) +
    (demoPollChoice !== null ? 1 : 0);

  const handleDemoFlag = (type: "GREEN" | "RED") => {
    setDemoFlags((prev) => {
      if (prev.voted === type) return prev;
      const nextGreen =
        type === "GREEN"
          ? prev.green + 1
          : prev.voted === "GREEN"
          ? prev.green - 1
          : prev.green;
      const nextRed =
        type === "RED"
          ? prev.red + 1
          : prev.voted === "RED"
          ? prev.red - 1
          : prev.red;
      return { green: nextGreen, red: nextRed, voted: type };
    });
  };

  const scrollToStep = (idx: number) => {
    const el = document.getElementById(`story-step-${idx}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <div className="relative w-full">
      {/* Scroll Progress Hairline pinned beneath fixed header */}
      <motion.div
        style={{ scaleX: smoothProgress }}
        className="fixed top-14 lg:top-16 left-0 right-0 h-[2px] bg-primary origin-left z-40 pointer-events-none"
      />

      {/* ================= HERO SECTION ================= */}
      <section
        ref={heroContainerRef}
        className="max-w-6xl mx-auto px-6 md:px-10 pt-10 md:pt-16 pb-12"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <div className="lg:col-span-8">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: REVEAL_EASE }}
              className="text-xs font-medium text-muted mb-4 tracking-wide"
            >
              Open to All Colleges · Independent Student Network
            </motion.p>

            <h1 className="font-display font-bold text-[clamp(2.5rem,5.2vw,4.5rem)] leading-[1.04] tracking-[-0.04em] text-text text-balance">
              <span className="block overflow-hidden">
                <motion.span
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.65, ease: REVEAL_EASE }}
                  className="block"
                >
                  Where campus reputation
                </motion.span>
              </span>
              <span className="block overflow-hidden">
                <motion.span
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.65, delay: 0.08, ease: REVEAL_EASE }}
                  className="block text-primary"
                >
                  meets honest conversation.
                </motion.span>
              </span>
            </h1>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16, ease: REVEAL_EASE }}
            className="lg:col-span-4 flex flex-col gap-5 pb-1"
          >
            <p className="text-[15px] leading-relaxed text-muted">
              A quiet, high-trust space built for students across colleges and universities to recognize peers, share candid campus polls, and connect without personal email or phone exposure.
            </p>
            <div className="flex items-center gap-4 flex-wrap">
              <Link
                prefetch={process.env.NODE_ENV === "production"}
                href="/signup"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0"
              >
                <span>Join your campus</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                prefetch={process.env.NODE_ENV === "production"}
                href="/explore"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-text hover:text-primary transition-colors whitespace-nowrap shrink-0"
              >
                <span>Browse directory</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Parallax Architectural Hero Visual */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.22, ease: REVEAL_EASE }}
          className="relative mt-10 md:mt-14 aspect-[16/9] max-h-[540px] w-full rounded-2xl overflow-hidden border border-border bg-soft"
        >
          {/* Fallback architectural gradient mesh */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-soft via-bg to-soft flex items-center justify-center"
          >
            <span className="font-display text-sm text-muted">CampusLoop · Multi-Campus Commons</span>
          </div>

          <motion.img
            src={heroCampusImg.src}
            alt="Modern engineering campus courtyard at golden hour"
            referrerPolicy="no-referrer"
            style={{ y: heroImageY, scale: heroImageScale }}
            className="relative z-10 w-full h-full object-cover will-change-transform"
          />

          {/* Measured contrast scrim */}
          <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />

          <div className="absolute bottom-0 inset-x-0 z-30 p-6 md:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
            <div>
              <p className="text-xs font-mono text-white/75">
                00 · All Colleges &amp; Universities
              </p>
              <p className="font-display font-semibold text-lg md:text-xl mt-1">
                Built independently for real student dialogue.
              </p>
            </div>
            <p className="text-xs text-white/80 max-w-xs leading-relaxed">
              Recovery-key authentication. Zero personal contact collection.
            </p>
          </div>
        </motion.div>

        {/* 4-Column Capability Index Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-border mt-2">
          {STEPS.map((item, idx) => (
            <motion.button
              key={item.index}
              type="button"
              onClick={() => scrollToStep(idx)}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.45, delay: idx * 0.06, ease: REVEAL_EASE }}
              className="text-left py-5 px-4 first:pl-0 last:pr-0 border-r last:border-r-0 border-border/70 hover:bg-soft/50 transition-colors group"
            >
              <span className="font-mono text-xs text-primary tabular-nums block">
                {item.index}
              </span>
              <span className="font-display font-semibold text-sm text-text mt-1 block group-hover:text-primary transition-colors">
                {item.title}
              </span>
              <span className="text-xs text-muted mt-0.5 block">
                {item.subtitle}
              </span>
            </motion.button>
          ))}
        </div>
      </section>

      {/* ================= KINETIC DEPARTMENT MARQUEE ================= */}
      <section className="w-full border-y border-border bg-surface-elevated/60 overflow-hidden py-4 my-8">
        <div className="flex w-max animate-marquee">
          {[...DEPARTMENTS, ...DEPARTMENTS].map((dept, idx) => (
            <div
              key={idx}
              className="flex items-center gap-6 px-6 text-xs font-medium text-muted whitespace-nowrap"
            >
              <span>{dept}</span>
              <span className="text-border" aria-hidden="true">
                /
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ================= STICKY SCROLL STORYTELLING ================= */}
      <section className="max-w-6xl mx-auto px-6 md:px-10 py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Sticky Index Column */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-8">
            <div>
              <p className="text-xs font-medium text-primary mb-2">
                Platform Architecture
              </p>
              <h2 className="font-display font-bold text-3xl md:text-4xl tracking-tight text-text text-balance">
                Four quiet mechanics that keep campus social honest.
              </h2>
              <p className="text-sm text-muted mt-3 leading-relaxed max-w-md">
                Every interaction is structured around mutual consent, constructive peer signals, and strict identity protection.
              </p>
            </div>

            <div className="border-t border-border divide-y divide-border">
              {STEPS.map((step, idx) => {
                const isActive = activeStep === idx;
                return (
                  <button
                    key={step.index}
                    type="button"
                    onClick={() => scrollToStep(idx)}
                    className={`w-full py-3.5 flex items-center justify-between text-left transition-colors ${
                      isActive ? "text-text" : "text-muted hover:text-text"
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isActive ? "text-primary font-semibold" : "text-muted"
                        }`}
                      >
                        {step.index}
                      </span>
                      <span className="font-display font-medium text-sm">
                        {step.title}
                      </span>
                    </div>
                    <span
                      className={`text-xs transition-opacity ${
                        isActive ? "opacity-100 text-primary" : "opacity-0"
                      }`}
                    >
                      Active
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Scrolling Interactive Cards */}
          <div className="lg:col-span-7 flex flex-col gap-10">
            {/* STEP 01: Peer Flag Reputation */}
            <motion.div
              id="story-step-0"
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              onViewportEnter={() => setActiveStep(0)}
              viewport={{ once: false, amount: 0.45 }}
              transition={{ duration: 0.55, ease: REVEAL_EASE }}
              className="rounded-2xl border border-border bg-surface-elevated overflow-hidden"
            >
              <div className="aspect-[16/9] w-full overflow-hidden bg-soft relative">
                <img
                  src={libraryCollabImg.src}
                  alt="Engineering students collaborating in sunlit campus library"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              </div>

              <div className="p-6 md:p-8 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-primary tabular-nums">
                    01 · Peer Flag Reputation
                  </span>
                  <span className="text-xs text-muted font-mono tabular-nums">
                    {demoGreenPct}% positive
                  </span>
                </div>

                <div>
                  <h3 className="font-display font-semibold text-xl text-text">
                    Celebrate helpful classmates with Green & Red Flags.
                  </h3>
                  <p className="text-sm text-muted mt-2 leading-relaxed">
                    Votes are anonymous and aggregated into a transparent reputation ratio. Test the live flag meter below.
                  </p>
                </div>

                {/* Live Interactive Flag Preview */}
                <div className="p-4 rounded-xl bg-soft/60 border border-border space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text">Sample Reputation Ratio</span>
                    <span className="font-mono text-muted tabular-nums">
                      {demoFlags.green} green / {demoFlags.red} red
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-border overflow-hidden">
                    <motion.div
                      animate={{ width: `${demoGreenPct}%` }}
                      transition={{ duration: 0.35, ease: REVEAL_EASE }}
                      className="h-full bg-green rounded-full"
                    />
                  </div>
                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDemoFlag("GREEN")}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        demoFlags.voted === "GREEN"
                          ? "bg-green text-white border-green"
                          : "bg-surface-elevated border-border text-text hover:border-green"
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Green Flag</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDemoFlag("RED")}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        demoFlags.voted === "RED"
                          ? "bg-coral text-white border-coral"
                          : "bg-surface-elevated border-border text-text hover:border-coral"
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Red Flag</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* STEP 02: 2-Message Consent Anonymous Chat */}
            <motion.div
              id="story-step-1"
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              onViewportEnter={() => setActiveStep(1)}
              viewport={{ once: false, amount: 0.45 }}
              transition={{ duration: 0.55, ease: REVEAL_EASE }}
              className="rounded-2xl border border-border bg-surface-elevated p-6 md:p-8 space-y-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-primary tabular-nums">
                  02 · 2-Note Consent Gate
                </span>
                <Shield className="w-4 h-4 text-muted" />
              </div>

              <div>
                <h3 className="font-display font-semibold text-xl text-text">
                  Anonymous notes capped at two messages until both consent.
                </h3>
                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Send an honest compliment or ask a question without revealing your identity. Unlimited replies only unlock if both students click Continue.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-soft/60 border border-border space-y-3">
                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-lg bg-surface-elevated border border-border text-text max-w-[85%]">
                    <span className="block text-[11px] font-mono text-muted mb-1">
                      Anonymous Peer · Note 1 of 2
                    </span>
                    Great presentation on distributed systems in today&apos;s seminar.
                  </div>
                  <div className="p-3 rounded-lg bg-primary text-on-primary max-w-[85%] ml-auto">
                    <span className="block text-[11px] font-mono opacity-80 mb-1">
                      You · Note 1 of 2
                    </span>
                    Thank you! Happy to share the slide deck notes.
                  </div>
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between gap-3 flex-wrap">
                  <span className="text-xs text-muted flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-primary" />
                    <span>
                      {demoConsentUnlocked
                        ? "Mutual consent granted · Thread unlocked"
                        : "2-note limit reached · Mutual consent required"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDemoConsentUnlocked(!demoConsentUnlocked)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      demoConsentUnlocked
                        ? "bg-green text-white"
                        : "bg-primary text-on-primary hover:bg-primary-hover"
                    }`}
                  >
                    {demoConsentUnlocked ? "Unlocked" : "Simulate Consent"}
                  </button>
                </div>
              </div>
            </motion.div>

            {/* STEP 03: Mutual Secret Crushes */}
            <motion.div
              id="story-step-2"
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              onViewportEnter={() => setActiveStep(2)}
              viewport={{ once: false, amount: 0.45 }}
              transition={{ duration: 0.55, ease: REVEAL_EASE }}
              className="rounded-2xl border border-border bg-surface-elevated p-6 md:p-8 space-y-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-coral tabular-nums">
                  03 · Mutual Secret Crushes
                </span>
                <Heart className="w-4 h-4 text-coral" />
              </div>

              <div>
                <h3 className="font-display font-semibold text-xl text-text">
                  Zero awkwardness. Zero one-sided exposure.
                </h3>
                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Students only see their total admirer count. Individual names stay encrypted and sealed unless both students mark each other.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-soft/60 border border-border">
                  <span className="font-mono text-xs text-muted">One-sided</span>
                  <p className="font-display font-semibold text-sm text-text mt-1">
                    Identity stays sealed
                  </p>
                  <p className="text-xs text-muted mt-1 leading-relaxed">
                    Recipient only sees an anonymous increment to their admirer total.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-soft/60 border border-coral/30">
                  <span className="font-mono text-xs text-coral">Mutual match</span>
                  <p className="font-display font-semibold text-sm text-text mt-1">
                    Unlocked simultaneously
                  </p>
                  <p className="text-xs text-muted mt-1 leading-relaxed">
                    When both students select each other, direct chat opens right away.
                  </p>
                </div>
              </div>
            </motion.div>

            {/* STEP 04: Campus Buzz & Live Polls */}
            <motion.div
              id="story-step-3"
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              onViewportEnter={() => setActiveStep(3)}
              viewport={{ once: false, amount: 0.45 }}
              transition={{ duration: 0.55, ease: REVEAL_EASE }}
              className="rounded-2xl border border-border bg-surface-elevated overflow-hidden"
            >
              <div className="aspect-[16/9] w-full overflow-hidden bg-soft relative">
                <img
                  src={eveningWalkwayImg.src}
                  alt="Contemporary university campus plaza at twilight"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
              </div>

              <div className="p-6 md:p-8 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-primary tabular-nums">
                    04 · Campus Buzz & Polls
                  </span>
                  <MessageSquare className="w-4 h-4 text-muted" />
                </div>

                <div>
                  <h3 className="font-display font-semibold text-xl text-text">
                    Candid discussions and instant campus polls.
                  </h3>
                  <p className="text-sm text-muted mt-2 leading-relaxed">
                    Share feedback, debate fest lineups, or ask course questions anonymously. Click an option to preview live poll aggregation.
                  </p>
                </div>

                <div className="space-y-2">
                  {pollOptions.map((opt, idx) => {
                    const votes = opt.baseVotes + (demoPollChoice === idx ? 1 : 0);
                    const pct = Math.round((votes / pollTotalVotes) * 100);
                    const selected = demoPollChoice === idx;
                    const showResults = demoPollChoice !== null;

                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setDemoPollChoice(idx)}
                        className={`relative w-full text-left rounded-lg overflow-hidden px-4 py-2.5 flex items-center justify-between text-xs border transition-colors ${
                          selected
                            ? "border-primary font-medium"
                            : "border-border hover:border-muted"
                        }`}
                      >
                        <motion.div
                          initial={false}
                          animate={{ width: showResults ? `${pct}%` : "0%" }}
                          transition={{ duration: 0.4, ease: REVEAL_EASE }}
                          className={`absolute inset-y-0 left-0 ${
                            selected ? "bg-primary/15" : "bg-soft"
                          }`}
                        />
                        <span className="relative z-10 flex items-center gap-2 text-text">
                          {selected && <Check className="w-3.5 h-3.5 text-primary" />}
                          <span>{opt.label}</span>
                        </span>
                        {showResults && (
                          <span className="relative z-10 font-mono text-muted tabular-nums">
                            {pct}%
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ================= BUGGY BLITZ ARCADE SHOWCASE ================= */}
      <section className="max-w-6xl mx-auto px-6 md:px-10 py-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: REVEAL_EASE }}
          className="rounded-3xl border border-border bg-surface-elevated overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
        >
          <div className="lg:col-span-6 p-7 md:p-10 flex flex-col justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider mb-3">
                <Gamepad2 className="w-4 h-4" />
                <span>Campus Arcade · Real-Time Multiplayer</span>
              </span>
              <h2 className="font-display font-bold text-2xl md:text-4xl tracking-tight text-text text-balance">
                Challenge campus friends in Buggy Blitz.
              </h2>
              <p className="text-sm text-muted mt-3 leading-relaxed">
                Drift coastal curves, fire Coconut Bombs and Shock Zaps, race solo against smart AI bots, or open a private 6-player room and share an invite code in seconds.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                prefetch={process.env.NODE_ENV === "production"}
                href="/race"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-hover transition-colors whitespace-nowrap"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>Play Buggy Blitz</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <span className="text-xs font-mono text-muted">
                Solo AI Bots · Friends Invite Rooms · 3 Circuits
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[240px] bg-soft">
            <img
              src={buggyHeroImg.src}
              alt="Buggy Blitz arcade beach racing showdown"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
          </div>
        </motion.div>
      </section>

      {/* ================= DIRECTORY SHOWCASE (WHEN POPULATED) ================= */}
      {featuredStudents.length > 0 && (
        <section className="max-w-6xl mx-auto px-6 md:px-10 py-14 border-t border-border">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-primary mb-1.5">
                Student Directory
              </p>
              <h2 className="font-display font-bold text-2xl md:text-3xl tracking-tight text-text">
                Active peers across campuses
              </h2>
            </div>
            <Link
              prefetch={process.env.NODE_ENV === "production"}
              href="/explore"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>View full directory</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {featuredStudents.map((student, idx) => (
              <motion.div
                key={student.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: REVEAL_EASE }}
              >
                <ProfileCard student={student} />
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* ================= CLOSING EDITORIAL CTA & FOOTER ================= */}
      <section className="max-w-6xl mx-auto px-6 md:px-10 pt-10 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: REVEAL_EASE }}
          className="rounded-2xl border border-border bg-surface-elevated p-8 md:p-14 flex flex-col md:flex-row md:items-center justify-between gap-8"
        >
          <div className="max-w-xl">
            <h2 className="font-display font-bold text-2xl md:text-4xl tracking-tight text-text text-balance">
              Ready to step into your campus loop?
            </h2>
            <p className="text-sm text-muted mt-2.5 leading-relaxed">
              Create your student profile in thirty seconds using a private recovery key. No personal email or phone number needed.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <Link
              prefetch={process.env.NODE_ENV === "production"}
              href="/signup"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors whitespace-nowrap"
            >
              <span>Create profile</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>

        <footer className="mt-14 pt-6 border-t border-border text-xs text-muted flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>
            © {new Date().getFullYear()} CampusLoop · Independently operated for students across colleges &amp; universities.
          </p>
          <div className="flex items-center gap-6">
            <Link prefetch={process.env.NODE_ENV === "production"} href="/community-guidelines" className="hover:text-text transition-colors">
              Guidelines
            </Link>
            <Link prefetch={process.env.NODE_ENV === "production"} href="/privacy" className="hover:text-text transition-colors">
              Privacy
            </Link>
            <Link prefetch={process.env.NODE_ENV === "production"} href="/terms" className="hover:text-text transition-colors">
              Terms
            </Link>
          </div>
        </footer>
      </section>
    </div>
  );
}
