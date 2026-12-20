// Team-level fun for the lead's side, all worked out from the workspace (nothing extra stored).
import type { Member, Project, Workspace } from "./types";

const DAY = 86_400_000;
export const SQUAD_LEVELS = ["fresh squad", "warming up", "in sync", "well-oiled", "unstoppable", "legendary"];

export const taskXP = (hours: number) => 20 + Math.round(hours * 2);

/** Squad XP: every approved task + every submission + kudos. */
export function squadStats(ws: Workspace) {
  const approved = ws.tasks.filter((t) => t.status === "approved");
  const xp =
    approved.reduce((s, t) => s + taskXP(t.estimateHours), 0) +
    ws.submissions.length * 10 +
    ws.tasks.reduce((s, t) => s + (t.kudos?.length ?? 0) * 5, 0);
  const level = Math.floor(xp / 250);
  return { xp, level: level + 1, name: SQUAD_LEVELS[Math.min(level, SQUAD_LEVELS.length - 1)], progress: Math.round(((xp % 250) / 250) * 100), toNext: 250 - (xp % 250) };
}

export interface Award {
  id: string;
  emoji: string;
  title: string;
  why: string;
  member: Member;
  count: number;
}

/** Hall of fame: one winner per award, only when someone actually earned it. */
export function awards(ws: Workspace): Award[] {
  const people = ws.members;
  const projectOf = (id: string) => ws.projects.find((p) => p.id === id);
  const tally = (score: (m: Member) => number) =>
    people.map((m) => ({ m, n: score(m) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0];

  const defs: [string, string, string, (m: Member) => number, (n: number) => string][] = [
    ["shipped", "🔥", "most shipped", (m) => ws.tasks.filter((t) => t.assigneeId === m.id && t.status === "approved").length, (n) => `${n} task${n > 1 ? "s" : ""} approved`],
    [
      "speed",
      "⚡",
      "speedrunner",
      (m) =>
        ws.submissions.filter((s) => {
          if (s.memberId !== m.id) return false;
          const t = ws.tasks.find((x) => x.id === s.taskId);
          const p = t && projectOf(t.projectId);
          return Boolean(t && p && s.createdAt <= p.createdAt + t.dueInDays * DAY);
        }).length,
      (n) => `${n} handed in before the due day`,
    ],
    ["clean", "✨", "clean first try", (m) => ws.submissions.filter((s) => s.memberId === m.id && s.review?.verdict === "ready").length, (n) => `${n} passed the AI check with no gaps`],
    [
      "grower",
      "🌱",
      "grower",
      (m) => ws.tasks.filter((t) => t.assigneeId === m.id && t.status === "approved" && t.suggestions.find((s) => s.memberId === m.id)?.stretch).length,
      (n) => `${n} stretch task${n > 1 ? "s" : ""} done while learning`,
    ],
    ["helper", "🤝", "team player", (m) => ws.swaps.filter((s) => s.status === "done" && s.toId === m.id).length, (n) => `took over ${n} task${n > 1 ? "s" : ""} for a teammate`],
    ["loved", "🐐", "fan favourite", (m) => ws.tasks.filter((t) => t.assigneeId === m.id).reduce((s, t) => s + (t.kudos?.length ?? 0), 0), (n) => `${n} kudos from the lead`],
  ];
  return defs.flatMap(([id, emoji, title, score, why]) => {
    const win = tally(score);
    return win ? [{ id, emoji, title, why: why(win.n), member: win.m, count: win.n }] : [];
  });
}

const BOSSES = ["🐉", "👾", "🦖", "🐙", "🤖", "👹", "🦑", "🦂"];
const BOSS_NAMES = ["the deadline dragon", "scope creep", "the bug beast", "the inbox kraken", "crunch-bot 3000", "the last-minute monster", "the revision squid", "the blocker"];

/** Each project is a boss: HP = total estimated hours, approved work deals damage. */
export function bossOf(ws: Workspace, project: Project) {
  const tasks = ws.tasks.filter((t) => t.projectId === project.id);
  const max = Math.max(1, tasks.reduce((s, t) => s + t.estimateHours, 0));
  const dealt = tasks.filter((t) => t.status === "approved").reduce((s, t) => s + t.estimateHours, 0);
  const hash = [...project.id].reduce((s, c) => s + c.charCodeAt(0), 0);
  const top = ws.members
    .map((m) => ({ m, d: tasks.filter((t) => t.assigneeId === m.id && t.status === "approved").reduce((s, t) => s + t.estimateHours, 0) }))
    .filter((x) => x.d > 0)
    .sort((a, b) => b.d - a.d)
    .slice(0, 3);
  return { emoji: BOSSES[hash % BOSSES.length], name: BOSS_NAMES[hash % BOSS_NAMES.length], max, hp: Math.max(0, max - dealt), defeated: tasks.length > 0 && dealt >= max, top };
}
