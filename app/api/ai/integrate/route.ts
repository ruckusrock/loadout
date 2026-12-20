import { aiRoute, InputError } from "@/lib/ai/handler";
import { askAI } from "@/lib/ai/server";
import { IntegrateSchema } from "@/lib/ai/schemas";
import { checkIntegrate } from "@/lib/ai/checks";

export const maxDuration = 120;

type Body = {
  title: string;
  brief: string;
  computedReadiness: number;
  members: string[];
  tasks: { title: string; phase: string; status: string; owner: string; definitionOfDone: string[]; submission: string; link: string }[];
};

const SYSTEM = `You are the integration lead. Everyone's pieces of a project were submitted separately; combine them into one picture for the team lead.
- modules: one per phase, with a short status and what's in it.
- conflicts: places where two submissions disagree or won't fit together (different names for the same thing, mismatched formats, contradicting decisions). Only report conflicts you can point to in the text. Empty list is fine.
- gaps: work that's missing or not done, with a suggested owner chosen ONLY from the given member names.
- readiness: honest 0-100 based on finished work.
Be concrete and brief.`;

export const POST = aiRoute<Body>(async (b) => {
  if (!b?.tasks?.length) throw new InputError("No tasks to combine yet");
  if (b.tasks.length > 40) throw new InputError("Too many tasks to combine at once");
  const prompt = `Project: ${b.title}\nBrief: ${b.brief}\nTeam: ${b.members.join(", ")}\n\nTasks:\n${b.tasks
    .map(
      (t, i) =>
        `${i + 1}. [${t.phase}] ${t.title} (owner: ${t.owner || "unassigned"}, status: ${t.status})\n   Done means: ${t.definitionOfDone.join("; ")}\n   Submission: ${t.submission && t.submission.length > 1500 ? `${t.submission.slice(0, 1500)} [trimmed]` : t.submission || "none"}${t.link ? `\n   Link: ${t.link}` : ""}`,
    )
    .join("\n")}`;
  const { data, ms, model, repaired } = await askAI({ system: SYSTEM, prompt, schema: IntegrateSchema, effort: "medium" });
  const { data: report, checks } = checkIntegrate(data, Math.round(b.computedReadiness ?? 0), b.members ?? []);
  return { data: report, checks: repaired ? ["fixed the AI answer's format (a list came back wrapped in an extra object)", ...checks] : checks, ms, model };
});
