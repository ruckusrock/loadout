import { z } from "zod/v4";

// Shapes the AI must return. Strict JSON-schema mode makes the model follow these exactly;
// lib/ai/checks.ts then sanity-checks the *content* (numbers, links, coverage).

export const SetupSchema = z.object({
  summary: z.string().describe("One sentence: how the workspace was tuned and why"),
  vocabulary: z.object({
    project: z.string(),
    task: z.string(),
    member: z.string(),
    admin: z.string(),
  }),
  phases: z.array(z.string()).describe("4-7 ordered phases a typical project goes through"),
  skillLibrary: z.array(z.string()).describe("8-14 short skill names relevant to this team"),
  workflowStages: z.array(z.string()).describe("4-6 statuses a task moves through"),
  overloadThreshold: z.number().describe("Percent of available hours that counts as overloaded, usually 100-120"),
  tips: z.array(z.string()).describe("2-4 short notes on what was adapted"),
});

export const BreakdownSchema = z.object({
  tasks: z.array(
    z.object({
      key: z.string().describe("Short unique id like t1, t2"),
      phase: z.string(),
      title: z.string().describe("Max 8 words, starts with a verb"),
      description: z.string().describe("One or two plain sentences"),
      requiredSkills: z.array(z.object({ name: z.string(), level: z.number().describe("1-5") })),
      estimateHours: z.number(),
      dependsOn: z.array(z.string()).describe("keys of tasks that must finish first"),
      definitionOfDone: z.array(z.string()).describe("2-4 checkable items"),
    }),
  ),
  assumptions: z.array(z.string()).describe("Things you assumed because the brief didn't say"),
});

export const ReviewSchema = z.object({
  verdict: z.enum(["ready", "needs_work"]),
  summary: z.string().describe("One friendly sentence for the teammate"),
  checklist: z
    .array(z.object({ item: z.string(), met: z.boolean(), note: z.string() }))
    .describe("A plain JSON array with one entry per 'done means' item"),
});

export const IntegrateSchema = z.object({
  readiness: z.number().describe("0-100"),
  summary: z.string(),
  modules: z.array(z.object({ phase: z.string(), status: z.string(), notes: z.string() })),
  conflicts: z.array(z.object({ between: z.string(), issue: z.string(), fix: z.string() })),
  gaps: z.array(z.object({ task: z.string(), issue: z.string(), suggestedOwner: z.string() })),
});

export type SetupOut = z.infer<typeof SetupSchema>;
export type BreakdownOut = z.infer<typeof BreakdownSchema>;
export type ReviewOut = z.infer<typeof ReviewSchema>;
export type IntegrateOut = z.infer<typeof IntegrateSchema>;

export const StandupSchema = z.object({
  headline: z.string().describe("One short, upbeat sentence on how the team is doing today"),
  people: z
    .array(
      z.object({
        name: z.string().describe("Exactly as written in the team list"),
        status: z.enum(["ahead", "on_track", "behind", "overloaded", "idle"]),
        note: z.string().describe("Under 15 words, based only on the facts given"),
        nudge: z.string().describe("A friendly 1-2 sentence message the lead could send this person"),
      }),
    )
    .describe("A plain JSON array, one entry per team member"),
  focus: z.array(z.string()).describe("The lead's top 3 actions today, most important first"),
  risks: z.array(z.string()).describe("Up to 3 risks to the deadlines; empty if none"),
});
export type StandupOut = z.infer<typeof StandupSchema>;

export const HelpSchema = z.object({
  steps: z.array(z.string()).describe("2-3 concrete, small next steps the person can try right now, each one sentence starting with a verb"),
  helpers: z
    .array(z.object({ name: z.string().describe("Exactly as written in the teammate list"), why: z.string().describe("Under 14 words: why they could help, based only on the facts given") }))
    .describe("Up to 2 teammates who could help, best first; empty if nobody fits"),
  message: z.string().describe("A short, friendly message the person could send their lead, in the first person"),
});
export type HelpOut = z.infer<typeof HelpSchema>;
