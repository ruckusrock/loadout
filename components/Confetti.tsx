"use client";

import { motion } from "motion/react";

// Burst of confetti. Bump `burst` (a counter) to fire again; 0 shows nothing.
const COLORS = ["#e4137b", "#7ff5cf", "#ff6fb1", "#22c896", "#fefdfe", "#ffd166"];

// deterministic pseudo-random so renders stay pure
const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

export function Confetti({ burst, count = 70 }: { burst: number; count?: number }) {
  if (!burst) return null;
  return (
    <div key={burst} className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: number) => rand(burst % 1000 + i * 7 + k);
        const size = 6 + r(1) * 8;
        return (
          <motion.span
            key={i}
            className="absolute top-[30%] left-1/2 block"
            style={{ width: size, height: size * (r(2) > 0.5 ? 0.45 : 1), background: COLORS[i % COLORS.length], borderRadius: r(3) > 0.6 ? 99 : 2 }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
            animate={{ x: (r(4) - 0.5) * 1100, y: [0, -180 - r(5) * 220, 700 + r(6) * 300], rotate: (r(7) - 0.5) * 900, opacity: [1, 1, 0], scale: 1 }}
            transition={{ duration: 1.9 + r(8) * 1.1, ease: "easeOut" }}
          />
        );
      })}
    </div>
  );
}
