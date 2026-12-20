// The assignment engine. Deterministic and explainable on purpose:
// the AI breaks the work down and tags skills, this code decides who fits,
// so every suggestion can show exactly *why*.

import type { Member, Project, Suggestion, Task, Workspace } from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);

const norm = (s: string) => s.trim().toLowerCase();

export function weeksFor(days: number) {
  return Math.max(1, days / 7);
}

/** The planning window: the furthest active project deadline. */
export function horizonWeeks(ws: Workspace) {
  const days = ws.projects.map((p) => p.deadlineDays);
  return weeksFor(Math.max(7, ...days));
}

export function capacityHours(m: Member, weeks: number) {
  return Math.max(1, m.hoursPerWeek * weeks);
}

/** Hours of unfinished work currently on someone's plate. */
export function openHours(ws: Workspace, memberId: string, exceptProjectId?: string) {
  return ws.tasks
    .filter(
      (t) =>
        t.assigneeId === memberId &&
        t.status !== "approved" &&
        t.projectId !== exceptProjectId,
    )
    .reduce((s, t) => s + t.estimateHours, 0);
}

export function loadPercent(ws: Workspace, memberId: string) {
  const m = ws.members.find((x) => x.id === memberId);
  if (!m) return 0;
  return Math.round((openHours(ws, memberId) / capacityHours(m, horizonWeeks(ws))) * 100);
}

function skillFit(m: Member, t: Task) {
  if (!t.requiredSkills.length) return { fit: 0.6, lines: [] as string[] };
  const lines: string[] = [];
  let total = 0;
  for (const r of t.requiredSkills) {
    const have = m.skills.find((s) => norm(s.name) === norm(r.name))?.level ?? 0;
    total += Math.min(have / Math.max(1, r.level), 1.25) / 1.25;
    lines.push(have ? `${r.name} ${have}/5 (needs ${r.level})` : `no ${r.name} yet`);
  }
  return { fit: total / t.requiredSkills.length, lines };
}

export function suggestFor(
  t: Task,
  members: Member[],
  currentLoad: Record<string, number>,
  weeks: number,
  threshold: number,
  stretchMode: boolean,
  exclude: string[] = [],
): Suggestion[] {
  const out: Suggestion[] = [];
  for (const m of members) {
    if (exclude.includes(m.id) || m.hoursPerWeek <= 0) continue;
    const { fit, lines } = skillFit(m, t);
    const cap = capacityHours(m, weeks);
    const loadAfter = Math.round(((currentLoad[m.id] ?? 0) + t.estimateHours) / cap * 100);

    const wantsToLearn = t.requiredSkills.some(
      (r) =>
        m.learning.some((l) => norm(l) === norm(r.name)) &&
        (m.skills.find((s) => norm(s.name) === norm(r.name))?.level ?? 0) < r.level,
    );
    const stretch = stretchMode && wantsToLearn;
    const skill = stretch ? Math.max(fit, 0.62) : fit;

    let capScore = 1;
    if (loadAfter > 70) capScore = 1 - ((Math.min(loadAfter, threshold) - 70) / 30) * 0.5;
    if (loadAfter > threshold) capScore = Math.max(0, 0.5 - (loadAfter - threshold) / 100);

    let score = 100 * (0.6 * skill + 0.4 * capScore);
    if (loadAfter > threshold) score *= 0.6;

    const free = Math.max(0, Math.round(cap - (currentLoad[m.id] ?? 0)));
    const reasons = [
      ...lines.slice(0, 2),
      `~${free}h free in this window`,
      loadAfter > threshold
        ? `⚠ would hit ${loadAfter}% load`
        : `would sit at ${loadAfter}% load`,
    ];
    if (stretch) reasons.unshift(`🌱 wants to learn ${t.requiredSkills[0]?.name}: stretch pick`);
    if (m.busyNote) reasons.push(`heads up: ${m.busyNote}`);
    out.push({ memberId: m.id, score: Math.round(score), loadAfter, reasons, stretch });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

/** Order tasks so dependencies come first. */
export function topoOrder(tasks: Task[]) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const seen = new Set<string>();
  const out: Task[] = [];
  const visit = (t: Task, stack: Set<string>) => {
    if (seen.has(t.id) || stack.has(t.id)) return;
    stack.add(t.id);
    t.dependsOn.forEach((d) => byId.get(d) && visit(byId.get(d)!, stack));
    seen.add(t.id);
    out.push(t);
  };
  tasks.forEach((t) => visit(t, new Set()));
  return out;
}

/** Give each task a due day based on how deep it sits in the dependency chain. */
export function scheduleDue(tasks: Task[], deadlineDays: number) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const depth = new Map<string, number>();
  const d = (t: Task, guard = 0): number => {
    if (depth.has(t.id)) return depth.get(t.id)!;
    if (guard > 50) return 0;
    const v = t.dependsOn.length
      ? 1 + Math.max(...t.dependsOn.map((x) => (byId.get(x) ? d(byId.get(x)!, guard + 1) : 0)))
      : 0;
    depth.set(t.id, v);
    return v;
  };
  const max = Math.max(0, ...tasks.map((t) => d(t)));
  return tasks.map((t) => ({
    ...t,
    dueInDays: Math.max(1, Math.round((deadlineDays * (d(t) + 1)) / (max + 1))),
  }));
}

