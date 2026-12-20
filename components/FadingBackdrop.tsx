"use client";

import { useState, type RefObject } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import ShaderBg from "./ShaderBg";

/**
 * The homepage background. It stays pinned to the screen while the page scrolls over it,
 * and the pink shader gradient slowly dissolves into the white grid as the hero scrolls away.
 */
export function FadingBackdrop({ hero }: { hero: RefObject<HTMLElement | null> }) {
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const white = useTransform(scrollYProgress, [0.25, 0.85], [0, 1]);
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
    </div>
  );
}
