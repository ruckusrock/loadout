"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

type Stage = "idle" | "armed" | "holding" | "popped";

/**
 * Two-step danger button.
 * 1. A normal button ("Delete team").
 * 2. Click it and it morphs into a liquid-glass "Hold to delete" pill. Press and hold:
 *    pink liquid fills it from left to right with a wobbling wave front. Let go early and it drains.
 * 3. Once full it pops (a quick swell, then it bursts into droplets) and onConfirm runs.
 * Leaving it armed for a few seconds, pressing Escape or tabbing away turns it back into the plain button.
 * Works with mouse, touch and keyboard (hold Space or Enter).
 */
export function HoldToConfirm({
  onConfirm,
  children,
  holdLabel = "Hold to delete",
  holdingLabel = "keep holding…",
  ms = 1200,
  disabled,
  className = "",
}: {
  onConfirm: () => void;
  children: ReactNode;
  holdLabel?: string;
  holdingLabel?: string;
  ms?: number;
  disabled?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const lid = `hold-confirm-${useId()}`;
  const [stage, setStage] = useState<Stage>("idle");
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const btn = useRef<HTMLButtonElement>(null);

  const clear = (t: typeof hold) => {
    if (t.current) clearTimeout(t.current);
    t.current = null;
  };
  // armed but untouched: quietly go back to the plain button
  const armTimeout = () => {
    clear(idle);
    idle.current = setTimeout(() => setStage((s) => (s === "armed" ? "idle" : s)), 4000);
  };
  useEffect(
    () => () => {
      clear(hold);
      clear(idle);
    },
    [],
  );

  function arm() {
    if (disabled) return;
    setStage("armed");
    armTimeout();
    // keep keyboard focus on the morphed button
    requestAnimationFrame(() => btn.current?.focus());
  }
  function start() {
    if (disabled || stage !== "armed" || hold.current) return;
    clear(idle);
    setStage("holding");
    hold.current = setTimeout(() => {
      hold.current = null;
      setStage("popped");
      setTimeout(() => {
        onConfirm();
        // back to the plain button, in case the page stays (say, the delete failed)
        setTimeout(() => setStage("idle"), 300);
      }, reduce ? 0 : 420);
    }, ms);
  }
  function stop() {
    if (!hold.current) return;
    clear(hold);
    setStage("armed");
    armTimeout();
  }
  function reset() {
    clear(hold);
    clear(idle);
    setStage((s) => (s === "popped" ? s : "idle"));
  }

  const spring = { type: "spring", stiffness: 520, damping: 32 } as const;

  if (stage === "idle")
    return (
      <motion.button
        layoutId={reduce ? undefined : lid}
        transition={spring}
        type="button"
        disabled={disabled}
        onClick={arm}
        className={`rounded-full border-2 border-pink px-5 py-2.5 text-sm font-black text-pink transition-colors hover:bg-pink hover:text-white disabled:opacity-50 ${className}`}
      >
        {children}
      </motion.button>
    );

  const filling = stage === "holding" || stage === "popped";
  return (
    <span className={`relative inline-block ${className}`}>
      <motion.button
        ref={btn}
        layoutId={reduce ? undefined : lid}
        transition={spring}
        type="button"
        disabled={disabled}
        aria-label={`${holdLabel}: press and hold to confirm`}
        onPointerDown={start}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if (e.key === "Escape") return reset();
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => (e.key === " " || e.key === "Enter") && stop()}
        onBlur={reset}
        onContextMenu={(e) => e.preventDefault()}
        animate={stage === "popped" && !reduce ? { scale: [1, 1.14, 0.2], opacity: [1, 1, 0] } : { scale: 1, opacity: 1 }}
        className="liquid-hold relative min-w-44 select-none touch-none overflow-hidden rounded-full px-6 py-2.5 text-sm font-black text-pink disabled:opacity-50"
      >
        {/* the liquid: a pink body plus a wave front that wobbles as it rises across the pill */}
        <span
          aria-hidden
          className="absolute inset-y-0 left-0"
          style={{
            width: filling ? "100%" : "0%",
            transition: filling ? `width ${ms}ms cubic-bezier(.45,.05,.55,.95)` : "width 450ms cubic-bezier(.2,.8,.2,1)",
          }}
        >
          <span className="absolute inset-0 bg-gradient-to-b from-[#ff5fae] to-pink" />
          <svg
            className="liquid-wave absolute top-[-50%] right-[-11px] h-[200%] w-3"
            style={{ opacity: filling ? 1 : 0, transition: "opacity 200ms" }}
            viewBox="0 0 12 80"
            preserveAspectRatio="none"
            aria-hidden
          >
            <path d="M0 0 C 12 10, 12 10, 6 20 S 0 30, 6 40 S 12 50, 6 60 S 0 70, 6 80 L 0 80 Z" fill="var(--color-pink)" />
          </svg>
          {/* little bubbles rising inside the liquid */}
          {filling && !reduce && (
            <>
              <span className="liquid-bubble left-[20%]" style={{ animationDelay: "0ms" }} />
              <span className="liquid-bubble left-[55%]" style={{ animationDelay: "260ms" }} />
              <span className="liquid-bubble left-[80%]" style={{ animationDelay: "520ms" }} />
            </>
          )}
        </span>
        {/* glossy glass highlight on top */}
        <span aria-hidden className="pointer-events-none absolute inset-x-2 top-0.5 h-1/2 rounded-full bg-gradient-to-b from-white/70 to-white/0" />
        <span className="relative">{stage === "holding" ? holdingLabel : holdLabel}</span>
        {/* the same words in white, revealed exactly as far as the liquid has reached */}
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-center text-white"
          style={{
            clipPath: filling ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)",
            transition: filling ? `clip-path ${ms}ms cubic-bezier(.45,.05,.55,.95)` : "clip-path 450ms cubic-bezier(.2,.8,.2,1)",
          }}
        >
          {stage === "holding" ? holdingLabel : holdLabel}
        </span>
      </motion.button>
      {/* the pop: droplets burst out from the middle */}
      <AnimatePresence>
        {stage === "popped" && !reduce && (
          <span aria-hidden className="pointer-events-none absolute inset-0">
            {Array.from({ length: 10 }, (_, i) => {
              const a = (i / 10) * Math.PI * 2;
              const r = 46 + (i % 3) * 12;
              return (
                <motion.span
                  key={i}
                  className="absolute top-1/2 left-1/2 rounded-full bg-pink"
                  style={{ width: 6 + (i % 3) * 3, height: 6 + (i % 3) * 3, marginLeft: -4, marginTop: -4 }}
                  initial={{ x: 0, y: 0, scale: 0.6, opacity: 1 }}
                  animate={{ x: Math.cos(a) * r * 1.6, y: Math.sin(a) * r * 0.7, scale: 0, opacity: 0 }}
                  transition={{ duration: 0.55, ease: [0.2, 0.8, 0.3, 1] }}
                />
              );
            })}
          </span>
        )}
      </AnimatePresence>
      <span className="sr-only" aria-live="polite">
        {stage === "armed" ? "Press and hold to confirm. Press Escape to cancel." : ""}
      </span>
    </span>
  );
}
