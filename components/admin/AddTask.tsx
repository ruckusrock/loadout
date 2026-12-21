"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { X } from "lucide-react";
import { useModalKeys } from "@/components/Dialog";
import { SKILLS } from "@/components/SkillPicker";
import { loadIfAssigned } from "@/lib/engine";
import { useStore } from "@/lib/store";
import type { Project, Workspace } from "@/lib/types";

const SIZES = [
  { label: "Small", hours: 2, hint: "about 2h" },
  { label: "Medium", hours: 5, hint: "about 5h" },
  { label: "Large", hours: 10, hint: "about 10h" },
] as const;

/** A friendly form for the lead to add one task by hand. */
export default function AddTask({ ws, project, close, toast }: { ws: Workspace; project: Project; close: () => void; toast: (s: string) => void }) {
  const addTask = useStore((s) => s.addTask);
  const ref = useModalKeys(true, close);
  const phases = ws.config.phases.length ? ws.config.phases : ["Tasks"];
  const skills = [...new Set([...ws.config.skillLibrary, ...SKILLS])].slice(0, 16);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [phase, setPhase] = useState(phases[0]);
  const [skill, setSkill] = useState("");
  const [hours, setHours] = useState<number>(5);
  const [who, setWho] = useState("");
  const limit = ws.config.overloadThreshold || 100;
  const draft = { estimateHours: hours, assigneeId: null, status: "todo" } as Parameters<typeof loadIfAssigned>[2];
  const pick = ws.members.find((m) => m.id === who);
  const after = pick ? loadIfAssigned(ws, pick.id, draft) : 0;

  function save() {
    if (!title.trim()) return;
    addTask(project.id, {
      title: title.trim(),
      description: desc,
      phase,
      skill: skill ? { name: skill, level: 3 } : null,
      estimateHours: hours,
      assigneeId: who || null,
    });
    toast(who ? `added, and sent to ${pick?.name}` : "added ✓ Loadout picked the best fit, check the draft");
    close();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overscroll-contain bg-ink/50 p-4 backdrop-blur-sm" onClick={close}>
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="addtask-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-cream p-5 text-ink shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="addtask-title" className="display text-2xl">Add a task</h2>
            <p className="mt-1 text-sm text-ink/60">to “{project.title}”. Only the title is needed, we&apos;ll handle the rest.</p>
          </div>
          <button onClick={close} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-ink/5">
            <X size={18} />
          </button>
        </div>

        <label className="mt-4 block">
          <span className="mb-1 ml-1 block text-[12px] font-bold text-ink/60">What needs doing?</span>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="e.g. Design the signup page" className="w-full rounded-2xl border border-ink/10 bg-white px-4 py-2.5 text-sm" />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 ml-1 block text-[12px] font-bold text-ink/60">Details (optional)</span>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} className="w-full rounded-2xl border border-ink/10 bg-white p-3 text-sm" />
        </label>

        <div className="mt-3">
          <span className="mb-1 ml-1 block text-[12px] font-bold text-ink/60">How big is it?</span>
          <div className="grid grid-cols-3 gap-2">
            {SIZES.map((s) => (
              <button key={s.label} type="button" onClick={() => setHours(s.hours)} aria-pressed={hours === s.hours} className={`rounded-2xl border-2 px-2 py-2 text-center text-sm font-black transition ${hours === s.hours ? "border-pink bg-pink/10" : "border-ink/10 bg-white"}`}>
                {s.label}
                <span className="block text-[11px] font-bold text-ink/50">{s.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 ml-1 block text-[12px] font-bold text-ink/60">Main skill needed</span>
            <select value={skill} onChange={(e) => setSkill(e.target.value)} className="w-full rounded-2xl border border-ink/10 bg-white px-3 py-2.5 text-sm">
              <option value="">any / not sure</option>
              {skills.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 ml-1 block text-[12px] font-bold text-ink/60">Stage</span>
            <select value={phase} onChange={(e) => setPhase(e.target.value)} className="w-full rounded-2xl border border-ink/10 bg-white px-3 py-2.5 text-sm">
              {phases.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="mt-3 block">
          <span className="mb-1 ml-1 block text-[12px] font-bold text-ink/60">Who does it?</span>
          <select value={who} onChange={(e) => setWho(e.target.value)} className="w-full rounded-2xl border border-ink/10 bg-white px-3 py-2.5 text-sm">
            <option value="">✨ let Loadout pick the best fit</option>
            {ws.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.emoji} {m.name} · would be {loadIfAssigned(ws, m.id, draft)}%
              </option>
            ))}
          </select>
          {pick && <span className={`mt-1 ml-1 block text-xs font-bold ${after > limit ? "text-pink" : "text-ink/50"}`}>{after > limit ? `⚠ that puts ${pick.name} at ${after}% load` : `${pick.name} would be at ${after}% load`}</span>}
        </label>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button onClick={close} className="rounded-full px-4 py-2 text-sm font-bold text-ink/70 hover:bg-ink/5">Cancel</button>
          <button onClick={save} disabled={!title.trim()} className="rounded-full bg-pink px-5 py-2 text-sm font-black text-cream transition hover:bg-pink-deep disabled:opacity-40">
            Add task
          </button>
        </div>
      </motion.div>
    </div>
  );
}
