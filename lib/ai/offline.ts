// Offline fallbacks: used when the AI is unreachable (no key, outage, rate limit)
// so the demo never dead-ends. Simpler, rule-based, and labelled as offline in the UI.

import type { BreakdownOut, IntegrateOut, ReviewOut, SetupOut } from "./schemas";
import type { Workspace } from "../types";
import { isLeadStep, LEAD_STEP_NOTE } from "./checks";

const has = (lib: string[], ...names: string[]) =>
  names.map((n) => lib.find((s) => s.toLowerCase().includes(n.toLowerCase()))).filter(Boolean) as string[];

export function offlineSetup(mode: "student" | "firm", industry = "", whatWeDo = ""): SetupOut {
  const text = `${industry} ${whatWeDo}`.toLowerCase();
  if (mode === "student") {
    return {
      summary: "Set up for a student team: simple phases and exam-aware hours (offline template).",
      vocabulary: { project: "Project", task: "Task", member: "Teammate", admin: "Team lead" },
      phases: ["Plan", "Design", "Build", "Test", "Present"],
      skillLibrary: ["Research", "UI/UX", "Figma", "React", "Node", "Database", "Testing", "Docs", "Presentation", "Python"],
      workflowStages: ["To do", "Doing", "Submitted", "Approved"],
      overloadThreshold: 100,
      tips: ["Offline template: connect AI for a tailored setup."],
    };
  }
  if (/(market|agency|brand|content|social|advert)/.test(text)) {
    return {
      summary: "Tuned for a creative / marketing agency (offline template).",
      vocabulary: { project: "Campaign", task: "Deliverable", member: "Creative", admin: "Account lead" },
      phases: ["Brief", "Strategy", "Copy", "Design", "Client review", "Launch"],
      skillLibrary: ["Strategy", "Copywriting", "SEO", "Branding", "Design", "Video", "Social media", "Analytics", "Client comms"],
      workflowStages: ["Backlog", "In progress", "Internal review", "Client approval", "Live"],
      overloadThreshold: 110,
      tips: ["Added a client approval stage.", "Offline template: connect AI for a tailored setup."],
    };
  }
  return {
    summary: "Tuned for a software / IT team (offline template).",
    vocabulary: { project: "Client project", task: "Ticket", member: "Engineer", admin: "Delivery lead" },
    phases: ["Discovery", "UI/UX", "Frontend", "Backend", "QA", "Deploy"],
    skillLibrary: ["React", "Node", "PostgreSQL", "UI/UX", "Figma", "QA Automation", "DevOps", "Security", "Tech Writing"],
    workflowStages: ["Backlog", "In sprint", "Code review", "Done"],
    overloadThreshold: 110,
    tips: ["Added a code review stage.", "Offline template: connect AI for a tailored setup."],
  };
}

const PHASE_SKILLS: [RegExp, string[]][] = [
  [/plan|discover|brief|research|strategy/i, ["Research", "Tech Writing", "Strategy", "Docs"]],
  [/design|ui|ux/i, ["UI/UX", "Figma", "Design"]],
  [/front|build/i, ["React", "Frontend"]],
  [/back|api|data/i, ["Node", "Database", "PostgreSQL"]],
  [/test|qa/i, ["Testing", "QA Automation"]],
  [/deploy|launch|release/i, ["DevOps", "Social media"]],
  [/present|pitch|review/i, ["Presentation", "Docs", "Client comms"]],
  [/copy|content/i, ["Copywriting"]],
];

export function offlineBreakdown(title: string, brief: string, deadlineDays: number, phases: string[], lib: string[], teamHoursPerWeek: number): BreakdownOut {
  const budget = Math.max(6, teamHoursPerWeek * (deadlineDays / 7) * 0.7);
  const per = Math.max(2, Math.round(budget / Math.max(1, phases.length * 1.5)));
  const tasks: BreakdownOut["tasks"] = [];
  let prev: string | null = null;
  phases.forEach((phase, i) => {
    const skills = (PHASE_SKILLS.find(([re]) => re.test(phase))?.[1] ?? []).flatMap((s) => has(lib, s));
    const skill = skills[0] ?? lib[i % Math.max(1, lib.length)] ?? "General";
    const key = `t${tasks.length + 1}`;
    tasks.push({
      key,
      phase,
      title: `${phase}: core work for ${title}`.slice(0, 60),
      description: `Do the ${phase.toLowerCase()} work the brief needs: ${brief.slice(0, 90)}${brief.length > 90 ? "…" : ""}`,
      requiredSkills: [{ name: skill, level: 3 }],
      estimateHours: per,
      dependsOn: prev ? [prev] : [],
      definitionOfDone: [`${phase} output shared with the team`, "Checked against the brief", "Reviewed by the lead"],
    });
    if (i % 2 === 1 && skills[1]) {
      tasks.push({
        key: `t${tasks.length + 1}`,
        phase,
        title: `${phase}: second piece`,
        description: `Supporting ${phase.toLowerCase()} work that can run in parallel.`,
        requiredSkills: [{ name: skills[1], level: 2 }],
        estimateHours: Math.max(2, Math.round(per / 2)),
        dependsOn: prev ? [prev] : [],
        definitionOfDone: ["Output shared", "Reviewed by the lead"],
      });
    }
    prev = key;
  });
  return { tasks, assumptions: ["Offline planner used generic tasks per phase. Connect AI for a real breakdown."] };
}

export function offlineReview(dod: string[], content: string, link: string): ReviewOut {
  const text = `${content} ${link}`.toLowerCase();
  const words = (s: string) => s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
  const checklist = dod.map((item) => {
    if (isLeadStep(item)) return { item, met: true, note: LEAD_STEP_NOTE };
    const hit = words(item).some((w) => text.includes(w));
    return { item, met: hit, note: hit ? "mentioned" : "not mentioned in your note" };
  });
  const ready = checklist.every((c) => c.met);
  return {
    verdict: ready ? "ready" : "needs_work",
    summary: ready ? "Looks complete on a quick keyword check." : "Quick keyword check: a couple of items aren't mentioned.",
    checklist,
  };
}

export function offlineIntegrate(w: Workspace, projectId: string): IntegrateOut {
  const tasks = w.tasks.filter((t) => t.projectId === projectId);
  const total = tasks.reduce((s, t) => s + t.estimateHours, 0) || 1;
  const done = tasks.filter((t) => t.status === "approved").reduce((s, t) => s + t.estimateHours, 0);
  const phases = [...new Set(tasks.map((t) => t.phase))];
  const name = (id: string | null) => w.members.find((m) => m.id === id)?.name ?? "";
  return {
    readiness: Math.round((done / total) * 100),
    summary: "Offline summary based on task status. Connect AI to detect conflicts between submissions.",
    modules: phases.map((p) => {
      const ts = tasks.filter((t) => t.phase === p);
      const ok = ts.filter((t) => t.status === "approved").length;
      return { phase: p, status: ok === ts.length ? "done" : ok ? "in progress" : "not started", notes: `${ok}/${ts.length} tasks approved` };
    }),
    conflicts: [],
    gaps: tasks
      .filter((t) => t.status !== "approved")
      .map((t) => ({ task: t.title, issue: t.status === "submitted" ? "waiting for your review" : t.status === "changes" ? "changes requested" : "not submitted yet", suggestedOwner: name(t.assigneeId) })),
  };
}
