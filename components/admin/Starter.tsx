"use client";

import { useSyncExternalStore } from "react";
import { motion } from "motion/react";
import { Check, X } from "lucide-react";
import type { Invite } from "@/lib/social/types";
import type { Workspace } from "@/lib/types";

const sub = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/** First-run checklist: shows a new lead the whole loop, then gets out of the way. */
export function Starter({ ws, invites, go }: { ws: Workspace; invites: Invite[]; go: (tab: "projects" | "team", newProject?: boolean) => void }) {
  const key = `loadout-starter-hidden-${ws.id}`;
  const hidden = useSyncExternalStore(sub, () => localStorage.getItem(key) === "1", () => true);
  const steps = [
    { done: ws.members.length > 1 || invites.length > 0, label: "add your people", hint: "invite by @username or add them by hand", act: () => go("team") },
    { done: ws.projects.length > 0, label: "drop in a project", hint: "the AI splits it into tasks", act: () => go("projects", true) },
    { done: ws.tasks.some((t) => t.approved), label: "lock the AI's picks", hint: "check who it chose, then approve", act: () => go("projects") },
    { done: ws.submissions.length > 0, label: "get your first hand-in", hint: "members submit, the AI pre-checks it", act: () => go("projects") },
    { done: ws.projects.some((p) => p.report), label: "combine everything", hint: "one report from everyone's work", act: () => go("projects") },
  ];
  const n = steps.filter((s) => s.done).length;
  if (hidden || n === steps.length) return null;
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card relative mt-4 p-5">
      <button
        title="hide"
        aria-label="Hide the getting-started checklist"
        onClick={() => {
          localStorage.setItem(key, "1");
          window.dispatchEvent(new StorageEvent("storage"));
        }}
        className="absolute top-4 right-4 rounded-full p-1 text-ink/40 hover:bg-ink/5"
      >
        <X size={16} />
      </button>
      <div className="flex flex-wrap items-center gap-3">
        <span className="display-soft text-xl">get rolling</span>
        <span className="text-sm font-black text-pink">
          {n}/{steps.length}
        </span>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-ink/8">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-pink to-mint" animate={{ width: `${(n / steps.length) * 100}%` }} />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5">
        {steps.map((s, i) => {
          const next = !s.done && steps.slice(0, i).every((x) => x.done);
          return (
            <button
              key={s.label}
              onClick={s.act}
              disabled={s.done}
              className={`rounded-[20px] p-3 text-left transition ${s.done ? "bg-mint/40" : next ? "bg-pink text-cream shadow-lg shadow-pink/30" : "bg-ink/5 hover:bg-ink/8"}`}
            >
              <div className="flex items-center gap-2 text-sm font-black">
                <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${s.done ? "bg-ink text-mint" : next ? "bg-cream text-pink" : "bg-ink/10"}`}>
                  {s.done ? <Check size={12} /> : i + 1}
                </span>
                {s.label}
              </div>
              <div className={`mt-1 text-[11px] ${next ? "text-cream/80" : "text-ink/50"}`}>{s.hint}</div>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}
