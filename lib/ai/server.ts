import "server-only";
import Groq from "groq-sdk";
import { z } from "zod/v4";

// Server-only: the API key never reaches the browser.
// gpt-oss models are Groq's production models with strict JSON-schema output.
// If the main model hits its rate limit, we try the smaller one before going offline.
const MODELS = [
  process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  process.env.GROQ_FALLBACK_MODEL || "openai/gpt-oss-20b",
].filter((m, i, all) => all.indexOf(m) === i);

let client: Groq | null = null;
const getClient = () => (client ??= new Groq({ apiKey: process.env.GROQ_API_KEY, maxRetries: 0 }));

export class AIUnavailable extends Error {}

// Tiny best-effort rate limit so a public demo link can't burn the quota.
const hits = new Map<string, number[]>();
export function rateLimited(ip: string, perMinute = 10) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > perMinute;
}

/** Strict mode wants a plain JSON schema without the $schema header. */
function jsonSchemaFor(schema: z.ZodType) {
  const { $schema: _drop, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  void _drop;
  return rest;
}

/**
 * Models sometimes wrap a list in an extra object, e.g. {"checklist": {"items": [...]}}.
 * Unwrap any object whose only value is an array so the answer can still be used.
 */
function unwrapLists(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(unwrapLists);
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 1 && Array.isArray(entries[0][1])) return unwrapLists(entries[0][1]);
    return Object.fromEntries(entries.map(([k, v]) => [k, unwrapLists(v)]));
  }
  return value;
}

function parseAnswer<S extends z.ZodType>(schema: S, text: string | null | undefined) {
  let raw: unknown;
  try {
    raw = JSON.parse(text ?? "");
  } catch {
    return null;
  }
  for (const candidate of [raw, unwrapLists(raw)]) {
    const result = schema.safeParse(candidate);
    if (result.success) return { data: result.data as z.infer<S>, repaired: candidate !== raw };
  }
  return null;
}

/** Groq rejects answers that break the schema but sends the attempt back; try to repair it. */
function failedGeneration(error: unknown): string | undefined {
  const body = (error as { error?: { error?: { code?: string; failed_generation?: string } } }).error?.error;
  return body?.code === "json_validate_failed" ? body.failed_generation : undefined;
}

export async function askAI<S extends z.ZodType>(opts: {
  system: string;
  prompt: string;
  schema: S;
  effort: "low" | "medium" | "high";
}): Promise<{ data: z.infer<S>; ms: number; model: string; repaired: boolean }> {
  if (!process.env.GROQ_API_KEY) throw new AIUnavailable("AI isn't connected right now");
  const started = Date.now();
  const schema = jsonSchemaFor(opts.schema);
  let lastProblem = "AI isn't connected right now";

  for (const model of MODELS) {
    // up to 2 tries per model: a bad-format answer gets one retry
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await getClient().chat.completions.create({
          model,
          max_completion_tokens: 6000,
          reasoning_effort: opts.effort,
          messages: [
            { role: "system", content: opts.system },
            { role: "user", content: opts.prompt },
          ],
          response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema } },
        });
        const choice = response.choices[0];
        if (choice?.finish_reason === "length") {
          lastProblem = "AI answer was cut off";
          break;
        }
        const parsed = parseAnswer(opts.schema, choice?.message.content);
        if (parsed) return { ...parsed, ms: Date.now() - started, model: response.model };
        lastProblem = "AI answer didn't match the expected format";
      } catch (error) {
        const attemptText = failedGeneration(error);
        if (attemptText) {
          const parsed = parseAnswer(opts.schema, attemptText);
          if (parsed) return { data: parsed.data, repaired: true, ms: Date.now() - started, model };
          lastProblem = "AI answer didn't match the expected format";
          continue; // retry same model once
        }
        if (error instanceof Groq.AuthenticationError) throw new AIUnavailable("AI key missing or invalid");
        console.error(`AI call failed on ${model}:`, error instanceof Groq.APIError ? error.message : error);
        if (error instanceof Groq.RateLimitError) lastProblem = "AI is busy, try again in a minute";
        else if (error instanceof Groq.APIError) lastProblem = `AI error ${error.status ?? ""}`.trim();
        break; // rate limit / server error: move on to the next model
      }
    }
  }
  throw new AIUnavailable(lastProblem);
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function tooLong(fields: Record<string, string | undefined>, max = 4000) {
  return Object.entries(fields).find(([, v]) => (v ?? "").length > max)?.[0];
}
