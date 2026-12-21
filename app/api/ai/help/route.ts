import { aiRoute, InputError } from "@/lib/ai/handler";
import { askAI, tooLong } from "@/lib/ai/server";
import { HelpSchema } from "@/lib/ai/schemas";
import { checkHelp, type HelpFacts } from "@/lib/ai/help";

export const maxDuration = 60;

const SYSTEM = `You help a teammate who is stuck on a task. Be a calm, practical colleague.
- steps: 2-3 concrete, small things they can try right now, specific to THIS task and what's blocking them. No generic advice like "take a break" or "google it".
- helpers: pick up to 2 teammates from the list who could help, based only on the facts given (role, skills, spare capacity). Never invent people or skills. Spell names exactly as given. Skip people who are over their limit unless they're clearly the best fit.
- message: a short, friendly first-person note to their lead saying what they're stuck on and what they've tried or need. No more than 3 sentences.
- Refer to people by name or "they"; never he/she (don't guess pronouns). Keep it short and warm.`;

export const POST = aiRoute<HelpFacts>(async (b) => {
  if (!b?.task?.trim()) throw new InputError("Pick a task first");
  const long = tooLong({ reason: b.reason, task: b.task, description: b.description }, 1500);
  if (long) throw new InputError(`Your ${long} is too long`);
  const facts: HelpFacts = {
    task: String(b.task).slice(0, 120),
    description: String(b.description ?? "").slice(0, 500),
    reason: String(b.reason ?? "").slice(0, 300),
    limit: Number(b.limit) || 100,
    mates: (b.mates ?? []).slice(0, 20).map((m) => ({ name: String(m.name).slice(0, 40), role: String(m.role ?? "").slice(0, 40), loadPct: typeof m.loadPct === "number" ? m.loadPct : null, skills: (m.skills ?? []).slice(0, 8).map((s) => String(s).slice(0, 24)) })),
  };
  const lines = facts.mates.map((m) => `- ${m.name} (${m.role || "member"}): ${m.loadPct === null ? "load unknown" : `${m.loadPct}% busy (limit ${facts.limit}%)`}; skills: ${m.skills.join(", ") || "-"}`);
  const prompt = `Task: ${facts.task}\nWhat it is: ${facts.description || "(none)"}\nWhat they say is blocking them: ${facts.reason || "(not said)"}\nTeammates:\n${lines.join("\n") || "(none: they work solo)"}`;
  const { data, ms, model, repaired } = await askAI({ system: SYSTEM, prompt, schema: HelpSchema, effort: "low" });
  const { data: out, checks } = checkHelp(data, facts);
  return { data: out, checks: repaired ? ["fixed the AI answer's format", ...checks] : checks, ms, model };
});
