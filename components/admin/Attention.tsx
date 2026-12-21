"use client";

import { motion } from "motion/react";
import { attention, type Attention, type Stuck } from "@/lib/useful";
import type { Workspace } from "@/lib/types";

/** The lead's to-do: everything waiting on them, one click away. */
export function NeedsYou({ ws, stuck, open }: { ws: Workspace; stuck: Stuck[]; open: (a: Attention) => void }) {
  const items = attention(ws, stuck);
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="display-soft text-xl">
          needs you {items.length > 0 && <span className="text-pink">· {items.length}</span>}
        </span>
        <span className="text-[11px] text-ink/45">things waiting on you · urgent first</span>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink/55">inbox zero. nothing&apos;s waiting on you 🧘</p>
      ) : (
        <ul className="mt-3 max-h-56 space-y-1.5 overflow-auto pr-1">
          {items.map((a) => (
            <motion.li key={a.id} layout>
              <button onClick={() => open(a)} className={`flex w-full items-start gap-2 rounded-2xl px-3 py-2 text-left text-sm transition hover:bg-pink/8 ${a.urgent ? "bg-pink/6" : ""}`}>
                <span>{a.emoji}</span>
                <span className={`min-w-0 break-words [overflow-wrap:anywhere] ${a.urgent ? "font-bold" : ""}`}>{a.text}</span>
                <span className="ml-auto shrink-0 text-xs font-bold text-pink">open →</span>
              </button>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
