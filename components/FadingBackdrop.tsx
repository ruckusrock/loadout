"use client";

import { useEffect, useState, type RefObject } from "react";
import { motion, useMotionTemplate, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import ShaderBg, { type ShaderColors } from "./ShaderBg";
import { EdgeDecor } from "./EdgeDecor";

// Homepage pink: all pink, no mint blob, so the hero fades pink to white (or carbon) with no aquamarine anywhere.
const PINK_ONLY: ShaderColors = ["#ff3d96", "#e4137b", "#ff8cc3"];

// Dark mode hero: a deeper pink with a glossier sheen (more reflection, less brightness).
const PINK_DARK: ShaderColors = ["#d4106c", "#8f0a4e", "#ff5aa8"];

// The pink gradient's twin: same shader, same grid, but carbon black with a faint pink and mint glow.
const CARBON: ShaderColors = ["#2a1020", "#0c0a0e", "#12332a"];

// Light mode's twin of carbon: pearl. Pale blush, cream and mint, so the pink hero melts into it with no hard edge.
const PEARL: ShaderColors = ["#ffc4df", "#fff3f8", "#b9f6e1"];

/**
 * A soft pool of colour that follows the mouse: darker in dark mode, lighter in light mode.
 * Only mouse users get it (not touch screens, not people who asked for less motion).
 */
function CursorTint({ dark }: { dark: boolean }) {
  const still = useReducedMotion();
  const [on, setOn] = useState(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 90, damping: 22, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 90, damping: 22, mass: 0.6 });
  const visible = useSpring(0, { stiffness: 60, damping: 20 });

  useEffect(() => {
    if (still) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [still]);

  useEffect(() => {
    if (!on) return;
    x.set(window.innerWidth / 2);
    y.set(window.innerHeight / 2);
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      x.set(e.clientX);
      y.set(e.clientY);
      visible.set(1);
    };
    const leave = () => visible.set(0);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [on, x, y, visible]);

  // Both modes use a 300 px pool.
  const radius = 300;
  // Dark mode: a light bubble, dimmer than the light mode one, so it reads as a soft sheen on carbon.
  // Light mode: a soft black bubble, slightly dark on the cream page.
  // Dark mode: a dimmer white bubble.
  const rgb = dark ? "255 255 255" : "127 255 212";
  const bg = useMotionTemplate`radial-gradient(${radius}px circle at ${sx}px ${sy}px, rgb(${rgb} / ${dark ? 0.32 : 0.48}) 0%, rgb(${rgb} / ${dark ? 0.15 : 0.24}) 40%, transparent 72%)`;
  if (!on) return null;
  return <motion.div className="absolute inset-0" style={{ background: bg, opacity: visible }} />;
}

/**
 * The homepage background. It stays pinned to the screen while the page scrolls over it:
 * the pink shader gradient dissolves as the hero scrolls away, into soft pearl glows (light mode)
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
        <motion.div style={{ opacity: cover }} className="absolute inset-0 bg-cream">
          {covered && <ShaderBg colors={PEARL} fallback="pearl-bg" calm brightness={1.12} reflection={0.25} />}
          <div className="pearl-bg absolute inset-0 opacity-55" />
          <div className="grid-bg-ink absolute inset-0" />
        </motion.div>
      )}
      <EdgeDecor dark={dark} />
      <CursorTint dark={dark} />
    </div>
  );
}
