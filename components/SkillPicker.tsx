"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import type { Skill } from "@/lib/types";

export const SKILLS = [
  "React",
  "Node",
  "Python",
  "Figma",
  "UI/UX",
  "Database",
  "Testing",
  "Docs",
  "Research",
  "Presentation",
  "DevOps",
  "Marketing",
  "Copywriting",
  "Planning",
];

const LEVEL_WORDS = ["", "just starting", "getting there", "comfortable", "strong", "expert"];

/** Read-only star rating, e.g. on a member card. */
export function Stars({ level, size = 11, className = "" }: { level: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-px align-[-1px] ${className}`} role="img" aria-label={`${level} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((l) => (
        <Star key={l} size={size} aria-hidden className={l <= level ? "fill-pink text-pink" : "fill-transparent text-ink/20"} />
      ))}
    </span>
  );
}

/** Tap-to-rate stars for one skill. */
export function StarInput({ name, level, onChange, light }: { name: string; level: number; onChange: (l: number) => void; light?: boolean }) {
  const [hover, setHover] = useState(0);
  const shown = hover || level;
  return (
    <span className="inline-flex items-center gap-0.5" role="radiogroup" aria-label={`${name} level`} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={level === l}
          aria-label={`${l} star${l > 1 ? "s" : ""}, ${LEVEL_WORDS[l]}`}
          title={LEVEL_WORDS[l]}
          onMouseEnter={() => setHover(l)}
          onClick={() => onChange(l)}
          className="grid h-7 w-7 place-items-center rounded-full transition hover:scale-110 focus-visible:ring-2 focus-visible:ring-pink/50 focus-visible:outline-none"
        >
          <Star
            size={18}
            aria-hidden
            className={l <= shown ? "fill-pink text-pink" : light ? "fill-transparent text-cream/60" : "fill-transparent text-ink/25"}
          />
        </button>
      ))}
    </span>
  );
}

/**
 * Pick skills from chips (or type your own), then rate each one with 1–5 stars.
 * `light` is for dark backgrounds (onboarding).
 */
export function SkillPicker({ value, onChange, light, max = 8 }: { value: Skill[]; onChange: (s: Skill[]) => void; light?: boolean; max?: number }) {
  const [custom, setCustom] = useState("");
  const toggle = (name: string) =>
    onChange(
      value.some((x) => x.name.toLowerCase() === name.toLowerCase())
        ? value.filter((x) => x.name.toLowerCase() !== name.toLowerCase())
        : value.length >= max
          ? value
          : [...value, { name, level: 3 }],
    );
  const options = [...SKILLS, ...value.map((s) => s.name).filter((n) => !SKILLS.includes(n))];
  const addCustom = () => {
    if (!custom.trim()) return;
    if (!value.some((x) => x.name.toLowerCase() === custom.trim().toLowerCase())) toggle(custom.trim().slice(0, 24));
    setCustom("");
  };
  return (
    <div>
      <div className={`text-xs font-bold ${light ? "text-cream/85" : "text-ink/50"}`}>
        skills: tap to pick, then tap the stars to rate yourself (up to {max})
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((s) => {
          const on = value.some((x) => x.name === s);
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(s)}
              className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${on ? "bg-pink text-cream" : light ? "bg-cream/90 text-ink" : "bg-ink/6"}`}
            >
              {s}
            </button>
          );
        })}
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
          onBlur={addCustom}
          aria-label="Add another skill"
          placeholder="+ other, press enter"
          className={`w-36 rounded-full border px-2.5 py-1 text-xs ${light ? "border-cream/40 bg-cream text-ink" : "border-ink/10"}`}
        />
      </div>
      {value.length > 0 && (
        <div className={`mt-3 space-y-1 rounded-2xl p-2 ${light ? "bg-cream text-ink" : "bg-ink/3"}`}>
          {value.map((s) => (
            <div key={s.name} className="flex items-center gap-2 text-sm">
              <span className="w-28 truncate font-bold">{s.name}</span>
              <StarInput name={s.name} level={s.level} onChange={(l) => onChange(value.map((x) => (x.name === s.name ? { ...x, level: l } : x)))} />
              <span className="hidden text-[11px] text-ink/50 sm:inline">{LEVEL_WORDS[s.level]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
