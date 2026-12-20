"use client";

import { ChevronRight, Gauge } from "lucide-react";
import { Avatar, LoadBar } from "@/components/bits";
import { loadPercent } from "@/lib/engine";
import type { Workspace } from "@/lib/types";

/** PC only: everyone's live workload, docked to the side so it stays in view while the lead scrolls and assigns. */
export function WorkloadSidebar({ ws, open, setOpen }: { ws: Workspace; open: boolean; setOpen: (v: boolean) => void }) {
  const limit = ws.config.overloadThreshold || 100;
  const people = ws.members
    .filter((m) => m.hoursPerWeek > 0)
    .map((m) => ({ m, pct: loadPercent(ws, m.id) }))
    .sort((a, b) => b.pct - a.pct);
  if (!people.length) return null;

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label="show everyone's workload"
        className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 items-center gap-1.5 rounded-full bg-ink px-3 py-2 text-xs font-black text-cream shadow-lg lg:flex"
      >
        <Gauge size={14} /> workload
      </button>
    );
  }

  return (
    <aside aria-label="Everyone's workload" className="card fixed right-3 top-1/2 z-30 hidden max-h-[70vh] w-52 -translate-y-1/2 overflow-auto p-3 lg:block">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-widest text-ink/45">workload now</span>
        <button onClick={() => setOpen(false)} aria-label="hide workload panel" className="rounded-full p-1 text-ink/50 hover:bg-ink/8">
          <ChevronRight size={14} />
        </button>
      </div>
      <ul className="mt-2 space-y-2.5">
        {people.map(({ m, pct }) => (
          <li key={m.id}>
            <div className="flex items-center gap-1.5 text-xs">
              <Avatar emoji={m.emoji} size={20} ring="transparent" />
              <span className="truncate font-bold">{m.name}</span>
              <span className={`ml-auto font-black ${pct > limit ? "text-pink" : "text-ink/60"}`}>{pct}%</span>
            </div>
            <div className="mt-1">
              <LoadBar pct={pct} threshold={limit} slim />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[10px] leading-snug text-ink/40">share of each person&apos;s hours already planned. the line marks your overload limit.</p>
    </aside>
  );
}
