"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";
import { useTheme } from "@/lib/theme";

// pages whose header already has the switch: the homepage (top right, and in the top bar on phones),
// the team portal and the member portal (top right on desktop, inside the phone menu on phones)
const HAS_OWN = ["/", "/admin", "/member"];

/** Top-right light/dark switch for the other pages (evidence, onboarding). */
export function GlobalThemeToggle() {
  const path = usePathname();
  const { dark, toggle } = useTheme();
  if (HAS_OWN.includes(path)) return null;
  return (
    <div className="fixed top-4 right-4 z-[60] rounded-full bg-pink p-1 shadow-xl ring-2 ring-white/60 print:hidden">
      <ThemeToggle dark={dark} onToggle={toggle} />
    </div>
  );
}
