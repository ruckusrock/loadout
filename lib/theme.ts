"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

// One light/dark choice for the whole site, remembered between visits.
// The <html> element gets the class "dark" (set before the first paint by a tiny script in app/layout.tsx).
export const THEME_KEY = "loadout-home-theme";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
const read = () => {
  try {
    return localStorage.getItem(THEME_KEY) === "dark";
  } catch {
    return false;
  }
};

// Where the last tap or click landed, so the new theme can grow out of the switch that was pressed.
let lastPoint: { x: number; y: number; at: number } | null = null;
if (typeof window !== "undefined")
  window.addEventListener("pointerdown", (e) => (lastPoint = { x: e.clientX, y: e.clientY, at: Date.now() }), { capture: true, passive: true });

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };

/** Where the circle starts: the switch that was just clicked, the focused switch (keyboard), or the top-right corner. */
function origin() {
  if (lastPoint && Date.now() - lastPoint.at < 1500) return lastPoint;
  const r = document.activeElement?.getBoundingClientRect();
  if (r && r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  return { x: window.innerWidth - 40, y: 40 };
}

export function useTheme() {
  const dark = useSyncExternalStore(subscribe, read, () => false);
  const toggle = () => {
    const next = !dark;
    const apply = () => {
      try {
        localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      } catch {}
      document.documentElement.classList.toggle("dark", next);
      listeners.forEach((l) => l());
    };
    const doc = document as ViewTransitionDoc;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!doc.startViewTransition || still) return apply();
    // The new look spreads out from the switch as a circle, instead of the whole page snapping at once.
    const { x, y } = origin();
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const t = doc.startViewTransition(() => flushSync(apply));
    t.ready
      .then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 700, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
        ),
      )
      .catch(() => {});
  };
  return { dark, toggle };
}
