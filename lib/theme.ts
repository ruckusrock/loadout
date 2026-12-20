"use client";

import { useSyncExternalStore } from "react";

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

export function useTheme() {
  const dark = useSyncExternalStore(subscribe, read, () => false);
  const toggle = () => {
    const next = !dark;
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {}
    document.documentElement.classList.toggle("dark", next);
    listeners.forEach((l) => l());
  };
  return { dark, toggle };
}
