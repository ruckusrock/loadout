"use client";

import { useCallback, useEffect, useState } from "react";
import { useModalKeys } from "./Dialog";
import { HelpCircle, X } from "lucide-react";

const steps = [
  ["1", "Look at the team", "The “overload radar” on the main page shows how full everyone is. A red bar means someone has more work than time. The team tab lists skills and free hours."],
  ["2", "Add a project", "Press “new project” and write a few lines about what you need built. The AI splits it into tasks."],
  ["3", "Check who it picked", "Each task shows who it picked and why (skill and free time). Not happy? Swap the person in one tap."],
  ["4", "Approve", "Press approve on each pick. Teammates then see their tasks in the member portal."],
  ["5", "Watch and nudge", "“Needs you” shows who is stuck or late. “AI standup” writes a friendly message for each person."],
  ["6", "Combine the work", "When people hand in work, the AI checks it, then builds one report with clashes and gaps."],
];

/** A help button that is always in the header, so nobody is left guessing what to do next. */
export function HelpGuide() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useModalKeys(open, close);
  // the phone menu opens the guide too
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("loadout:help", show);
    return () => window.removeEventListener("loadout:help", show);
  }, []);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="hidden items-center gap-1 rounded-full sm:flex border border-cream/60 px-3 py-1 text-[12px] font-bold transition hover:bg-cream hover:text-pink"
      >
        <HelpCircle size={14} aria-hidden /> <span>How do I use this?</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center overscroll-contain bg-ink/60 p-4" role="dialog" aria-modal="true" aria-label="How to use Loadout" onClick={() => setOpen(false)}>
          <div ref={ref} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-cream p-6 text-ink shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="display text-3xl">Quick guide</div>
                <p className="mt-1 text-sm text-ink/70">About a minute. Works the same for a school team or an office team.</p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close guide" className="rounded-full bg-ink/5 p-2 hover:bg-ink/10"><X size={16} aria-hidden /></button>
            </div>
            <video
              controls
              playsInline
              preload="metadata"
              src="/guide/loadout-guide.mp4#t=0.1"
              className="mt-4 aspect-video w-full rounded-2xl bg-ink"
            />
            <p className="mt-2 text-xs text-ink/60">The full 2-minute video guide. Or read the short version below.</p>
            <ol className="mt-4 space-y-3">
              {steps.map(([n, t, d]) => (
                <li key={n} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-pink text-sm font-black text-cream">{n}</span>
                  <span><b>{t}.</b> <span className="text-ink/80">{d}</span></span>
                </li>
              ))}
            </ol>
            <p className="mt-4 rounded-2xl bg-mint/40 p-3 text-sm font-semibold">Your team is saved in your own browser on this device. Log in or sign up on the home page so teammates can find you by your @username.</p>
            <button onClick={() => setOpen(false)} className="mt-4 w-full rounded-full bg-pink py-3 font-black text-cream">Got it</button>
          </div>
        </div>
      )}
    </>
  );
}
