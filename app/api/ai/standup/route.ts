import { aiRoute, InputError } from "@/lib/ai/handler";
import { askAI } from "@/lib/ai/server";
import { StandupSchema } from "@/lib/ai/schemas";
import { checkStandup } from "@/lib/ai/checks";

export const maxDuration = 60;

type Person = { name: string; role: string; loadPct: number; doing: string[]; overdue: string[]; waitingReview: string[]; doneThisWeek: number; stuck: string[]; learning: string[] };
type Body = { team: string; limit: number; people: Person[] };

const SYSTEM = `You run a 30-second daily standup for a team lead. You get facts per person; turn them into a quick read.
- Use ONLY the facts given. Never invent tasks, numbers or people.
- status, checked in this order: "overloaded" if load is over the limit; else "behind" if anything is overdue or they're stuck; else "ahead" if they finished anything in the last 7 days; else "idle" if nothing in progress and load under 30%; else "on_track".
- nudge: warm, specific, sounds like a supportive human lead, never guilt-tripping. Mention their actual task by name.
- focus: concrete actions for the lead, most urgent first. Priority: unblock stuck people > review work listed under "waiting for lead review" > rebalance overloaded people > chase overdue work > give idle people something. Only say "review" for items actually waiting for review. If nothing is urgent, suggest checking in or sending kudos.
- Refer to people by name or "they"/"them"; never he/she/him/her (don't guess pronouns from a name). Spell names exactly as given. Don't invent new tasks: for people with room, suggest they pick up something or pair with a teammate.
- Keep everything short. Lowercase-casual tone is fine.`;

export const POST = aiRoute<Body>(async (b) => {
  const people = (b?.people ?? []).slice(0, 25);
  if (!people.length) throw new InputError("Add people to your team first");
  const lines = people.map(
    (p) =>
      `- ${p.name} (${p.role || "member"}): load ${p.loadPct}% (limit ${b.limit}%); doing: ${p.doing.join(", ") || "nothing"}; overdue: ${p.overdue.join(", ") || "none"}; waiting for lead review: ${p.waitingReview.join(", ") || "none"}; finished in last 7 days: ${p.doneThisWeek}; stuck on: ${p.stuck.join(" | ") || "nothing"}; learning: ${p.learning.join(", ") || "-"}`,
  );
  const prompt = `Team: ${String(b.team).slice(0, 60)}\nToday's facts:\n${lines.join("\n").slice(0, 7000)}`;
  const { data, ms, model, repaired } = await askAI({ system: SYSTEM, prompt, schema: StandupSchema, effort: "low" });
  const { data: out, checks } = checkStandup(data, people, b.limit || 100);
  return { data: out, checks: repaired ? ["fixed the AI answer's format", ...checks] : checks, ms, model };
});
