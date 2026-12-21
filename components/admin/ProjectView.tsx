"use client";

import { Stars } from "@/components/SkillPicker";
import { ask } from "@/components/Dialog";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, ChevronDown, Layers, Plus, RefreshCw, Sparkles, Trash2, Undo2, Wand2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { loadIfAssigned, loadPercent, progress, projectRisk, uid } from "@/lib/engine";
import { callAI } from "@/lib/ai/client";
import { offlineBreakdown, offlineIntegrate } from "@/lib/ai/offline";
import type { BreakdownOut, IntegrateOut } from "@/lib/ai/schemas";
import type { Project, Task, Workspace } from "@/lib/types";
import { Avatar, Dial, LoadBar, SourceTag } from "../bits";
import { Confetti } from "../Confetti";
import AddTask from "./AddTask";
import { BossBattle, KudosBar } from "./Fun";
import { sfx } from "@/lib/sfx";
import { daysLeft, dueLabel } from "@/lib/useful";

const STATUS: Record<Task["status"], [string, string]> = {
  todo: ["to do", "bg-ink/8 text-ink/60"],
  doing: ["doing", "bg-amber-100 text-amber-700"],
  submitted: ["needs your look", "bg-pink text-cream"],
  changes: ["changes asked", "bg-orange-100 text-orange-700"],
  approved: ["done ✓", "bg-mint text-ink"],
};

