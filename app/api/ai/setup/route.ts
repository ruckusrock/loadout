import { aiRoute, InputError } from "@/lib/ai/handler";
import { askAI, tooLong } from "@/lib/ai/server";
import { SetupSchema } from "@/lib/ai/schemas";
import { checkSetup } from "@/lib/ai/checks";

export const maxDuration = 60;

type Body = { mode: "student" | "firm"; profile: Record<string, string | number> };

const SYSTEM = `You configure a workload-planning app for a team. Read the team's profile and tune the workspace to how that kind of team actually works.
- Phases: the real stages their projects go through, in order.
- Skill library: short skill names their people would rate themselves on.
- Vocabulary: the words this team uses (a software studio says "ticket" and "sprint", a student team says "task").
- Workflow stages: add review/approval stages only if the profile implies them.
- Overload threshold: respect any stated policy; otherwise 100 for students, 110 for firms.
Keep words short and plain.`;

export const POST = aiRoute<Body>(async ({ mode, profile }) => {
  const flat = Object.fromEntries(Object.entries(profile ?? {}).map(([k, v]) => [k, String(v)]));
  const long = tooLong(flat, 2000);
  if (long) throw new InputError(`"${long}" is too long (max 2000 characters)`);
  const { data, ms, model, repaired } = await askAI({
    system: SYSTEM,
    prompt: `Team type: ${mode === "firm" ? "a firm / organisation" : "a student project team"}\nProfile:\n${JSON.stringify(flat, null, 2)}`,
    schema: SetupSchema,
    effort: "low",
  });
  const { data: config, checks } = checkSetup(data);
  return { data: config, checks: repaired ? ["fixed the AI answer's format (a list came back wrapped in an extra object)", ...checks] : checks, ms, model };
});
