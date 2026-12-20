import { aiRoute, InputError } from "@/lib/ai/handler";
import { askAI, tooLong } from "@/lib/ai/server";
import { ReviewSchema } from "@/lib/ai/schemas";
import { checkReview } from "@/lib/ai/checks";

export const maxDuration = 60;

type Body = { title: string; description: string; definitionOfDone: string[]; content: string; link: string };

const SYSTEM = `You pre-review a teammate's submission before their lead sees it, against the task's definition of done.
- Judge only what the submission text and link description actually show. If something isn't mentioned, it is not met; say what's missing in a few words.
- Never invent details that aren't in the submission.
- One checklist entry per definition-of-done item, same wording, same order.
- verdict is "ready" only if every item is met.
- Tone: friendly, short, like a helpful teammate. No lecturing.`;

export const POST = aiRoute<Body>(async (b) => {
  if (!b?.content?.trim() && !b?.link?.trim()) throw new InputError("Add a note or a link about what you did");
  const long = tooLong({ content: b.content, link: b.link }, 6000);
  if (long) throw new InputError(`Your ${long} is too long (max 6000 characters)`);
  const dod = (b.definitionOfDone ?? []).slice(0, 6);
  const prompt = `Task: ${b.title}\nWhat it is: ${b.description}\nDefinition of done:\n${dod.map((d, i) => `${i + 1}. ${d}`).join("\n")}\n\nSubmission note:\n${b.content || "(none)"}\nLink: ${b.link || "(none)"}`;
  const { data, ms, model, repaired } = await askAI({ system: SYSTEM, prompt, schema: ReviewSchema, effort: "low" });
  const { data: review, checks } = checkReview(data, dod);
  return { data: review, checks: repaired ? ["fixed the AI answer's format (a list came back wrapped in an extra object)", ...checks] : checks, ms, model };
});
