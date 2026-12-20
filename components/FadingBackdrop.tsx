"use client";

import { useState, type RefObject } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import ShaderBg, { type ShaderColors } from "./ShaderBg";

// The pink gradient's twin: same shader, same grid, but carbon black with a faint pink and mint glow.
const CARBON: ShaderColors = ["#2a1020", "#0c0a0e", "#12332a"];

/**
 * The homepage background. It stays pinned to the screen while the page scrolls over it:
 * the pink shader gradient dissolves straight into the same design in carbon black as the hero scrolls away,
 * and the page stays carbon to the end.
 * Only one WebGL canvas is ever drawing: the pink one stops once carbon fully covers it,
 * and the carbon one only starts after that.
 */
export function FadingBackdrop({ hero }: { hero: RefObject<HTMLElement | null> }) {
  const { scrollYProgress: heroP } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const carbon = useTransform(heroP, [0.3, 0.95], [0, 1]);

  const [covered, setCovered] = useState(false);
  useMotionValueEvent(carbon, "change", (v) => setCovered(v >= 0.999));

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      {!covered && (
        <>
          <ShaderBg />
          <div className="grid-bg absolute inset-0" />
          <div className="ribs absolute inset-0 opacity-60" />
        </>
      )}
      <motion.div style={{ opacity: carbon }} className="absolute inset-0">
        {covered && <ShaderBg colors={CARBON} fallback="carbon-bg" calm />}
        <div className="carbon-bg absolute inset-0 opacity-70" />
        <div className="grid-bg absolute inset-0" />
      </motion.div>
    </div>
  );
}
