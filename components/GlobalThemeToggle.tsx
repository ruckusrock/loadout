"use client";

import { ThemeToggle } from "./ThemeToggle";
import { useTheme } from "@/lib/theme";

/** The light/dark switch, shown on every page (the homepage also has one in its menu bar). */
export function GlobalThemeToggle() {
  const { dark, toggle } = useTheme();
  return (
    <div className="fixed bottom-4 left-4 z-[60] rounded-full bg-pink p-1 shadow-xl ring-2 ring-white/60 print:hidden">
      <ThemeToggle dark={dark} onToggle={toggle} />
    </div>
  );
}
