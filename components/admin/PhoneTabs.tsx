"use client";

import { useEffect, useRef, useState } from "react";
import { motion, MotionConfig, useMotionValueEvent, useScroll } from "motion/react";
import type { LucideIcon } from "lucide-react";

export type PhoneTab<T extends string> = { id: T; label: string; ariaLabel: string; icon: LucideIcon; badge?: number };

/**
 * Phone-only tab bar in an Apple-style "liquid glass" look:
 * - frosted, see-through glass with a bright rim; on Chrome/Android the glass also bends what's behind it (SVG refraction)
 * - the selected tab is a glossy pink drop that slides and wobbles to the tab you tap
 * - scrolling down shrinks the bar to icons only, scrolling up brings the labels back
 */
export function PhoneTabs<T extends string>({ tabs, active, pick }: { tabs: PhoneTab<T>[]; active: T; pick: (t: T) => void }) {
  const [compact, setCompact] = useState(false);
  const [refract, setRefract] = useState(false);
  const last = useRef(0);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (y) => {
    const dy = y - last.current;
    if (Math.abs(dy) < 6) return; // ignore tiny jitters
    setCompact(dy > 0 && y > 160);
    last.current = y;
  });

  // Refraction uses an SVG filter inside backdrop-filter, which only Chromium draws.
  // Safari would drop the whole blur if it saw it, so we only switch it on where it works.
  useEffect(() => {
    const ua = navigator.userAgent;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRefract(/Chrome\//.test(ua) && !/iPhone|iPad|iPod/.test(ua));
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="liquid-refract" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="2" seed="7" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="2" result="soft" />
          <feDisplacementMap in="SourceGraphic" in2="soft" scale="38" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <nav aria-label="Portal sections" className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-3 sm:hidden">
        <motion.div
          layout
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className={`glass pointer-events-auto grid grid-cols-6 gap-0.5 p-1.5 ${refract ? "glass-refract" : ""} ${compact ? "w-[78%] max-w-sm" : "w-full max-w-md"}`}
          style={{ borderRadius: 30 }}
        >
          {tabs.map((t) => {
            const on = t.id === active;
            const Icon = t.icon;
            return (
              <motion.button
                key={t.id}
                layout
                onClick={() => pick(t.id)}
                whileTap={{ scale: 0.86 }}
                aria-current={on ? "page" : undefined}
                aria-label={t.ariaLabel}
                className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-black transition-colors ${compact ? "py-2.5" : "py-2"} ${on ? "text-cream" : "text-ink/70"}`}
              >
                {on && (
                  <motion.span
                    layoutId="glass-drop"
                    className="glass-active absolute inset-0"
                    style={{ borderRadius: 24 }}
                    transition={{ type: "spring", stiffness: 380, damping: 22, mass: 0.9 }}
                  />
                )}
                <Icon size={compact ? 20 : 19} strokeWidth={2.4} className="relative" />
                <motion.span
                  initial={false}
                  animate={{ height: compact ? 0 : "auto", opacity: compact ? 0 : 1 }}
                  transition={{ duration: 0.2 }}
                  className="relative w-full overflow-hidden truncate text-center leading-none"
                >
                  {t.label}
                </motion.span>
                {!!t.badge && (
                  <span className="absolute top-0.5 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-pink px-1 text-[9px] text-cream ring-2 ring-white/80">{t.badge}</span>
                )}
              </motion.button>
            );
          })}
        </motion.div>
      </nav>
    </MotionConfig>
  );
}
