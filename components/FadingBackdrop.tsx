"use client";

import { useState, type RefObject } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import ShaderBg from "./ShaderBg";

export const AQUA = "#7fffd4";

/**
 * The homepage background. It stays pinned to the screen while the page scrolls over it:
 * the pink shader gradient dissolves into the white grid as the hero scrolls away,
 * then the white grid turns aquamarine as "the extras" comes up, and the page ends on that colour.
 */
export function FadingBackdrop({ hero, extras }: { hero: RefObject<HTMLElement | null>; extras: RefObject<HTMLElement | null> }) {
  const { scrollYProgress: heroP } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const white = useTransform(heroP, [0.3, 0.95], [0, 1]);
  const { scrollYProgress: extrasP } = useScroll({ target: extras, offset: ["start end", "start start"] });
  const aqua = useTransform(extrasP, [0.1, 0.9], [0, 1]);

  // Once the grid fully covers it, stop drawing the WebGL gradient to save battery.
  const [covered, setCovered] = useState(false);
  useMotionValueEvent(white, "change", (v) => setCovered(v >= 0.999));

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      {!covered && (
        <>
          <ShaderBg />
          <div className="grid-bg absolute inset-0" />
          <div className="ribs absolute inset-0 opacity-60" />
        </>
      )}
      <motion.div style={{ opacity: white }} className="grid-bg-ink absolute inset-0 bg-cream" />
      <motion.div style={{ opacity: aqua, backgroundColor: AQUA }} className="grid-bg-ink absolute inset-0" />
    </div>
  );
}
