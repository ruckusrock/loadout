"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";

const steps = [
  ["01", "tell it who you are", "student team or firm. firms fill a full profile and the app tunes itself: phases, skills, words, rules."],
  ["02", "find your people", "search anyone's @username, skill or role and send a join request. they accept from their own employee portal."],
  ["03", "drop the project", "one brief. the AI splits it into tasks with skills, hours, order and a clear 'done means…' list."],
  ["04", "approve the picks", "every pick shows why: skill match, free hours, load after. swap anyone in one tap."],
  ["05", "everyone just does their bit", "employees log in and see their tasks. before they submit, the AI checks it against 'done means…'."],
  ["06", "it all comes together", "the AI stitches every submission into one preview, spots clashes and gaps, and scores readiness."],
];

function Card({ n, t, d, i }: { n: string; t: string; d: string; i: number }) {
  return (
    <div className="card w-[78vw] max-w-[420px] shrink-0 p-7 sm:w-80 lg:w-[400px] lg:p-9" style={{ rotate: `${i % 2 ? 1.2 : -1.2}deg` }}>
      <div className="display text-6xl text-pink lg:text-7xl">{n}</div>
      <div className="mt-6 text-xl font-black leading-tight lg:text-2xl">{t}</div>
      <p className="mt-2 text-[15px] text-ink/70 lg:text-lg">{d}</p>
    </div>
  );
}

/** "How it works": the page scrolls down, the six steps slide sideways, so no card is ever cut off. */
export function HowItWorks({ dark = false }: { dark?: boolean }) {
  const reduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);

  useLayoutEffect(() => {
    const measure = () => {
      if (!track.current) return;
      setDistance(Math.max(0, track.current.scrollWidth - window.innerWidth + 48));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (track.current) ro.observe(track.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.3 });
  const x = useTransform(smooth, [0.05, 0.95], [0, -distance]);
  const bar = useTransform(smooth, [0.05, 0.95], ["0%", "100%"]);

  const heading = (
    <div className="mx-auto w-full max-w-6xl px-5 sm:px-8 xl:max-w-7xl">
      <h2 className={`display text-[clamp(44px,8.5vw,120px)] ${dark ? "text-cream" : ""}`}>
        how it <span className="text-pink">works</span>
      </h2>
      <p className={`mt-2 text-sm font-bold lg:text-lg ${dark ? "text-cream/70" : "text-ink/60"}`}>six steps, from “who are you?” to one finished project.</p>
    </div>
  );

  // People who turn off motion get a plain grid with every card visible.
  if (reduce)
    return (
      <section id="how" className="relative py-40">
        {heading}
        <div className="mx-auto mt-10 grid max-w-6xl gap-5 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
          {steps.map(([n, t, d], i) => <Card key={n} n={n} t={t} d={d} i={i} />)}
        </div>
      </section>
    );

  return (
    <section id="how" ref={section} className="relative" style={{ height: `calc(100svh + ${Math.round(distance * 1.6)}px)` }}>
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden">
        {heading}
        <motion.div ref={track} style={{ x }} className="mt-10 flex w-max gap-6 pr-12 pl-5 sm:pl-[max(2rem,calc((100vw-72rem)/2+2rem))]">
          {steps.map(([n, t, d], i) => <Card key={n} n={n} t={t} d={d} i={i} />)}
        </motion.div>
        <div className="mx-auto mt-10 flex w-full max-w-6xl items-center gap-3 px-5 sm:px-8">
          <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${dark ? "bg-white/15" : "bg-ink/10"}`}>
            <motion.div className="h-full rounded-full bg-gradient-to-r from-pink to-mint-deep" style={{ width: bar }} />
          </div>
          <span className={`text-xs font-bold ${dark ? "text-cream/60" : "text-ink/50"}`}>keep scrolling ↓</span>
        </div>
      </div>
    </section>
  );
}