export default function ProjectView({ ws, project, onBack, toast }: { ws: Workspace; project: Project; onBack: () => void; toast: (s: string) => void }) {
  const approveAll = useStore((s) => s.approveAll);
  const toggleStretch = useStore((s) => s.toggleStretch);
  const setReport = useStore((s) => s.setReport);
  const resplit = useStore((s) => s.resplit);
  const deleteProject = useStore((s) => s.deleteProject);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [who, setWho] = useState("all");
  const [show, setShow] = useState<"all" | "open" | "review" | "done">("all");
  const [checks, setChecks] = useState<string[]>([]);
  const tasks = ws.tasks.filter((t) => t.projectId === project.id);
  const pending = tasks.filter((t) => !t.approved).length;
  const prog = progress(ws, project.id);
  const risk = projectRisk(ws, project);
  const phases = [...new Set([...ws.config.phases, ...tasks.map((t) => t.phase)])].filter((p) => tasks.some((t) => t.phase === p));
  const visible = tasks.filter(
    (t) =>
      (who === "all" || t.assigneeId === who) &&
      (show === "all" ||
        (show === "done" && t.status === "approved") ||
        (show === "review" && t.status === "submitted") ||
        (show === "open" && (t.status === "todo" || t.status === "doing" || t.status === "changes"))),
  );

  /** Ask the AI for a fresh split of the work that isn't approved yet. */
  async function refreshSplit() {
    if (!(await ask({ title: `Get a fresh AI split for the ${pending} draft task${pending > 1 ? "s" : ""}?`, body: "Tasks you already approved stay exactly as they are.", confirm: "Re-split" }))) return;
    setSplitting(true);
    const locked = tasks.filter((t) => t.approved);
    const drafts = tasks.filter((t) => !t.approved);
    // with approved work, re-plan only the draft part so nothing gets duplicated
    const brief = locked.length
      ? `${project.brief}\n\nIMPORTANT: part of this is already planned and approved, do NOT include it: ${locked.map((t) => t.title).join("; ")}.\nRe-plan ONLY the remaining part, currently drafted as: ${drafts.map((t) => `${t.title} (~${t.estimateHours}h)`).join("; ")}. Return about ${drafts.length}-${drafts.length + 2} tasks covering just that remaining work, split differently from this draft.`
      : `${project.brief}\n\nGive a fresh split, different from the previous draft (${drafts.map((t) => t.title).join("; ")}).`;
    const teamHours = ws.members.reduce((s, m) => s + m.hoursPerWeek, 0);
    try {
      const r = await callAI<BreakdownOut>(
        "breakdown",
        {
          title: project.title,
          brief,
          deadlineDays: project.deadlineDays,
          mode: ws.mode,
          phases: ws.config.phases,
          skillLibrary: ws.config.skillLibrary,
          vocabulary: ws.config.vocabulary,
          team: ws.members.map((m) => ({ name: m.name, role: m.role, skills: m.skills, hoursPerWeek: m.hoursPerWeek })),
        },
        () => offlineBreakdown(project.title, project.brief, project.deadlineDays, ws.config.phases, ws.config.skillLibrary, teamHours),
      );
      const tag = uid().slice(0, 4);
      const keyToId = new Map(r.data.tasks.map((t) => [t.key, `${project.id}-${tag}-${t.key}`]));
      const fresh: Task[] = r.data.tasks.map((t) => ({
        id: keyToId.get(t.key)!,
        projectId: project.id,
        phase: t.phase,
        title: t.title,
        description: t.description,
        requiredSkills: t.requiredSkills,
        estimateHours: t.estimateHours,
        dependsOn: t.dependsOn.map((d) => keyToId.get(d)!).filter(Boolean),
        definitionOfDone: t.definitionOfDone,
        assigneeId: null,
        suggestions: [],
        approved: false,
        status: "todo",
        dueInDays: project.deadlineDays,
      }));
      resplit(project.id, fresh, r.source);
      setChecks(r.checks);
      toast(r.source === "ai" ? `✦ fresh split: ${fresh.length} draft tasks, new picks` : `offline planner used (${r.note})`);
    } catch {
      toast("couldn't re-split right now, try again");
    }
    setSplitting(false);
  }

  async function removeProject() {
    const n = tasks.length;
    if (!(await ask({ title: `Delete “${project.title}”?`, body: `This also deletes its ${n} task${n === 1 ? "" : "s"} and any work handed in. It can't be undone.`, confirm: "Delete project", danger: true, hold: true }))) return;
    deleteProject(project.id);
    toast("project deleted");
    onBack();
  }

  async function integrate() {
    setBusy(true);
    const name = (id: string | null) => ws.members.find((m) => m.id === id)?.name ?? "";
    const body = {
      title: project.title,
      brief: project.brief,
      computedReadiness: prog.total ? Math.round((tasks.filter((t) => t.status === "approved").reduce((s, t) => s + t.estimateHours, 0) / Math.max(1, tasks.reduce((s, t) => s + t.estimateHours, 0))) * 100) : 0,
      members: ws.members.map((m) => m.name),
      tasks: tasks.map((t) => {
        const sub = ws.submissions.find((s) => s.taskId === t.id);
        return { title: t.title, phase: t.phase, status: t.status, owner: name(t.assigneeId), definitionOfDone: t.definitionOfDone, submission: sub?.content ?? "", link: sub?.link ?? "" };
      }),
    };
    const r = await callAI<IntegrateOut>("integrate", body, () => offlineIntegrate(ws, project.id));
    setReport(project.id, { ...r.data, source: r.source, generatedAt: new Date().getTime() });
    setChecks(r.checks);
    toast(r.source === "ai" ? "combined ✦ report's ready" : `offline report (${r.note})`);
    setBusy(false);
  }

  return (
    <div>
      <button onClick={onBack} className="mb-5 flex items-center gap-1 text-sm font-bold text-ink/60 hover:text-pink">
        <ArrowLeft size={16} /> all projects
      </button>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_300px]">
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <SourceTag source={project.breakdownSource} />
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${risk.label === "at risk" ? "bg-pink text-cream" : risk.label === "tight" ? "bg-amber-100 text-amber-700" : "bg-mint text-ink"}`}>
              deadline {risk.label}
            </span>
            <span className="text-xs text-ink/50">
              {risk.remaining}h left · team has ~{risk.teamCap}h before day {project.deadlineDays}
            </span>
          </div>
          <h2 className="display-soft mt-3 text-3xl break-words sm:text-4xl">{project.title}</h2>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">{project.brief}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              disabled={!pending}
              onClick={() => {
                approveAll(project.id);
                toast("sent to everyone's to-do list 📬");
              }}
              className="flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-black text-cream transition enabled:hover:scale-105 disabled:opacity-40"
            >
              <Check size={16} /> {pending ? `approve ${pending} picks & send` : "all picks sent"}
            </button>
            <button
              disabled={!pending || splitting}
              onClick={refreshSplit}
              title={pending ? "ask the AI for a different split of the draft tasks" : "everything's approved already"}
              className="flex items-center gap-2 rounded-full border-2 border-pink px-4 py-2 text-sm font-bold text-pink transition enabled:hover:scale-105 disabled:opacity-40"
            >
              <RefreshCw size={15} className={splitting ? "animate-spin" : ""} /> {splitting ? "re-splitting…" : "re-split with AI"}
            </button>
            <button
              onClick={() => {
                toggleStretch(project.id);
                toast(project.stretchMode ? "stretch mode off: experts first" : "stretch mode on 🌱 learners get a shot");
              }}
              className={`rounded-full border-2 px-4 py-2 text-sm font-bold transition ${project.stretchMode ? "border-mint-deep bg-mint/40" : "border-ink/15"}`}
            >
              🌱 stretch mode {project.stretchMode ? "on" : "off"}
            </button>
            <button onClick={integrate} disabled={busy} className="flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-black text-cream transition hover:scale-105 disabled:opacity-50">
              {busy ? <Sparkles className="animate-spin" size={16} /> : <Layers size={16} />} {busy ? "combining…" : "combine everything"}
            </button>
          </div>
          <div className="mt-4">
            <button onClick={removeProject} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-ink/50 transition hover:bg-pink/10 hover:text-pink">
              <Trash2 size={14} /> delete project
            </button>
          </div>
          <BossBattle ws={ws} project={project} />
        </div>
        <div className="card flex items-center justify-around p-5">
          <Dial value={prog.pct} label="done" />
          <div className="text-sm">
            <div className="display-soft text-3xl">
              {prog.done}/{prog.total}
            </div>
            <div className="text-ink/50">tasks approved</div>
          </div>
        </div>
      </div>

      {project.report && <Report ws={ws} project={project} checks={checks} />}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="display-soft text-2xl">Tasks</h3>
        <button onClick={() => setAdding(true)} className="flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-black text-cream transition hover:scale-105">
          <Plus size={16} /> Add task
        </button>
      </div>
      {adding && <AddTask ws={ws} project={project} close={() => setAdding(false)} toast={toast} />}

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="text-ink/45">show</span>
        {(
          [
            ["all", "everything"],
            ["open", "to do"],
            ["review", "waiting for review"],
            ["done", "done"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} onClick={() => setShow(k)} className={`rounded-full px-3 py-1 ${show === k ? "bg-ink text-cream" : "bg-ink/6"}`}>
            {label}
          </button>
        ))}
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Show tasks for" className="rounded-full border border-ink/10 bg-white px-3 py-1 sm:ml-2">
          <option value="all">everyone</option>
          {ws.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.emoji} {m.name}
            </option>
          ))}
        </select>
      </div>

      {tasks.length === 0 && (
        <div className="mt-6 rounded-3xl border-2 border-dashed border-pink/40 p-8 text-center text-sm text-ink/60">
          No tasks yet. Tap <b>Add task</b> to create the first one.
        </div>
      )}
      <div className="mt-6 space-y-8">
        {phases.filter((phase) => visible.some((t) => t.phase === phase)).map((phase) => (
          <div key={phase}>
            <div className="mb-3 flex items-center gap-3">
              <span className="display-soft text-xl text-pink">{phase}</span>
              <span className="h-px flex-1 bg-ink/10" />
            </div>
            <div className="space-y-3">
              {visible
                .filter((t) => t.phase === phase)
                .map((t) => (
                  <TaskRow key={t.id} ws={ws} task={t} toast={toast} />
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TaskRow({ ws, task, toast }: { ws: Workspace; task: Task; toast: (s: string) => void }) {
  const assign = useStore((s) => s.assign);
  const approveTask = useStore((s) => s.approveTask);
  const adminDecision = useStore((s) => s.adminDecision);
  const addKudos = useStore((s) => s.addKudos);
  const deleteTask = useStore((s) => s.deleteTask);
  const [burst, setBurst] = useState(0);
  const [open, setOpen] = useState(task.status === "submitted");
  const [note, setNote] = useState("");
  const owner = ws.members.find((m) => m.id === task.assigneeId);
  const top = task.suggestions[0];
  const sub = ws.submissions.find((s) => s.taskId === task.id);
  const limit = ws.config.overloadThreshold || 100;
  const deps = task.dependsOn.map((d) => ws.tasks.find((t) => t.id === d)?.title).filter(Boolean);
  const [label, cls] = STATUS[task.status];

  return (
    <motion.div layout className={`card overflow-hidden ${task.status === "submitted" ? "ring-2 ring-pink" : ""}`}>
      <Confetti burst={burst} count={50} />
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 p-4 text-left">
        <Avatar emoji={owner?.emoji ?? "❔"} size={38} ring="#fff" />
        <div className="min-w-0 flex-1">
          <div className="font-black leading-tight">{task.title}</div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-ink/55">
            <span>{owner ? owner.name : "unassigned"}</span>·<span>{task.estimateHours}h</span>·<span>due day {task.dueInDays}</span>
            {task.requiredSkills.map((s) => (
              <span key={s.name} className="inline-flex items-center gap-1 rounded-full bg-ink/6 px-1.5">
                {s.name} <Stars level={s.level} size={9} />
              </span>
            ))}
          </div>
        </div>
        <ChevronDown size={16} className={`order-none shrink-0 transition sm:order-last ${open ? "rotate-180" : ""}`} />
        {/* badges: their own line under the title on phones, so the title keeps the full width */}
        <div className="flex w-full flex-wrap items-center gap-1.5 pl-[50px] sm:w-auto sm:pl-0">
          {(() => {
            if (task.status === "approved") return null;
            const due = dueLabel(daysLeft(ws.projects.find((p) => p.id === task.projectId)?.createdAt, task.dueInDays));
            return due && <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${due[1]}`}>{due[0]}</span>;
          })()}
          {!task.approved && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase text-amber-700">draft pick</span>}
          {task.suggestions.find((s) => s.memberId === task.assigneeId)?.stretch && <span className="text-sm">🌱</span>}
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${cls}`}>{label}</span>
        </div>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="grid grid-cols-1 gap-5 border-t border-ink/8 p-4 md:grid-cols-2">
              <div>
                <p className="text-sm text-ink/70">{task.description}</p>
                <div className="mt-3 text-[11px] font-bold uppercase tracking-widest text-ink/40">done means</div>
                <ul className="mt-1 space-y-1 text-sm">
                  {task.definitionOfDone.map((d) => (
                    <li key={d} className="flex gap-2">
                      <span className="text-mint-deep">◆</span>
                      {d}
                    </li>
                  ))}
                </ul>
                {deps.length > 0 && <div className="mt-3 text-xs text-ink/50">waits for: {deps.join(", ")}</div>}
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-ink/40">who should take it</div>
                <div className="mt-2 space-y-2">
                  {task.suggestions.map((s, i) => {
                    const m = ws.members.find((x) => x.id === s.memberId);
                    if (!m) return null;
                    const active = task.assigneeId === m.id;
                    // live numbers: the saved split-time figure goes stale once tasks move
                    const nowPct = loadPercent(ws, m.id);
                    const ifPct = loadIfAssigned(ws, m.id, task);
                    const reasons = s.reasons.filter((r) => !/load$/.test(r));
                    return (
                      <button
                        key={s.memberId}
                        disabled={task.status === "approved"}
                        onClick={() => {
                          assign(task.id, m.id);
                          const after = loadIfAssigned(ws, m.id, task);
                          toast(after > limit ? `⚠ that puts ${m.name} at ${after}%` : `moved to ${m.name}`);
                        }}
                        className={`w-full rounded-2xl border p-3 text-left transition ${active ? "border-pink bg-pink/6" : "border-ink/10 hover:border-pink/50"}`}
                      >
                        <div className="flex items-center gap-2">
                          <Avatar emoji={m.emoji} size={24} ring="transparent" />
                          <span className="text-sm font-black">{m.name}</span>
                          {i === 0 && <span className="rounded-full bg-mint px-1.5 text-[9px] font-black uppercase">best fit</span>}
                          <span className="ml-auto text-xs font-bold text-ink/50">{s.score}/100</span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-x-2 text-[11px] text-ink/60">
                          {reasons.map((r) => (
                            <span key={r}>· {r}</span>
                          ))}
                          <span>
                            · {active ? `at ${nowPct}% load with this task` : ifPct > limit ? `⚠ now ${nowPct}% → ${ifPct}% if they take it` : `now ${nowPct}% → ${ifPct}% if they take it`}
                          </span>
                        </div>
                        <div className="mt-2">
                          {/* solid = their real load right now; faded tail = what taking this task would add */}
                          <div className="relative">
                            {!active && ifPct > nowPct && (
                              <div className="opacity-40">
                                <LoadBar pct={ifPct} threshold={limit} slim />
                              </div>
                            )}
                            <div className={!active && ifPct > nowPct ? "absolute inset-0" : ""}>
                              <LoadBar pct={nowPct} threshold={limit} slim />
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {top && (
                    <select
                      disabled={task.status === "approved"}
                      value={task.assigneeId ?? ""}
                      onChange={(e) => {
                        assign(task.id, e.target.value);
                        const m = ws.members.find((x) => x.id === e.target.value);
                        const after = loadIfAssigned(ws, e.target.value, task);
                        toast(after > limit ? `⚠ that puts ${m?.name} at ${after}%` : `moved to ${m?.name}`);
                      }}
                      className="w-full rounded-2xl border border-ink/10 bg-white px-3 py-2 text-sm"
                    >
                      {ws.members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} · {m.role} · would be {loadIfAssigned(ws, m.id, task)}%
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    onClick={async () => {
                      const hasWork = !!sub;
                      if (!(await ask({ title: `Delete “${task.title}”?`, body: hasWork ? `${owner?.name ?? "Someone"} already handed this in; that work is deleted too. It can't be undone.` : "It disappears from everyone's list. It can't be undone.", confirm: "Delete task", danger: true, hold: true }))) return;
                      deleteTask(task.id);
                      toast("task deleted");
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-sm font-bold text-ink/50 transition hover:bg-pink/10 hover:text-pink"
                  >
                    <Trash2 size={14} /> delete task
                  </button>
                  {!task.approved && (
                    <button onClick={() => approveTask(task.id)} className="w-full rounded-full bg-ink py-2 text-sm font-black text-cream">
                      lock this pick
                    </button>
                  )}
                </div>
              </div>

              {sub && (
                <div className="md:col-span-2">
                  <div className="rounded-3xl bg-cream p-4 ring-1 ring-ink/8">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-ink/40">submission</span>
                      {sub.review && (
                        <>
                          <SourceTag source={sub.review.source} />
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${sub.review.verdict === "ready" ? "bg-mint" : "bg-orange-100 text-orange-700"}`}>
                            AI pre-review: {sub.review.verdict === "ready" ? "looks done" : "needs work"}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm">{sub.content}</p>
                    {sub.link && (
                      <a href={sub.link} target="_blank" rel="noreferrer" className="mt-1 inline-block max-w-full text-sm font-bold break-all text-pink underline">
                        {sub.link}
                      </a>
                    )}
                    {sub.review && (
                      <div className="mt-3 space-y-1">
                        <p className="text-sm italic text-ink/70">“{sub.review.summary}”</p>
                        {sub.review.checklist.map((c) => (
                          <div key={c.item} className="flex gap-2 text-sm">
                            <span className="shrink-0">{c.met ? "✅" : "⭕"}</span>
                            <span className="min-w-0">
                              <span className={c.met ? "" : "font-bold"}>{c.item}</span>
                              {c.note && <span className="block text-ink/45 sm:inline"> · {c.note}</span>}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {task.status === "submitted" && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="note for them (optional)" aria-label="Note for them (optional)" className="min-w-0 flex-1 basis-full rounded-full border border-ink/10 bg-white px-4 py-2 text-sm sm:basis-auto" />
                        <button
                          onClick={() => {
                            adminDecision(task.id, true, note);
                            setBurst((b) => b + 1);
                            sfx("coin");
                            toast(`approved. W 🎉 ${owner?.name ?? "they"} hit the boss for ${task.estimateHours}`);
                          }}
                          className="flex items-center gap-1 rounded-full bg-mint px-4 py-2 text-sm font-black"
                        >
                          <Check size={14} /> approve
                        </button>
                        <button
                          onClick={() => {
                            adminDecision(task.id, false, note);
                            toast("sent back with your note");
                          }}
                          className="flex items-center gap-1 rounded-full border-2 border-ink/15 px-4 py-2 text-sm font-bold"
                        >
                          <Undo2 size={14} /> send back
                        </button>
                      </div>
                    )}
                    {sub.adminNote && <div className="mt-2 text-xs text-ink/50">your note: {sub.adminNote}</div>}
                  </div>
                </div>
              )}
              {task.status === "approved" && owner && (
                <div className="rounded-3xl bg-mint/25 px-4 py-3 md:col-span-2">
                  <KudosBar
                    kudos={task.kudos}
                    onSend={(e) => {
                      addKudos(task.id, e);
                      sfx("pop");
                      toast(`${e} kudos sent to ${owner.name} (+5 XP)`);
                    }}
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Report({ ws, project, checks }: { ws: Workspace; project: Project; checks: string[] }) {
  const r = project.report!;
  const tasks = ws.tasks.filter((t) => t.projectId === project.id);
  const phases = [...new Set(tasks.map((t) => t.phase))];
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grain relative mt-6 overflow-hidden rounded-[34px] bg-ink p-6 text-cream">
      <div className="ribs absolute inset-0 opacity-30" />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-3">
          <Wand2 className="text-mint" />
          <span className="display-soft text-2xl">integration report</span>
          <SourceTag source={r.source} />
          <span className="text-xs text-cream/50">{new Date(r.generatedAt).toLocaleString()}</span>
          <div className="ml-auto flex gap-2 text-xs font-bold">
            <button onClick={() => downloadReport(ws, project)} className="rounded-full bg-cream/15 px-3 py-1.5 hover:bg-cream/25">
              ⬇ download .md
            </button>
            <button onClick={() => printReport(ws, project)} className="rounded-full bg-mint px-3 py-1.5 text-ink">
              🖨 print / save PDF
            </button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-[160px_1fr]">
          <div className="grid place-items-center rounded-3xl bg-cream p-3 text-ink">
            <Dial value={r.readiness} label="ready" />
          </div>
          <div>
            <p className="text-cream/85">{r.summary}</p>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {r.modules.map((m) => (
                <div key={m.phase} className="rounded-2xl bg-cream/8 p-3">
                  <div className="text-sm font-black">
                    {m.phase} <span className="font-normal text-mint">· {m.status}</span>
                  </div>
                  <div className="text-xs text-cream/60">{m.notes}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-pink-soft">clashes</div>
            {r.conflicts.length ? (
              r.conflicts.map((c, i) => (
                <div key={i} className="mt-2 rounded-2xl border border-pink-soft/40 p-3 text-sm">
                  <div className="font-black">{c.between}</div>
                  <div className="text-cream/75">{c.issue}</div>
                  <div className="mt-1 text-mint">fix: {c.fix}</div>
                </div>
              ))
            ) : (
              <div className="mt-2 text-sm text-cream/60">no clashes found{r.source === "offline" ? " (offline mode can't check)" : ""} ✨</div>
            )}
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-mint">gaps</div>
            {r.gaps.length ? (
              r.gaps.map((g, i) => (
                <div key={i} className="mt-2 flex items-start justify-between gap-3 rounded-2xl bg-cream/8 p-3 text-sm">
                  <div>
                    <div className="font-black">{g.task}</div>
                    <div className="text-cream/70">{g.issue}</div>
                  </div>
                  {g.suggestedOwner && <span className="shrink-0 rounded-full bg-mint px-2 py-0.5 text-[11px] font-black text-ink">{g.suggestedOwner}</span>}
                </div>
              ))
            ) : (
              <div className="mt-2 text-sm text-cream/60">nothing missing 🎉</div>
            )}
          </div>
        </div>
        {checks.length > 0 && (
          <div className="mt-5 rounded-2xl border border-cream/15 p-3 text-xs text-cream/70">
            <span className="font-black text-mint">AI checks:</span> {checks.join(" · ")}
          </div>
        )}
        <details className="mt-5 rounded-2xl bg-cream p-4 text-ink">
          <summary className="cursor-pointer text-sm font-black">👀 combined preview (everything in order)</summary>
          <div className="mt-3 space-y-4">
            {phases.map((p) => (
              <div key={p}>
                <div className="display-soft text-lg text-pink">{p}</div>
                {tasks
                  .filter((t) => t.phase === p)
                  .map((t) => {
                    const s = ws.submissions.find((x) => x.taskId === t.id);
                    const who = ws.members.find((m) => m.id === t.assigneeId)?.name;
                    return (
                      <div key={t.id} className="mt-2 border-l-2 border-mint pl-3 text-sm">
                        <div className="font-bold">
                          {t.title} <span className="font-normal text-ink/45">· {who ?? "unassigned"}</span>
                        </div>
                        <div className="text-ink/70">{s ? s.content : <i className="text-ink/40">not submitted yet</i>}</div>
                      </div>
                    );
                  })}
              </div>
            ))}
          </div>
        </details>
      </div>
    </motion.div>
  );
}

/* ───── report export ───── */

function reportMarkdown(ws: Workspace, project: Project) {
  const r = project.report!;
  const tasks = ws.tasks.filter((t) => t.projectId === project.id);
  const name = (id: string | null) => ws.members.find((m) => m.id === id)?.name ?? "unassigned";
  const lines = [
    `# ${project.title}: integration report`,
    `_${ws.name} · generated ${new Date(r.generatedAt).toLocaleString()} · ${r.source === "ai" ? "live AI" : "offline planner"}_`,
    "",
    `**Readiness:** ${r.readiness}%`,
    "",
    r.summary,
    "",
    "## Modules",
    ...r.modules.map((m) => `- **${m.phase}** (${m.status}): ${m.notes}`),
    "",
    "## Clashes",
    ...(r.conflicts.length ? r.conflicts.map((c) => `- **${c.between}**: ${c.issue}. Fix: ${c.fix}`) : ["- none found"]),
    "",
    "## Gaps",
    ...(r.gaps.length ? r.gaps.map((g) => `- **${g.task}**: ${g.issue}${g.suggestedOwner ? ` (suggested: ${g.suggestedOwner})` : ""}`) : ["- none"]),
    "",
    "## Who did what",
    "| Task | Phase | Owner | Status | Hours |",
    "|---|---|---|---|---|",
    ...tasks.map((t) => `| ${t.title} | ${t.phase} | ${name(t.assigneeId)} | ${t.status} | ${t.estimateHours} |`),
    "",
    "## Submissions",
    ...tasks.flatMap((t) => {
      const s = ws.submissions.find((x) => x.taskId === t.id);
      return s ? [`### ${t.title} (${name(t.assigneeId)})`, s.content, s.link ? `Link: ${s.link}` : "", ""] : [];
    }),
  ];
  return lines.join("\n");
}

function downloadReport(ws: Workspace, project: Project) {
  const blob = new Blob([reportMarkdown(ws, project)], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${project.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-report.md`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function printReport(ws: Workspace, project: Project) {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  const html = esc(reportMarkdown(ws, project))
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/^_(.*)_$/gm, "<p class=meta>$1</p>")
    .replace(/^- (.*)$/gm, "<li>$1</li>")
    .replace(/^\|(.*)\|$/gm, (row) => (row.includes("---") ? "" : `<tr>${row.split("|").slice(1, -1).map((c) => `<td>${c.trim()}</td>`).join("")}</tr>`))
    .replace(/\n{2,}/g, "<br>");
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!doctype html><title>${esc(project.title)} report</title><style>body{font:14px/1.5 system-ui,sans-serif;max-width:760px;margin:40px auto;color:#1a0a14}h1{color:#e4137b}h2{border-bottom:2px solid #7ff5cf;padding-bottom:4px}td{border:1px solid #ddd;padding:4px 8px}table,tr{border-collapse:collapse}.meta{color:#888}</style>${html.replace(/(<tr>[\s\S]*?<\/tr>)+/g, (t) => `<table>${t}</table>`)}`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}
