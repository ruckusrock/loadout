"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Copy, Sparkles } from "lucide-react";
import { callAI } from "@/lib/ai/client";
import { standupStatus } from "@/lib/ai/checks";
import type { StandupOut } from "@/lib/ai/schemas";
import { loadPercent } from "@/lib/engine";
import { daysLeft, type Stuck } from "@/lib/useful";
import type { Workspace } from "@/lib/types";
import { Avatar, SourceTag } from "../bits";

const DAY = 86_400_000;

/** Plain facts per person: the only thing the AI is allowed to talk about. */
function facts(ws: Workspace, stuck: Stuck[]) {
  const limit = ws.config.overloadThreshold || 100;
  const created = (pid: string) => ws.projects.find((p) => p.id === pid)?.createdAt;
  const weekAgo = new Date().getTime() - 7 * DAY;
  const people = ws.members.map((m) => {
    const mine = ws.tasks.filter((t) => t.assigneeId === m.id && t.approved);
    const open = mine.filter((t) => t.status === "todo" || t.status === "doing" || t.status === "changes");
    return {
      name: m.name,
      role: m.role,
      loadPct: loadPercent(ws, m.id),
      doing: mine.filter((t) => t.status === "doing" || t.status === "changes").map((t) => t.title).slice(0, 4),
      overdue: open.filter((t) => (daysLeft(created(t.projectId), t.dueInDays) ?? 1) < 0).map((t) => t.title).slice(0, 4),
      waitingReview: mine.filter((t) => t.status === "submitted").map((t) => t.title).slice(0, 4),
      doneThisWeek: mine.filter((t) => t.status === "approved" && (ws.submissions.find((s) => s.taskId === t.id)?.createdAt ?? 0) > weekAgo).length,
      stuck: stuck.filter((s) => mine.some((t) => t.id === s.taskId)).map((s) => `${mine.find((t) => t.id === s.taskId)?.title}: ${s.reason}`),
      learning: m.learning.slice(0, 3),
    };
  });
  return { team: ws.name, limit, people };
}

/** Same rules as the AI prompt, no AI: so the button always works. */
function offlineStandup(f: ReturnType<typeof facts>): StandupOut {
  const people = f.people.map((p) => {
    const status = standupStatus(p, f.limit);
    const task = p.stuck[0]?.split(":")[0] || p.overdue[0] || p.doing[0];
    const note =
      status === "overloaded" ? `at ${p.loadPct}%, over the ${f.limit}% line` : status === "behind" ? (p.stuck.length ? `stuck on ${task}` : `${p.overdue.length} overdue`) : status === "ahead" ? `shipped ${p.doneThisWeek} this week` : status === "idle" ? "free for more work" : task ? `working on ${task}` : "steady";
    const nudge =
      status === "overloaded"
        ? `Hey ${p.name}, you've got a lot on. Want me to move something off your plate?`
        : status === "behind"
          ? `Hey ${p.name}, how's ${task} going? Happy to help unblock it or shift the date.`
          : status === "ahead"
            ? `${p.name}, great work this week! 🔥 Keep it up.`
            : status === "idle"
              ? `Hey ${p.name}, you've got room this week. Want to pick up something${p.learning[0] ? ` in ${p.learning[0]}` : ""}?`
              : `Hey ${p.name}, how's ${task ?? "it"} going? Shout if you need anything.`;
    return { name: p.name, status, note, nudge };
  });
  const focus = [
    ...f.people.flatMap((p) => p.stuck.map((s) => `Unblock ${p.name}: ${s}`)),
    ...f.people.flatMap((p) => p.waitingReview.map((t) => `Review ${p.name}'s “${t}”`)),
    ...f.people.filter((p) => p.loadPct > f.limit).map((p) => `Move one task off ${p.name}`),
    ...f.people.flatMap((p) => p.overdue.map((t) => `Check in on “${t}” (${p.name})`)),
  ].slice(0, 3);
  const behind = people.filter((p) => p.status === "behind" || p.status === "overloaded").length;
  return {
    headline: behind ? `${behind} ${behind === 1 ? "person needs" : "people need"} you today, everyone else is moving.` : "everyone's on track today. nice.",
    people,
    focus: focus.length ? focus : ["Nothing urgent. Send some kudos 🔥"],
    risks: f.people.filter((p) => p.overdue.length).map((p) => `${p.overdue.length} overdue with ${p.name}`).slice(0, 3),
  };
}

