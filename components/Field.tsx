import type { ReactNode } from "react";

/** A visible label above a form control, so the hint never disappears while typing. */
export function Field({ label, children, light = false, className = "" }: { label: string; children: ReactNode; light?: boolean; className?: string }) {
  return (
    <label className={`block text-left ${className}`}>
      <span className={`mb-1 ml-1 block text-[12px] font-bold ${light ? "text-cream/90" : "text-ink/60"}`}>{label}</span>
      {children}
    </label>
  );
}
