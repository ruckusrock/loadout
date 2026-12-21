"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Check, Play, Repeat, Sparkles } from "lucide-react";
import { canSwap, SwapModal } from "@/components/member/Swaps";
import type { MyTeam } from "@/lib/social/types";
import { AnimatePresence } from "motion/react";
import { Confetti } from "@/components/Confetti";
import { SourceTag } from "@/components/bits";
import { useStore } from "@/lib/store";
import { callAI } from "@/lib/ai/client";
import { offlineReview } from "@/lib/ai/offline";
import type { ReviewOut } from "@/lib/ai/schemas";
import type { Review, Task, Workspace } from "@/lib/types";

// The lead's own to-do list: tasks the plan gave to the admin. Start → write what you did →
// AI checks it against "done means" → mark done. No one above the lead, so they sign it off.

export function MyTasks({ ws, toast, team, reload }: { ws: Workspace; toast: (s: string) => void; team: MyTeam | null; reload: () => void }) {
  const admin = ws.members.find((m) => m.isAdmin);
  const [burst, setBurst] = useState(0);
  const mine = ws.tasks.filter((t) => t.approved && t.assigneeId === admin?.id);
  const open = mine.filter((t) => t.status !== "approved").sort((a, b) => a.dueInDays - b.dueInDays);
  const done = mine.filter((t) => t.status === "approved");
  const pending = ws.tasks.filter((t) => !t.approved && t.assigneeId === admin?.id).length;

  if (!mine.length)
    return (
      <div className="card p-10 text-center text-ink/55">
        nothing on your own plate{pending ? ` yet: ${pending} task${pending > 1 ? "s are" : " is"} waiting for you to approve the plan` : ""}. lead from the front or delegate, your call 😎
      </div>
    );

  return (
    <div>
      <Confetti burst={burst} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="display-soft text-xl">your own tasks</div>
        <span className="rounded-full bg-mint px-3 py-1 text-xs font-black">
          {done.length}/{mine.length} done
        </span>
        <div className="h-2 min-w-[120px] flex-1 overflow-hidden rounded-full bg-ink/8">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-pink to-mint-deep" animate={{ width: `${(done.length / mine.length) * 100}%` }} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {open.map((t) => (
          <MyTask
            key={t.id}
            ws={ws}
            task={t}
            team={team}
            reload={reload}
            toast={toast}
            onDone={() => {
              setBurst((b) => b + 1);
              toast(`“${t.title}” done ✓ nice one`);
            }}
          />
        ))}
      </div>
      {done.length > 0 && (
        <div className="mt-6">
          <div className="text-[11px] font-bold uppercase tracking-widest text-ink/40">done</div>
          <ul className="mt-2 flex flex-wrap gap-2">
            {done.map((t) => (
              <li key={t.id} className="rounded-full bg-mint/50 px-3 py-1 text-sm font-bold">
                ✓ {t.title}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function MyTask({ ws, task, team, reload, toast, onDone }: { ws: Workspace; task: Task; team: MyTeam | null; reload: () => void; toast: (s: string) => void; onDone: () => void }) {
  const { setStatus, submit, adminDecision } = useStore();
  const admin = ws.members.find((m) => m.isAdmin)!;
  const project = ws.projects.find((p) => p.id === task.projectId);
  const [content, setContent] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const snapTask = team?.snapshot?.tasks.find((x) => x.id === task.id);
  const swappable = Boolean(team && snapTask && ws.leadAccount && canSwap(team, snapTask, ws.leadAccount));

  async function check() {
    setBusy(true);
    const r = await callAI<ReviewOut>(
      "review",
      { title: task.title, description: task.description, definitionOfDone: task.definitionOfDone, content, link: "" },
      () => offlineReview(task.definitionOfDone, content, ""),
    ).catch(() => null);
    setReview(r ? { ...r.data, source: r.source } : null);
    setBusy(false);
  }

  function finish() {
    submit(task.id, admin.id, content, "", review);
    adminDecision(task.id, true, "");
    onDone();
  }

  return (
    <motion.div layout whileHover={{ y: -3 }} className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-pink">
          {project?.title} · {task.phase}
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${task.status === "doing" ? "bg-amber-100 text-amber-800" : "bg-ink/8 text-ink/70"}`}>
          {task.status === "doing" ? "in progress" : task.status === "changes" ? "redo" : "up next"}
        </span>
      </div>
      <div className="mt-1 text-lg font-black">{task.title}</div>
      <p className="mt-1 text-sm text-ink/60">{task.description}</p>
      <div className="mt-2 text-xs text-ink/50">
        ~{task.estimateHours}h · due day {task.dueInDays}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {task.definitionOfDone.map((d) => (
          <li key={d}>◆ {d}</li>
        ))}
      </ul>

      {task.status === "todo" ? (
        <button onClick={() => setStatus(task.id, "doing")} className="mt-4 flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-black text-cream">
          <Play size={14} /> start it
        </button>
      ) : (
        <div className="mt-4 space-y-3">
          <textarea
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setReview(null);
            }}
            rows={3}
            placeholder="what did you do? mention each “done means” point…"
            aria-label="What did you do?"
            className="w-full rounded-2xl border border-ink/10 p-3 text-sm outline-none focus:border-pink"
          />
          {review && (
            <div className="rounded-2xl bg-ink/4 p-3 text-sm">
              <div className="mb-1 flex items-center gap-2">
                <SourceTag source={review.source} />
                <span className="text-xs font-black">{review.verdict === "ready" ? "looks complete ✨" : "a few gaps"}</span>
              </div>
              {review.checklist.map((c) => (
                <div key={c.item}>
                  {c.met ? "✅" : "⭕"} <b>{c.item}</b> <span className="text-ink/50">· {c.note}</span>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button disabled={busy || content.trim().length < 10} onClick={check} className="flex items-center gap-1.5 rounded-full border-2 border-ink/15 px-4 py-2 text-sm font-bold disabled:opacity-40">
              <Sparkles size={14} /> {busy ? "checking…" : "AI check"}
            </button>
            <button disabled={content.trim().length < 10} onClick={finish} className="flex items-center gap-1.5 rounded-full bg-mint px-4 py-2 text-sm font-black text-ink disabled:opacity-40">
              <Check size={14} /> mark done
            </button>
          </div>
        </div>
      )}
      {swappable && (
        <button onClick={() => setSwapping(true)} className="mt-3 flex items-center gap-1.5 rounded-full border-2 border-ink/15 px-4 py-2 text-sm font-bold">
          <Repeat size={14} aria-hidden /> swap with a teammate
        </button>
      )}
      <AnimatePresence>
        {swapping && team && snapTask && ws.leadAccount && (
          <SwapModal
            team={team}
            task={snapTask}
            username={ws.leadAccount}
            close={() => setSwapping(false)}
            done={(msg) => {
              setSwapping(false);
              toast(msg);
              reload();
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