const LOOK: Record<string, [string, string]> = {
  ahead: ["ahead 🚀", "bg-mint"],
  on_track: ["on track", "bg-ink/8"],
  behind: ["behind", "bg-orange-100 text-orange-700"],
  overloaded: ["overloaded 🔥", "bg-pink text-cream"],
  idle: ["has room", "bg-sky-100 text-sky-700"],
};

export function Standup({ ws, stuck, toast }: { ws: Workspace; stuck: Stuck[]; toast: (s: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ data: StandupOut; source: "ai" | "offline"; checks: string[]; at: number } | null>(null);

  async function run() {
    setBusy(true);
    const f = facts(ws, stuck);
    try {
      const r = await callAI<StandupOut>("standup", f, () => offlineStandup(f));
      setRes({ ...r, at: new Date().getTime() });
    } catch (e) {
      toast(e instanceof Error ? e.message : "couldn't run standup");
    }
    setBusy(false);
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="display-soft text-xl">AI standup ☕</span>
        {res && <SourceTag source={res.source} />}
        <span className="text-[11px] text-ink/45">who&apos;s ahead, who&apos;s stuck, and what to say to them</span>
        <button onClick={run} disabled={busy} className="ml-auto flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-black text-cream disabled:opacity-60">
          <Sparkles size={14} className={busy ? "animate-spin" : ""} /> {busy ? "reading the room…" : res ? "run again" : "run today's standup"}
        </button>
      </div>
      <AnimatePresence>
        {res && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
            <p className="text-lg font-black">{res.data.headline}</p>
            <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px]">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {res.data.people.map((p) => {
                  const m = ws.members.find((x) => x.name === p.name);
                  const [label, cls] = LOOK[p.status] ?? LOOK.on_track;
                  return (
                    <div key={p.name} className="rounded-[22px] bg-cream p-3 ring-1 ring-ink/8">
                      <div className="flex items-center gap-2">
                        <Avatar emoji={m?.emoji ?? "🙂"} size={26} ring="transparent" />
                        <b className="truncate">{p.name}</b>
                        <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${cls}`}>{label}</span>
                      </div>
                      <div className="mt-1 text-xs text-ink/60">{p.note}</div>
                      <div className="mt-2 flex items-start gap-2 rounded-2xl bg-white p-2 text-xs">
                        <span className="flex-1 italic">“{p.nudge}”</span>
                        <button
                          title="copy message"
                          aria-label="Copy message"
                          onClick={() => {
                            navigator.clipboard?.writeText(p.nudge).catch(() => null);
                            toast(`copied a message for ${p.name}`);
                          }}
                          className="shrink-0 rounded-full p-1 hover:bg-pink/15"
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-3">
                <div className="rounded-[22px] bg-ink p-4 text-cream">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-mint">your top 3 today</div>
                  <ol className="mt-2 space-y-1.5 text-sm">
                    {res.data.focus.map((f, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-black text-pink-soft">{i + 1}</span> {f}
                      </li>
                    ))}
                  </ol>
                </div>
                {res.data.risks.length > 0 && (
                  <div className="rounded-[22px] border-2 border-pink/30 p-4">
                    <div className="text-[11px] font-bold uppercase tracking-widest text-pink">risks</div>
                    {res.data.risks.map((r, i) => (
                      <div key={i} className="mt-1 text-sm">⚠ {r}</div>
                    ))}
                  </div>
                )}
                {res.checks.length > 0 && (
                  <div className="text-[11px] text-ink/50">
                    <b>AI checks:</b> {res.checks.join(" · ")}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
