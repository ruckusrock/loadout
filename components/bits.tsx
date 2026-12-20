"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/** Hand-drawn squiggle arrow that draws itself in. */
export function Squiggle({
  className = "",
  variant = 0,
  delay = 0.4,
  color = "#7ff5cf",
}: {
  className?: string;
  variant?: 0 | 1 | 2;
  delay?: number;
  color?: string;
}) {
  const paths = [
    // loop then arrow down-left
    { d: "M20 40 C 90 0, 160 20, 150 70 C 140 120, 60 110, 80 70 C 100 30, 170 60, 140 150", head: "M118 132 L 140 152 L 158 126" },
    // zig to the right
    { d: "M10 120 C 30 40, 60 40, 70 90 C 80 140, 120 140, 130 70 C 135 40, 160 30, 190 40", head: "M170 24 L 192 40 L 172 60" },
    // swoosh up
    { d: "M20 150 C 40 60, 120 140, 120 80 C 120 30, 60 40, 90 20 C 110 8, 150 10, 180 30", head: "M160 12 L 182 30 L 158 46" },
  ][variant];
  return (
    <svg viewBox="0 0 200 170" className={className} fill="none" aria-hidden>
      <motion.path
        d={paths.d}
        stroke={color}
        strokeWidth={14}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, delay, ease: "easeInOut" }}
      />
      <motion.path
        d={paths.head}
        stroke={color}
        strokeWidth={14}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.3, delay: delay + 1 }}
      />
    </svg>
  );
}

/** Circular text badge that slowly spins. */
export function SpinBadge({ text, onClick, className = "" }: { text: string; onClick?: () => void; className?: string }) {
  const chars = `${text} • `;
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.95 }}
      className={`relative grid h-36 w-36 place-items-center rounded-full bg-mint text-ink shadow-[0_20px_50px_-15px_rgba(34,200,150,.7)] ${className}`}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full animate-spin-slow">
        <defs>
          <path id="circle" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
        </defs>
        <text fontSize="8.6" fontWeight={800} fill="#23061a" style={{ textTransform: "uppercase" }}>
          <textPath href="#circle" textLength={236} lengthAdjust="spacing">
            {chars}
          </textPath>
        </text>
      </svg>
      <svg viewBox="0 0 60 60" className="h-12 w-12" fill="none" aria-hidden>
        <path d="M14 40 C 18 14, 30 14, 30 30 C 30 44, 44 42, 46 18" stroke="#23061a" strokeWidth={5} strokeLinecap="round" />
        <path d="M38 22 L 46 16 L 50 26" stroke="#23061a" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </motion.button>
  );
}

/** Glassy, slightly tilted card that floats. */
export function Sticker({
  children,
  rotate = -6,
  className = "",
  float = true,
  delay = 0,
}: {
  children: ReactNode;
  rotate?: number;
  className?: string;
  float?: boolean;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6, rotate: rotate * 2 }}
      animate={{ opacity: 1, scale: 1, rotate, y: float ? [0, -10, 0] : 0 }}
      transition={{
        opacity: { delay, duration: 0.4 },
        scale: { delay, type: "spring", stiffness: 180, damping: 14 },
        rotate: { delay, type: "spring", stiffness: 120, damping: 12 },
        y: { delay: delay + 0.6, duration: 5, repeat: Infinity, ease: "easeInOut" },
      }}
      whileHover={{ scale: 1.06, rotate: rotate / 2 }}
      drag
      dragSnapToOrigin
      className={`${className.includes("glass-pink") ? "" : "glass"} cursor-grab rounded-[26px] active:cursor-grabbing ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function Avatar({ emoji, size = 44, ring = "#fff" }: { emoji: string; size?: number; ring?: string }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-mint to-pink-soft"
      style={{ width: size, height: size, fontSize: size * 0.5, boxShadow: `0 0 0 3px ${ring}` }}
    >
      {emoji}
    </span>
  );
}

export function Pill({ children, active = false, onClick, className = "" }: { children: ReactNode; active?: boolean; onClick?: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold tracking-tight transition ${
        active ? "border-ink bg-ink text-cream pill-glass-active" : "border-current/30 hover:border-current pill-glass"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function LoadBar({ pct, threshold = 100, slim = false }: { pct: number; threshold?: number; slim?: boolean }) {
  const over = pct > threshold;
  const color = over ? "#e4137b" : pct > 80 ? "#ffb347" : "#22c896";
  return (
    <div className={`relative w-full overflow-hidden rounded-full bg-ink/8 ${slim ? "h-1.5" : "h-2.5"}`}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, pct / 1.5)}%` }}
        transition={{ type: "spring", stiffness: 80, damping: 18 }}
      />
      <div className="absolute inset-y-0 w-px bg-ink/30" style={{ left: `${threshold / 1.5}%` }} />
    </div>
  );
}

export function Dial({ value, label, size = 120 }: { value: number; label: string; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const color = value >= 75 ? "#22c896" : value >= 50 ? "#ffb347" : "#e4137b";
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} stroke="rgb(35 6 26 / .08)" strokeWidth="10" fill="none" />
        <motion.circle
          cx="50"
          cy="50"
          r={r}
          stroke={color}
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - value / 100) }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="text-center">
        <div className="display-soft text-3xl">{value}</div>
        <div className="text-[10px] font-semibold uppercase tracking-widest text-ink/50">{label}</div>
      </div>
    </div>
  );
}

export function SourceTag({ source }: { source?: "ai" | "offline" | "seed" }) {
  if (!source) return null;
  const map = {
    ai: ["✦ live AI", "bg-mint text-ink"],
    offline: ["offline planner", "bg-amber-100 text-amber-800"],
    seed: ["sample data", "bg-pink/10 text-pink"],
  } as const;
  const [label, cls] = map[source];
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${cls}`}>{label}</span>;
}
