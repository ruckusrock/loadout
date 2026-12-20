import { aiRoute, InputError } from "@/lib/ai/handler";
import { askAI, tooLong } from "@/lib/ai/server";
import { BreakdownSchema } from "@/lib/ai/schemas";
import { checkBreakdown } from "@/lib/ai/checks";

export const maxDuration = 120;

type Body = {
  title: string;
  brief: string;
  deadlineDays: number;
  mode: "student" | "firm";
  phases: string[];
  skillLibrary: string[];
  vocabulary: { task: string };
  team: { name: string; role: string; skills: { name: string; level: number }[]; hoursPerWeek: number }[];
};

const SYSTEM = `You break a project into a plan a real team can execute. You do NOT assign people: a separate engine matches tasks to people using your skill tags and hour estimates, so those must be honest.
Rules:
- 6 to 12 tasks, each something one person can own, ordered by phase.
- Use the given phases and, where possible, skill names from the given skill library (exact spelling). Levels: 1 = beginner, 3 = comfortable, 5 = expert. Ask for the lowest level that would do the job well.
- Hour estimates must fit the team's real available hours before the deadline. Students have only a few hours a week.
- dependsOn uses other task keys; only add a dependency when the work truly can't start earlier.
- Definition of done: 2 to 4 concrete, checkable items (no "works well").
- List assumptions you made where the brief was vague.`;

export const POST = aiRoute<Body>(async (b) => {
  if (!b?.brief?.trim() || !b?.title?.trim()) throw new InputError("Give the project a title and a short brief");
  const long = tooLong({ title: b.title, brief: b.brief });
  if (long) throw new InputError(`The ${long} is too long (max 4000 characters)`);
  const deadline = Math.min(365, Math.max(1, Math.round(b.deadlineDays || 14)));
  const teamHours = (b.team ?? []).reduce((s, m) => s + (m.hoursPerWeek || 0), 0);
  const prompt = `Team type: ${b.mode === "firm" ? "firm" : "student project team"} (they call work items "${b.vocabulary?.task ?? "task"}")
Project: ${b.title}
Brief: ${b.brief}
Deadline: ${deadline} days from now
Phases: ${(b.phases ?? []).join(", ")}
Skill library: ${(b.skillLibrary ?? []).join(", ")}
Team (${b.team?.length ?? 0} people, ~${teamHours} hours/week combined):
${(b.team ?? []).map((m) => `- ${m.role}: ${m.skills.map((s) => `${s.name} ${s.level}/5`).join(", ")}; ${m.hoursPerWeek}h/week`).join("\n")}`;
  const { data, ms, model, repaired } = await askAI({ system: SYSTEM, prompt, schema: BreakdownSchema, effort: "medium" });
  const { data: plan, checks } = checkBreakdown(data, b.skillLibrary ?? [], b.phases ?? [], deadline);
  return { data: plan, checks: repaired ? ["fixed the AI answer's format (a list came back wrapped in an extra object)", ...checks] : checks, ms, model };
});
