// The "I'm stuck" helper: the checks and the offline fallback share these shapes.
import type { HelpOut } from "./schemas";

export type HelpMate = { name: string; role: string; loadPct: number | null; skills: string[] };
export type HelpFacts = { task: string; description: string; reason: string; mates: HelpMate[]; limit: number };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const words = (s: string) => norm(s).split(" ").filter((w) => w.length > 2);

/** Teammates ranked by how well their role/skills match the problem, then by who has the most room. */
export function rankMates(f: HelpFacts) {
  const want = new Set(words(`${f.task} ${f.description} ${f.reason}`));
  return f.mates
    .map((m) => {
      const hit = [...m.skills, m.role].filter((s) => s && words(s).some((w) => want.has(w)));
      const room = m.loadPct === null ? 0 : Math.max(0, f.limit - m.loadPct);
      return { m, hit, score: hit.length * 100 + room };
    })
    .sort((a, b) => b.score - a.score);
}

const first = (n: string) => n.split(" ")[0];

/** Rule-based answer for when the AI isn't reachable, so the panel is never empty. */
export function offlineHelp(f: HelpFacts): HelpOut {
  const ranked = rankMates(f);
  const helpers = ranked.slice(0, 2).map(({ m, hit }) => ({
    name: m.name,
    why: hit.length ? `knows ${hit[0]}` : m.loadPct !== null && m.loadPct < f.limit ? `has some room right now (${m.loadPct}% busy)` : "is on your team and could take a look",
  }));
  const steps = [
    `Write down in one sentence what “${f.task}” needs to look like when it's done, then circle the exact part that's blocking you.`,
    "Try the smallest version of that part for 15 minutes, then note what you tried and what happened.",
    helpers.length ? `Show ${first(helpers[0].name)} what you have so far and ask one specific question.` : "Send your lead what you've tried so far and ask one specific question.",
  ];
  return {
    steps,
    helpers,
    message: `Hi! I'm stuck on “${f.task}”: ${f.reason || "I'm not sure how to move forward"}. I've tried to break it down, but could use a hand or a quick pointer.`,
  };
}

/** Keeps only real teammates, trims lengths, and makes sure nothing is empty. */
export function checkHelp(o: HelpOut, f: HelpFacts) {
  const checks: string[] = [];
  const known = new Map(f.mates.map((m) => [norm(m.name), m.name]));
  const seen = new Set<string>();
  const helpers = o.helpers.flatMap((h) => {
    const real = known.get(norm(h.name));
    if (!real) {
      checks.push(`Dropped "${h.name}": not on the team (AI made them up)`);
      return [];
    }
    if (seen.has(real)) return [];
    seen.add(real);
    return [{ name: real, why: h.why.trim() }];
  });
  const steps = o.steps.map((s) => s.trim()).filter(Boolean).slice(0, 3);
  if (o.steps.length > 3) checks.push(`Trimmed ${o.steps.length} steps to 3`);
  const fallback = offlineHelp(f);
  if (!steps.length) checks.push("AI gave no steps; used the offline tips");
  return {
    data: { steps: steps.length ? steps : fallback.steps, helpers: helpers.slice(0, 2), message: o.message.trim() || fallback.message },
    checks,
  };
}
