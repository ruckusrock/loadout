"use client";

import { motion, useReducedMotion } from "motion/react";
import { Moon, Sun } from "lucide-react";

/**
 * Light/dark switch: a glassy pill with a glossy bead that slides across.
 * The bead squashes flat when pressed and stretches while it slides, then springs back, like a drop of liquid.
 * People who turn off motion get a plain slide with no squash.
 */
export function ThemeToggle({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
  const still = useReducedMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={onToggle}
      className="relative h-9 w-[68px] shrink-0 rounded-full border border-white/55 bg-white/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.6),inset_0_-6px_12px_rgb(0_0_0/0.12),0_8px_20px_-8px_rgb(60_0_30/0.55)] backdrop-blur-md transition-colors"
    >
      <Sun size={14} aria-hidden className={`absolute top-1/2 left-2.5 -translate-y-1/2 transition-opacity ${dark ? "opacity-70" : "opacity-0"}`} />
      <Moon size={14} aria-hidden className={`absolute top-1/2 right-2.5 -translate-y-1/2 transition-opacity ${dark ? "opacity-0" : "opacity-70"}`} />
      <motion.span
        aria-hidden
        initial={false}
        animate={{ x: dark ? 32 : 0, ...(still ? {} : { scaleX: [1, 1.5, 1], scaleY: [1, 0.78, 1] }) }}
        whileTap={still ? undefined : { scaleX: 1.3, scaleY: 0.8 }}
        transition={{
          x: { type: "spring", stiffness: 260, damping: 18, mass: 0.8 },
          scaleX: { duration: 0.55, times: [0, 0.35, 1], ease: "easeOut" },
          scaleY: { duration: 0.55, times: [0, 0.35, 1], ease: "easeOut" },
        }}
        className="absolute top-[3px] left-[3px] h-[28px] w-[28px] rounded-full bg-gradient-to-b from-white to-white/70 shadow-[inset_0_2px_3px_rgb(255_255_255),inset_0_-3px_6px_rgb(228_19_123/0.25),0_3px_8px_rgb(60_0_30/0.4)]"
      >
        <span className="absolute top-[3px] left-[5px] h-[7px] w-[12px] rounded-full bg-white/90 blur-[1px]" />
      </motion.span>
    </button>
  );
}
