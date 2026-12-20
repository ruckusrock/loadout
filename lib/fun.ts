// Gamification for the member portal, all derived from what's already stored
// (team snapshots + submissions), so nothing extra has to be saved.
import type { MyTeam } from "./social/types";
import { memberIdFor } from "./social/types";

const DAY = 86_400_000;
export const LEVELS = ["rookie", "doer", "shipper", "closer", "machine", "legend", "goat"];

export interface Badge {
  id: string;
  emoji: string;
  name: string;
  how: string;
  unlocked: boolean;
}

export function funStats(username: string, teams: MyTeam[], accountType: "student" | "employee") {
  const me = memberIdFor(username);
  let xp = 0;
  let approved = 0;
  let submitted = 0;
  let clean = false;
  let early = false;
  const days = new Set<string>();
  const approvedIds: string[] = [];
  let kudosReceived = 0;

  for (const team of teams) {
    xp += 15; // joining a team
    const snap = team.snapshot;
    for (const t of snap?.tasks ?? []) {
      if (t.assigneeId !== me) continue;
      const sub = team.submissions.find((s) => s.taskId === t.id);
      xp += (t.kudos?.length ?? 0) * 5;
      kudosReceived += t.kudos?.length ?? 0;
      if (t.status === "approved") {
        xp += 20 + Math.round(t.estimateHours * 2);
        approved++;
        approvedIds.push(t.id);
      } else if (sub) xp += 10;
      if (sub) {
        submitted++;
        days.add(new Date(sub.createdAt).toDateString());
        if (sub.review?.verdict === "ready") {
          xp += 10;
          clean = true;
        }
        const started = snap?.projects.find((p) => p.id === t.projectId)?.createdAt;
        if (started && sub.createdAt <= started + t.dueInDays * DAY) {
          xp += 5;
          early = true;
        }
      }
    }
  }

  // streak: consecutive days with a submission, counting back from today (or yesterday)
  let streak = 0;
  for (let d = days.has(new Date().toDateString()) ? 0 : 1; days.has(new Date(Date.now() - d * DAY).toDateString()); d++) streak++;

  const level = Math.floor(xp / 100);
  const badges: Badge[] = [
    { id: "squad", emoji: "🎟️", name: "in the squad", how: "join a team", unlocked: teams.length > 0 },
    { id: "ship", emoji: "🚀", name: "first ship", how: "submit your first task", unlocked: submitted > 0 },
    { id: "clean", emoji: "✨", name: "clean first try", how: "pass the AI pre-review with no gaps", unlocked: clean },
    { id: "early", emoji: "⏰", name: "early bird", how: "submit before the due day", unlocked: early },
    { id: "closer", emoji: "🏆", name: "closer", how: "get 3 tasks approved", unlocked: approved >= 3 },
    { id: "streak", emoji: "🔥", name: "on a roll", how: "submit 3 days in a row", unlocked: streak >= 3 },
    { id: "kudos", emoji: "🐐", name: "lead's favourite", how: "get 3 kudos from your lead", unlocked: kudosReceived >= 3 },
    ...(accountType === "student"
      ? [{ id: "multi", emoji: "🧩", name: "multi-squad", how: "be in 2+ groups", unlocked: teams.length >= 2 }]
      : []),
  ];

  // the one task to do next: anything sent back first, then the soonest due
  const open = teams.flatMap((team) =>
    (team.snapshot?.tasks ?? [])
      .filter((t) => t.assigneeId === me)
      .filter((t) => t.status === "changes" || ((t.status === "todo" || t.status === "doing") && !team.submissions.some((s) => s.taskId === t.id)))
      .map((task) => ({ team, task })),
  );
  open.sort((a, b) => (a.task.status === "changes" ? -1 : 0) - (b.task.status === "changes" ? -1 : 0) || a.task.dueInDays - b.task.dueInDays);

  // what the squad shipped recently
  const shipped = teams.flatMap((team) =>
    (team.snapshot?.tasks ?? [])
      .filter((t) => t.status === "approved")
      .map((t) => {
        const who = team.snapshot?.members.find((m) => m.id === t.assigneeId);
        return {
          id: t.id,
          team: team.invite.teamName,
          teamId: team.invite.teamId,
          title: t.title,
          who: who?.id === me ? "you" : who?.name ?? "someone",
          emoji: who?.emoji ?? "✨",
          kudos: t.kudos ?? [],
          reactions: team.reactions?.[t.id] ?? {},
        };
      }),
  );

  return {
    xp,
    level: level + 1,
    levelName: LEVELS[Math.min(level, LEVELS.length - 1)],
    progress: xp % 100,
    streak,
    badges,
    approvedIds,
    kudosReceived,
    nextUp: open[0] ?? null,
    shipped: shipped.slice(-6).reverse(),
  };
}

/** Per-team board: how much of their own plate each person has finished (fair, not raw count). */
export function squadBoard(team: MyTeam, username: string) {
  const snap = team.snapshot;
  if (!snap) return [];
  return snap.members
    .map((m) => {
      const mine = snap.tasks.filter((t) => t.assigneeId === m.id);
      const done = mine.filter((t) => t.status === "approved").length;
      return { ...m, total: mine.length, done, pct: mine.length ? Math.round((done / mine.length) * 100) : 0, isMe: m.id === memberIdFor(username) };
    })
    .filter((m) => m.total > 0)
    .sort((a, b) => b.pct - a.pct || b.done - a.done);
}
