import "server-only";
import { z } from "zod/v4";

// Server-only: the API key never reaches the browser.
// In-product AI runs on Google AI Studio (Gemini) through its REST API, so no extra package is needed.
// If the main model is busy or rate-limited, we try the lighter one before going offline.
// Gemini 2.5 models only serve keys that used them before, so new AI Studio keys get a 404 there.
export const MODELS = [
  process.env.GEMINI_MODEL || "gemini-3.8-flash",
  process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite",
].filter((m, i, all) => all.indexOf(m) === i);

const API = "https://generativelanguage.googleapis.com/v1beta/models";
// Trim spaces, line breaks and wrapping quotes that sneak in when a key is pasted into a dashboard.
export const aiKey = () =>
  (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim().replace(/^["']+|["']+$/g, "").trim();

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

/** Gemini wants a plain JSON schema without the $schema header. */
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

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; message?: string; status?: string };
};

async function callGemini(model: string, body: unknown, timeoutMs: number) {
  const res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": aiKey() },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = (await res.json().catch(() => ({}))) as GeminiResponse;
  return { status: res.status, json };
}

export async function askAI<S extends z.ZodType>(opts: {
  system: string;
  prompt: string;
  schema: S;
  effort: "low" | "medium" | "high";
}): Promise<{ data: z.infer<S>; ms: number; model: string; repaired: boolean }> {
  if (!aiKey()) throw new AIUnavailable("AI isn't connected right now");
  const started = Date.now();
  const schema = jsonSchemaFor(opts.schema);
  let lastProblem = "AI isn't connected right now";

  // Netlify stops a function after about 30 s, so the main model gets ~17 s and the lighter
  // fallback the rest. Thinking is kept low: these tasks are short and the demo has to feel quick.
  const budgets = [17_000, 9_000];
  let useThinking = true;
  for (const [mi, model] of MODELS.entries()) {
    // First try with the JSON schema enforced by Gemini. If the API refuses the schema itself,
    // try once more in plain JSON mode with the schema in the prompt: zod still checks the answer.
    let useSchema = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      const body = {
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [
          {
            role: "user",
            parts: [{ text: useSchema ? opts.prompt : `${opts.prompt}\n\nAnswer with JSON only, matching this JSON schema:\n${JSON.stringify(schema)}` }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          ...(useSchema ? { responseJsonSchema: schema } : {}),
          maxOutputTokens: 8192,
          ...(useThinking ? { thinkingConfig: { thinkingLevel: model.includes("lite") ? "minimal" : "low" } } : {}),
          temperature: opts.effort === "low" ? 0.4 : 0.6,
        },
      };
      let status: number, json: GeminiResponse;
      try {
        ({ status, json } = await callGemini(model, body, budgets[mi] ?? 9_000));
      } catch (error) {
        console.error(`AI call failed on ${model}:`, error);
        lastProblem = "AI didn't answer in time";
        break;
      }
      if (status === 401 || status === 403 || (status === 400 && /api key/i.test(json.error?.message ?? ""))) {
        console.error(`Gemini rejected the key on ${model}:`, status, json.error?.status, json.error?.message);
        throw new AIUnavailable("AI key missing or invalid");
      }
      if (status === 400 && useThinking && /thinking/i.test(json.error?.message ?? "")) {
        console.error(`Gemini refused the thinking setting on ${model}:`, json.error?.message);
        useThinking = false;
        attempt--; // doesn't count as the schema retry
        continue;
      }
      if (status === 400 && useSchema) {
        console.error(`Gemini refused the schema on ${model}:`, json.error?.message);
        useSchema = false;
        continue;
      }
      if (status === 429) {
        lastProblem = "AI is busy, try again in a minute";
        break; // next model
      }
      if (status !== 200) {
        console.error(`AI call failed on ${model}:`, status, json.error?.message);
        lastProblem = `AI error ${status}`;
        break;
      }
      if (json.promptFeedback?.blockReason) {
        lastProblem = "AI refused this request";
        break;
      }
      const cand = json.candidates?.[0];
      if (cand?.finishReason === "MAX_TOKENS") {
        lastProblem = "AI answer was cut off";
        break;
      }
      const text = (cand?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      const parsed = parseAnswer(opts.schema, stripFences(text));
      if (parsed) return { ...parsed, ms: Date.now() - started, model };
      lastProblem = "AI answer didn't match the expected format";
    }
  }
  throw new AIUnavailable(lastProblem);
}

/** In plain JSON mode a model may still wrap the answer in ```json fences. */
function stripFences(text: string) {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function tooLong(fields: Record<string, string | undefined>, max = 4000) {
  return Object.entries(fields).find(([, v]) => (v ?? "").length > max)?.[0];
}
