// Guardrails that run on every AI answer before the app trusts it.
// Each fix is recorded in `checks` and shown in the UI ("AI checks"),
// so the log can show exactly where the model needed correcting.

import type { BreakdownOut, IntegrateOut, ReviewOut, SetupOut } from "./schemas";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));
const norm = (s: string) => s.trim().toLowerCase();

export function checkSetup(o: SetupOut) {
  const checks: string[] = [];
  const t = clamp(o.overloadThreshold, 80, 150);
  if (t !== o.overloadThreshold) checks.push(`Overload limit ${o.overloadThreshold}% was unrealistic, set to ${t}%`);
  let phases = [...new Set(o.phases.map((p) => p.trim()).filter(Boolean))];
  if (phases.length < 3) {
    checks.push("Too few phases, padded with defaults");
    phases = [...phases, "Plan", "Build", "Review"].slice(0, 4);
  }
  if (phases.length > 8) {
    checks.push(`Trimmed ${phases.length} phases to 8`);
    phases = phases.slice(0, 8);
  }
  const skills = [...new Set(o.skillLibrary.map((s) => s.trim()).filter(Boolean))].slice(0, 16);
  return { data: { ...o, overloadThreshold: t, phases, skillLibrary: skills }, checks };
}

export function checkBreakdown(o: BreakdownOut, skillLibrary: string[], phases: string[], deadlineDays: number) {
  const checks: string[] = [];
  let tasks = o.tasks.slice(0, 16);
  if (o.tasks.length > 16) checks.push(`Cut ${o.tasks.length} tasks down to 16`);

  // unique keys
  const seen = new Set<string>();
  tasks = tasks.map((t, i) => {
    let key = t.key?.trim() || `t${i + 1}`;
    if (seen.has(key)) {
      checks.push(`Duplicate task id "${key}" renamed`);
      key = `${key}_${i}`;
    }
    seen.add(key);
    return { ...t, key };
  });
  const keys = new Set(tasks.map((t) => t.key));
  const lib = new Map(skillLibrary.map((s) => [norm(s), s]));
  const phaseSet = new Map(phases.map((p) => [norm(p), p]));
  const maxHours = Math.max(8, Math.round((deadlineDays / 7) * 12));

  tasks = tasks.map((t) => {
    const hours = clamp(t.estimateHours, 1, maxHours);
    if (hours !== Math.round(t.estimateHours)) checks.push(`"${t.title}": ${t.estimateHours}h estimate adjusted to ${hours}h`);

    const skills = t.requiredSkills.map((s) => {
      const level = clamp(s.level, 1, 5);
      if (level !== s.level) checks.push(`"${t.title}": skill level ${s.level} fixed to ${level}`);
      const known = lib.get(norm(s.name));
      if (!known) checks.push(`"${t.title}": new skill "${s.name}" not in the team's library`);
      return { name: known ?? s.name.trim(), level };
    });

    const deps = t.dependsOn.filter((d) => {
      const ok = keys.has(d) && d !== t.key;
      if (!ok) checks.push(`"${t.title}": removed broken dependency "${d}"`);
      return ok;
    });

    let dod = t.definitionOfDone.filter((x) => x.trim()).slice(0, 5);
    if (dod.length < 2) {
      checks.push(`"${t.title}": definition of done was too thin, added a review step`);
      dod = [...dod, "Reviewed by the team lead"].slice(0, 3);
    }
    const phase = phaseSet.get(norm(t.phase)) ?? t.phase;
    return { ...t, estimateHours: hours, requiredSkills: skills, dependsOn: deps, definitionOfDone: dod, phase };
  });

  // break dependency cycles
  const byKey = new Map(tasks.map((t) => [t.key, t]));
  const state = new Map<string, 0 | 1 | 2>();
  const visit = (k: string) => {
    state.set(k, 1);
    const t = byKey.get(k)!;
    t.dependsOn = t.dependsOn.filter((d) => {
      if (state.get(d) === 1) {
        checks.push(`Removed a circular dependency between "${t.title}" and "${byKey.get(d)?.title}"`);
        return false;
      }
      if (!state.get(d)) visit(d);
      return true;
    });
    state.set(k, 2);
  };
  tasks.forEach((t) => !state.get(t.key) && visit(t.key));

  if (tasks.length < 3) checks.push("Very few tasks came back: consider adding detail to the brief");
  return { data: { ...o, tasks }, checks };
}

