// Practical helpers: due-date countdowns and the lead's "needs you" list.
import { loadPercent } from "./engine";
import type { Workspace } from "./types";
import type { HelpMsg } from "./social/types";

const DAY = 86_400_000;

/** Days until a task's due day (negative = overdue). */
export function daysLeft(projectCreatedAt: number | undefined, dueInDays: number) {
  if (!projectCreatedAt) return null;
  return Math.ceil((projectCreatedAt + dueInDays * DAY - Date.now()) / DAY);
}

export function dueLabel(d: number | null): [string, string] | null {
  if (d === null) return null;
  if (d < 0) return [`overdue ${-d}d`, "bg-pink text-cream"];
  if (d === 0) return ["due today", "bg-orange-100 text-orange-700"];
  if (d <= 3) return [`due in ${d}d`, "bg-amber-100 text-amber-700"];
  return [`${d}d left`, "bg-ink/6 text-ink/55"];
}

export interface Stuck {
  taskId: string;
  username: string;
  reason: string;
  at: number;
  thread?: HelpMsg[];
}

export type Attention = { id: string; emoji: string; text: string; projectId?: string; tab: "projects" | "swaps" | "team"; urgent?: boolean; stuck?: Stuck };

/** Everything that's waiting on the lead, most urgent first. */
export function attention(ws: Workspace, stuck: Stuck[] = []): Attention[] {
  const items: Attention[] = [];
  const name = (id: string | null) => ws.members.find((m) => m.id === id)?.name ?? "someone";
  const projectOf = (id: string) => ws.projects.find((p) => p.id === id);
  for (const s of stuck) {
    const t = ws.tasks.find((x) => x.id === s.taskId);
    if (t && t.status !== "approved") items.push({ id: `stuck-${s.taskId}`, emoji: "🆘", text: `${name(t.assigneeId)} is stuck on “${t.title}”: ${s.reason}`, projectId: t.projectId, tab: "projects", urgent: true, stuck: s });
  }
  for (const t of ws.tasks.filter((x) => x.status === "submitted"))
    items.push({ id: `review-${t.id}`, emoji: "📥", text: `${name(t.assigneeId)} handed in “${t.title}”. review it`, projectId: t.projectId, tab: "projects" });
  for (const t of ws.tasks.filter((x) => x.approved && (x.status === "todo" || x.status === "doing" || x.status === "changes"))) {
    const d = daysLeft(projectOf(t.projectId)?.createdAt, t.dueInDays);
    if (d !== null && d < 0) items.push({ id: `late-${t.id}`, emoji: "⏰", text: `“${t.title}” (${name(t.assigneeId)}) is ${-d}d overdue`, projectId: t.projectId, tab: "projects", urgent: true });
  }
  const pendingPicks = ws.tasks.filter((t) => !t.approved);
  for (const p of ws.projects) {
    const n = pendingPicks.filter((t) => t.projectId === p.id).length;
    if (n) items.push({ id: `picks-${p.id}`, emoji: "✍️", text: `${n} draft pick${n > 1 ? "s" : ""} in “${p.title}” waiting for your OK`, projectId: p.id, tab: "projects" });
  }
  for (const s of ws.swaps.filter((x) => x.status === "open"))
    items.push({ id: `swap-${s.id}`, emoji: "🔁", text: `${name(s.fromId)} wants to hand off “${ws.tasks.find((t) => t.id === s.taskId)?.title ?? "a task"}”`, tab: "swaps" });
  const limit = ws.config.overloadThreshold || 100;
  for (const m of ws.members) {
    const pct = loadPercent(ws, m.id);
    if (pct > limit) items.push({ id: `load-${m.id}`, emoji: "🔥", text: `${m.name} is at ${pct}%. move something off their plate`, tab: "team", urgent: true });
  }
  return items.sort((a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)));
}