/**
 * Suggest an owner for every task in a project, greedily, so that each pick
 * accounts for the load of the picks before it (that's what stops one person
 * getting everything).
 */
export function planProject(ws: Workspace, project: Project, tasks: Task[]): Task[] {
  const weeks = horizonWeeks({ ...ws, projects: [...ws.projects.filter((p) => p.id !== project.id), project] });
  const load: Record<string, number> = {};
  ws.members.forEach((m) => (load[m.id] = openHours(ws, m.id, project.id)));
  const threshold = ws.config.overloadThreshold || 100;

  // hardest-to-staff first: highest required level, then biggest estimate
  const order = [...topoOrder(tasks)].sort(
    (a, b) =>
      Math.max(0, ...b.requiredSkills.map((s) => s.level)) -
        Math.max(0, ...a.requiredSkills.map((s) => s.level)) ||
      b.estimateHours - a.estimateHours,
  );

  const planned = new Map<string, Task>();
  for (const t of order) {
    const suggestions = suggestFor(t, ws.members, load, weeks, threshold, project.stretchMode);
    const pick = suggestions[0];
    if (pick) load[pick.memberId] = (load[pick.memberId] ?? 0) + t.estimateHours;
    planned.set(t.id, { ...t, suggestions, assigneeId: pick?.memberId ?? null, approved: false });
  }
  return scheduleDue(tasks.map((t) => planned.get(t.id)!), project.deadlineDays);
}

/** 100 = perfectly even (relative to everyone's free time), 0 = one person carries it all. */
export function fairnessScore(ws: Workspace) {
  const loads = ws.members.filter((m) => m.hoursPerWeek > 0).map((m) => loadPercent(ws, m.id));
  const n = loads.length;
  const mean = loads.reduce((a, b) => a + b, 0) / Math.max(1, n);
  if (!n || mean === 0) return 100;
  let diff = 0;
  for (const a of loads) for (const b of loads) diff += Math.abs(a - b);
  const gini = diff / (2 * n * n * mean);
  return Math.round(100 * (1 - gini));
}

export function projectRisk(ws: Workspace, project: Project) {
  const tasks = ws.tasks.filter((t) => t.projectId === project.id);
  const remaining = tasks.filter((t) => t.status !== "approved").reduce((s, t) => s + t.estimateHours, 0);
  const teamCap = ws.members.reduce((s, m) => s + capacityHours(m, weeksFor(project.deadlineDays)), 0);
  const ratio = remaining / Math.max(1, teamCap);
  const overloaded = ws.members.filter((m) => loadPercent(ws, m.id) > (ws.config.overloadThreshold || 100));
  const label = ratio > 1 || overloaded.length > 1 ? "at risk" : ratio > 0.7 || overloaded.length ? "tight" : "comfy";
  return { remaining, teamCap: Math.round(teamCap), ratio, label, overloaded };
}

export function ledger(ws: Workspace, projectId?: string) {
  const tasks = ws.tasks.filter((t) => !projectId || t.projectId === projectId);
  const done = tasks.filter((t) => t.status === "approved");
  const total = done.reduce((s, t) => s + t.estimateHours, 0);
  return ws.members.map((m) => {
    const mine = done.filter((t) => t.assigneeId === m.id);
    const pts = mine.reduce((s, t) => s + t.estimateHours, 0);
    return {
      member: m,
      points: pts,
      share: total ? Math.round((pts / total) * 100) : 0,
      done: mine.length,
      active: tasks.filter((t) => t.assigneeId === m.id && t.status !== "approved").length,
    };
  });
}

export function progress(ws: Workspace, projectId: string) {
  const tasks = ws.tasks.filter((t) => t.projectId === projectId);
  const done = tasks.filter((t) => t.status === "approved").length;
  return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

/** What someone's load would be if this task moved to them. */
export function loadIfAssigned(ws: Workspace, memberId: string, t: Task) {
  const m = ws.members.find((x) => x.id === memberId);
  if (!m) return 0;
  const extra = t.assigneeId === memberId || t.status === "approved" ? 0 : t.estimateHours;
  return Math.round(((openHours(ws, memberId) + extra) / capacityHours(m, horizonWeeks(ws))) * 100);
}

export function vibeLine(ws: Workspace) {
  const limit = ws.config.overloadThreshold || 100;
  const over = ws.members.filter((m) => loadPercent(ws, m.id) > limit);
  if (!over.length) return "all good, nobody's drowning 😌";
  if (over.length === 1) return `heads up: ${over[0].name} is lowkey cooked 🫠`;
  return `${over.map((m) => m.name).join(" + ")} are overloaded. time to rebalance 🫠`;
}
