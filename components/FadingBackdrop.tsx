"use client";

import { useState, type RefObject } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import ShaderBg, { type ShaderColors } from "./ShaderBg";

// Homepage pink: all pink, no mint blob, so the hero fades pink to white (or carbon) with no aquamarine anywhere.
const PINK_ONLY: ShaderColors = ["#ff3d96", "#e4137b", "#ff8cc3"];

// Dark mode hero: a deeper pink with a glossier sheen (more reflection, less brightness).
const PINK_DARK: ShaderColors = ["#d4106c", "#8f0a4e", "#ff5aa8"];

// The pink gradient's twin: same shader, same grid, but carbon black with a faint pink and mint glow.
const CARBON: ShaderColors = ["#2a1020", "#0c0a0e", "#12332a"];

/**
 * The homepage background. It stays pinned to the screen while the page scrolls over it:
 * the pink shader gradient dissolves as the hero scrolls away, into the white grid (light mode)
 * or into the same design in carbon black (dark mode), and the page stays that way to the end.
 * Only one WebGL canvas is ever drawing: the pink one stops once carbon fully covers it,
 * and the carbon one only starts after that.
 */
export function FadingBackdrop({ hero, dark }: { hero: RefObject<HTMLElement | null>; dark: boolean }) {
  const { scrollYProgress: heroP } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const cover = useTransform(heroP, [0.3, 0.95], [0, 1]);

  const [covered, setCovered] = useState(false);
  useMotionValueEvent(cover, "change", (v) => setCovered(v >= 0.999));

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      {!covered && (
        <>
          {dark ? (
            <ShaderBg colors={PINK_DARK} fallback="pink-bg-dark" reflection={0.55} brightness={1.05} />
          ) : (
            <ShaderBg colors={PINK_ONLY} fallback="pink-bg" />
          )}
          <div className="grid-bg absolute inset-0" />
          <div className="ribs absolute inset-0 opacity-60" />
        </>
      )}
      {dark ? (
        <motion.div style={{ opacity: cover }} className="absolute inset-0">
          {covered && <ShaderBg colors={CARBON} fallback="carbon-bg" calm />}
          <div className="carbon-bg absolute inset-0 opacity-70" />
          <div className="grid-bg absolute inset-0" />
        </motion.div>
      ) : (
        <motion.div style={{ opacity: cover }} className="grid-bg-ink absolute inset-0 bg-cream" />
      )}
    </div>
  );
}
