"use client";

import React, { useEffect, useRef, useState } from "react";
import { Ban, ShieldAlert, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Point {
  x: number;
  y: number;
}

interface CrackBranch {
  points: Point[];
  depth: number;
  width: number;
  alpha: number;
}

interface GlassCrackOverlayProps {
  isActive: boolean;
  reason?: "BLOCKED" | "DECLINED";
  onDismiss?: () => void;
  title?: string;
  subtitle?: string;
}

export default function GlassCrackOverlay({
  isActive,
  reason = "BLOCKED",
  onDismiss,
  title,
  subtitle,
}: GlassCrackOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shudder, setShudder] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!isActive) {
      setSettled(false);
      setShudder(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const parent = canvas.parentElement;
    const width = parent?.clientWidth || 600;
    const height = parent?.clientHeight || 500;
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    // Impact epicenter - slightly above center for cinematic punch
    const origin: Point = {
      x: width * (0.45 + Math.random() * 0.1),
      y: height * (0.35 + Math.random() * 0.1),
    };

    // Trigger physical impact shudder
    setShudder(true);
    const shudderTimer = setTimeout(() => setShudder(false), 450);

    // Generate procedural crack network
    const branches: CrackBranch[] = [];
    const rayCount = 14 + Math.floor(Math.random() * 6); // 14 to 20 primary rays

    // Generate radial rays with stochastic jagged displacement
    for (let i = 0; i < rayCount; i++) {
      const baseAngle = (i / rayCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const maxDist = Math.max(width, height) * 0.9;
      const steps = 10 + Math.floor(Math.random() * 8);
      const points: Point[] = [origin];

      let curr = { ...origin };
      for (let s = 1; s <= steps; s++) {
        const dist = (s / steps) * maxDist;
        const jitterAngle = baseAngle + (Math.random() - 0.5) * 0.35;
        const nx = origin.x + Math.cos(jitterAngle) * dist + (Math.random() - 0.5) * 16;
        const ny = origin.y + Math.sin(jitterAngle) * dist + (Math.random() - 0.5) * 16;
        points.push({ x: nx, y: ny });

        // Branch secondary micro-fissure
        if (s > 2 && Math.random() < 0.45) {
          const sideAngle = jitterAngle + (Math.random() > 0.5 ? 0.6 : -0.6) + (Math.random() - 0.5) * 0.3;
          const subDist = 25 + Math.random() * 45;
          branches.push({
            points: [
              { ...curr },
              {
                x: curr.x + Math.cos(sideAngle) * subDist * 0.5 + (Math.random() - 0.5) * 8,
                y: curr.y + Math.sin(sideAngle) * subDist * 0.5 + (Math.random() - 0.5) * 8,
              },
              {
                x: curr.x + Math.cos(sideAngle) * subDist,
                y: curr.y + Math.sin(sideAngle) * subDist,
              },
            ],
            depth: 1,
            width: 0.8,
            alpha: 0.6,
          });
        }
        curr = { x: nx, y: ny };
      }

      branches.push({
        points,
        depth: 0,
        width: 1.6 + Math.random() * 0.6,
        alpha: 0.95,
      });
    }

    // Generate concentric shockwave polygon rings
    const ringCount = 5;
    for (let r = 1; r <= ringCount; r++) {
      const radius = 22 * r * (1 + Math.random() * 0.25);
      const ringPoints: Point[] = [];
      const ringSegments = 16;
      for (let s = 0; s <= ringSegments; s++) {
        const theta = (s / ringSegments) * Math.PI * 2;
        const radJitter = radius + (Math.random() - 0.5) * 12;
        ringPoints.push({
          x: origin.x + Math.cos(theta) * radJitter,
          y: origin.y + Math.sin(theta) * radJitter,
        });
      }
      branches.push({
        points: ringPoints,
        depth: 1,
        width: 1.1,
        alpha: 0.85,
      });
    }

    // High performance animation loop (progress 0 -> 1 in 320ms)
    let startTime: number | null = null;
    const duration = 320;
    let animId: number;

    const render = (now: number) => {
      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const ease = 1 - Math.pow(1 - progress, 3);

      ctx.clearRect(0, 0, width, height);

      // Subtle frosted impact radial sheen
      const flashGrad = ctx.createRadialGradient(origin.x, origin.y, 4, origin.x, origin.y, 160);
      const flashAlpha = Math.max(0, 0.25 * (1 - progress * 0.8));
      flashGrad.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha * 2})`);
      flashGrad.addColorStop(0.3, `rgba(180, 160, 255, ${flashAlpha})`);
      flashGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = flashGrad;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 180, 0, Math.PI * 2);
      ctx.fill();

      // Render cracks: Two-pass (dark refractive shadow, followed by bright specular edge)
      branches.forEach((b) => {
        const totalPts = b.points.length;
        const drawCount = Math.max(2, Math.floor(totalPts * ease));

        // PASS 1: Dark refractive shadow (slight offset for 3D depth)
        ctx.beginPath();
        ctx.moveTo(b.points[0].x + 0.8, b.points[0].y + 1.2);
        for (let k = 1; k < drawCount; k++) {
          ctx.lineTo(b.points[k].x + 0.8, b.points[k].y + 1.2);
        }
        ctx.strokeStyle = `rgba(10, 5, 20, ${0.45 * b.alpha})`;
        ctx.lineWidth = b.width + 0.7;
        ctx.lineCap = "round";
        ctx.lineJoin = "bevel";
        ctx.stroke();

        // PASS 2: Crisp bright specular glass fracture reflection
        ctx.beginPath();
        ctx.moveTo(b.points[0].x, b.points[0].y);
        for (let k = 1; k < drawCount; k++) {
          ctx.lineTo(b.points[k].x, b.points[k].y);
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${b.alpha * 0.9})`;
        ctx.lineWidth = b.width;
        ctx.lineCap = "round";
        ctx.lineJoin = "bevel";
        ctx.stroke();

        // PASS 3: Delicate violet inner highlight along central rays
        if (b.depth === 0) {
          ctx.beginPath();
          ctx.moveTo(b.points[0].x, b.points[0].y);
          for (let k = 1; k < Math.min(drawCount, 6); k++) {
            ctx.lineTo(b.points[k].x, b.points[k].y);
          }
          ctx.strokeStyle = `rgba(215, 195, 255, ${b.alpha * 0.7})`;
          ctx.lineWidth = Math.max(0.6, b.width * 0.6);
          ctx.stroke();
        }
      });

      // Impact center crushed glass core
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.fill();

      if (progress < 1) {
        animId = requestAnimationFrame(render);
      } else {
        setSettled(true);
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      clearTimeout(shudderTimer);
    };
  }, [isActive]);

  if (!isActive) return null;

  const defaultTitle =
    reason === "BLOCKED" ? "User Blocked" : "Anonymous Chat Ended";
  const defaultSubtitle =
    reason === "BLOCKED"
      ? "You have severed this connection. This user can no longer contact you."
      : "You declined to continue this thread. Chat has been closed and archived.";

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 z-40 overflow-hidden pointer-events-auto transition-transform ${
        shudder ? "animate-impact-shudder" : ""
      }`}
      role="alert"
      aria-live="assertive"
    >
      {/* Canvas for cinematic cracks */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-md"
      />

      {/* Frosted vignette */}
      <div className="absolute inset-0 bg-bg/50 backdrop-blur-[2px] transition-opacity duration-500" />

      {/* Settled state notification banner */}
      <AnimatePresence>
        {settled && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="absolute inset-x-4 top-1/2 -translate-y-1/2 max-w-sm mx-auto p-6 rounded-2xl bg-surface-elevated/95 backdrop-blur-md hairline shadow-2xl text-center space-y-3"
          >
            <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center bg-coral/15 text-coral shadow-inner">
              {reason === "BLOCKED" ? (
                <Ban className="w-6 h-6 stroke-[2.2]" />
              ) : (
                <ShieldAlert className="w-6 h-6 stroke-[2.2]" />
              )}
            </div>

            <div>
              <h3 className="font-sora font-semibold text-base text-text">
                {title || defaultTitle}
              </h3>
              <p className="text-xs text-muted leading-relaxed mt-1.5">
                {subtitle || defaultSubtitle}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-2">
              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="px-5 py-2 rounded-full bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors shadow-sm"
                >
                  Return to Messages
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