/** A done-item the lead does (e.g. "Reviewed by the lead"), not something the member can show in their note. */
export const isLeadStep = (item: string) =>
  /\b(lead|manager|teacher)\b/i.test(item) && /\b(review|approv|sign|check)/i.test(item);
export const LEAD_STEP_NOTE = "your lead checks this after you hand in";

export function checkReview(o: ReviewOut, dod: string[]) {
  const checks: string[] = [];
  const checklist = dod.map((item, i) => {
    if (isLeadStep(item)) return { item, met: true, note: LEAD_STEP_NOTE };
    const hit =
      o.checklist.find((c) => norm(c.item) === norm(item)) ??
      o.checklist.find((c) => norm(c.item).includes(norm(item).slice(0, 12))) ??
      o.checklist[i];
    if (!hit) {
      checks.push(`AI skipped "${item}", marked as not met`);
      return { item, met: false, note: "not assessed" };
    }
    return { item, met: !!hit.met, note: hit.note };
  });
  let verdict = o.verdict;
  // If the AI only held back because of a lead-side step, the member's part is done.
  const aiUnmet = o.checklist.filter((c) => !c.met);
  if (verdict === "needs_work" && checklist.every((c) => c.met) && aiUnmet.length > 0 && aiUnmet.every((c) => isLeadStep(c.item))) {
    checks.push("AI only flagged the lead's own review step: verdict changed to ready");
    verdict = "ready";
  }
  if (verdict === "ready" && checklist.some((c) => !c.met)) {
    checks.push("AI said ready but a checklist item is unmet: verdict changed to needs work");
    verdict = "needs_work";
  }
  return { data: { ...o, checklist, verdict }, checks };
}

export function checkIntegrate(o: IntegrateOut, computedReadiness: number, memberNames: string[]) {
  const checks: string[] = [];
  let readiness = clamp(o.readiness, 0, 100);
  if (Math.abs(readiness - computedReadiness) > 25) {
    checks.push(`AI readiness ${readiness}% didn't match task progress (${computedReadiness}%): averaged`);
    readiness = Math.round((readiness + computedReadiness) / 2);
  }
  const names = new Map(memberNames.map((n) => [norm(n), n]));
  const gaps = o.gaps.map((g) => {
    const owner = names.get(norm(g.suggestedOwner));
    if (g.suggestedOwner && !owner) checks.push(`Suggested owner "${g.suggestedOwner}" isn't on the team: cleared`);
    return { ...g, suggestedOwner: owner ?? "" };
  });
  return { data: { ...o, readiness, gaps }, checks };
}

/** Standup: drop people the model invented, add anyone it skipped, cap the lists. */
type StandupFacts = { name: string; loadPct: number; doing: string[]; overdue: string[]; doneThisWeek: number; stuck: string[] };
/** Status is a rule, not an opinion: worked out here from the facts, the AI only writes the words. */
export function standupStatus(p: StandupFacts, limit: number): import("./schemas").StandupOut["people"][number]["status"] {
  return p.loadPct > limit ? "overloaded" : p.overdue.length || p.stuck.length ? "behind" : p.doneThisWeek > 0 ? "ahead" : !p.doing.length && p.loadPct < 30 ? "idle" : "on_track";
}

export function checkStandup(o: import("./schemas").StandupOut, facts: StandupFacts[], limit: number) {
  const checks: string[] = [];
  const names = facts.map((f) => f.name);
  const known = new Map(names.map((n) => [norm(n), n]));
  const seen = new Set<string>();
  const people = o.people.flatMap((p) => {
    const real = known.get(norm(p.name));
    if (!real) {
      checks.push(`Dropped "${p.name}": not on the team (AI made them up)`);
      return [];
    }
    if (seen.has(real)) return [];
    seen.add(real);
    const status = standupStatus(facts.find((f) => f.name === real)!, limit);
    if (status !== p.status) checks.push(`${real}: AI said "${p.status}", facts say "${status}"; corrected`);
    return [{ ...p, name: real, status }];
  });
  const missing = names.filter((n) => !seen.has(n));
  if (missing.length) checks.push(`AI skipped ${missing.join(", ")}; added them`);
  for (const n of missing) people.push({ name: n, status: standupStatus(facts.find((f) => f.name === n)!, limit), note: "no update from the AI", nudge: `Hey ${n}, how's it going? Anything I can help with?` });
  if (o.focus.length > 3) checks.push(`Trimmed ${o.focus.length} focus items to 3`);
  return { data: { ...o, people, focus: o.focus.slice(0, 3), risks: o.risks.slice(0, 3) }, checks };
}
