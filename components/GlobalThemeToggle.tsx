"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";
import { useTheme } from "@/lib/theme";

/** The light/dark switch on every page except the homepage (which has it in its menu bar). */
export function GlobalThemeToggle() {
  const path = usePathname();
  const { dark, toggle } = useTheme();
  if (path === "/") return null;
  return (
    <div className="fixed bottom-4 left-4 z-[60] rounded-full bg-pink p-1 shadow-xl ring-2 ring-white/60 print:hidden">
      <ThemeToggle dark={dark} onToggle={toggle} />
    </div>
  );
}
