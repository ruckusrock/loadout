// Reproducible sample-case test: Loadout's engine vs two simple "how teams do it" baselines,
// on made-up teams only. Run:  npx tsx scripts/sample-cases.ts
import { studentDemo, firmDemo } from "../lib/seed";
import { planProject, capacityHours, horizonWeeks } from "../lib/engine";
import type { Workspace, Task } from "../lib/types";

type Result = { name: string; maxLoad: number; overloaded: number; skillGaps: number; fairness: number };

function cloneBlank(ws: Workspace, mutate?: (w: Workspace) => void) {
  const w: Workspace = JSON.parse(JSON.stringify(ws));
  w.tasks = w.tasks.map((t) => ({ ...t, assigneeId: null, suggestions: [] }));
  mutate?.(w);
  return w;
}
function score(name: string, w: Workspace, tasks: Task[]): Result {
  const weeks = horizonWeeks(w);
  const hrs: Record<string, number> = {};
  w.members.forEach((m) => (hrs[m.id] = 0));
  let gaps = 0;
  for (const t of tasks) {
    if (!t.assigneeId) continue;
    hrs[t.assigneeId] += t.estimateHours;
    const m = w.members.find((x) => x.id === t.assigneeId)!;
    const weak = t.requiredSkills.some((r) => (m.skills.find((s) => s.name.toLowerCase() === r.name.toLowerCase())?.level ?? 0) < r.level - 1);
    if (weak) gaps++;
  }
  const limit = w.config.overloadThreshold || 100;
  const loads = w.members.map((m) => (hrs[m.id] / capacityHours(m, weeks)) * 100);
  const mean = loads.reduce((a, b) => a + b, 0) / loads.length;
  let d = 0;
  for (const a of loads) for (const b of loads) d += Math.abs(a - b);
  const fairness = Math.round(100 * (1 - d / (2 * loads.length ** 2 * mean)));
  return { name, maxLoad: Math.round(Math.max(...loads)), overloaded: loads.filter((l) => l > limit).length, skillGaps: gaps, fairness };
}
function roundRobin(w: Workspace, tasks: Task[]) {
  return tasks.map((t, i) => ({ ...t, assigneeId: w.members[i % w.members.length].id }));
}
function bestSkillOnly(w: Workspace, tasks: Task[]) {
  return tasks.map((t) => {
    const fit = (m: (typeof w.members)[0]) => t.requiredSkills.reduce((s, r) => s + (m.skills.find((x) => x.name.toLowerCase() === r.name.toLowerCase())?.level ?? 0), 0);
    const best = [...w.members].sort((a, b) => fit(b) - fit(a))[0];
    return { ...t, assigneeId: best.id };
  });
}

const cases: [string, Workspace][] = [
  ["Byte Squad (5 students, canteen app)", cloneBlank(studentDemo())],
  ["Nimbus Labs (12-person firm)", cloneBlank(firmDemo())],
  ["Byte Squad, one member has 1 h/week (exams)", cloneBlank(studentDemo(), (w) => { w.members[2].hoursPerWeek = 1; })],
];
for (const [title, w] of cases) {
  const project = w.projects[0];
  const tasks = w.tasks.filter((t) => t.projectId === project.id);
  console.log(`\n${title}: ${tasks.length} tasks, ${w.members.length} people`);
  const rows = [
    score("Split evenly (round-robin)", w, roundRobin(w, tasks)),
    score("Give it to the most skilled", w, bestSkillOnly(w, tasks)),
    score("Loadout engine", w, planProject(w, project, tasks)),
  ];
  console.table(rows);
}
