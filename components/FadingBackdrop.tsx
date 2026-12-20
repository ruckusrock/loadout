"use client";

import { useState, type RefObject } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import ShaderBg, { type ShaderColors } from "./ShaderBg";

// The pink gradient's twin: same shader, same grid, but carbon black with a faint pink and mint glow.
const CARBON: ShaderColors = ["#2a1020", "#0c0a0e", "#12332a"];

/**
 * The homepage background. It stays pinned to the screen while the page scrolls over it:
 * the pink shader gradient dissolves into the white grid as the hero scrolls away,
 * then the white grid darkens into the same design in carbon black as "the extras" comes up,
 * and the page ends on carbon.
 * Only one WebGL canvas is ever drawing: the pink one stops once the white grid covers it,
 * and the carbon one only starts after that.
 */
export function FadingBackdrop({ hero, extras }: { hero: RefObject<HTMLElement | null>; extras: RefObject<HTMLElement | null> }) {
  const { scrollYProgress: heroP } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const white = useTransform(heroP, [0.3, 0.95], [0, 1]);
  const { scrollYProgress: extrasP } = useScroll({ target: extras, offset: ["start end", "start start"] });
  const carbon = useTransform(extrasP, [0.1, 0.9], [0, 1]);

  const [pinkCovered, setPinkCovered] = useState(false);
  useMotionValueEvent(white, "change", (v) => setPinkCovered(v >= 0.999));
  const [carbonOn, setCarbonOn] = useState(false);
  useMotionValueEvent(carbon, "change", (v) => setCarbonOn(v > 0));

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      {!pinkCovered && (
        <>
          <ShaderBg />
          <div className="grid-bg absolute inset-0" />
          <div className="ribs absolute inset-0 opacity-60" />
        </>
      )}
      <motion.div style={{ opacity: white }} className="grid-bg-ink absolute inset-0 bg-cream" />
      <motion.div style={{ opacity: carbon }} className="absolute inset-0">
        {carbonOn && <ShaderBg colors={CARBON} fallback="carbon-bg" calm />}
        <div className="carbon-bg absolute inset-0 opacity-70" />
        <div className="grid-bg absolute inset-0" />
      </motion.div>
    </div>
  );
}
