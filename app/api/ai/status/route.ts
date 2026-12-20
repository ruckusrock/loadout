import { connection } from "next/server";
import { aiKey, MODELS } from "@/lib/ai/server";

// Lets the UI show whether live AI is on, without revealing anything about the key.
// /api/ai/status?check=1 also asks Google whether it accepts the key (a free model-list call),
// so a bad paste can be spotted from the browser. Google's reply never contains the key itself.
export async function GET(req: Request) {
  await connection(); // evaluate at request time, not at build time
  const key = aiKey();
  const ai = Boolean(key || process.env.LOADOUT_AI_ON);
  if (!new URL(req.url).searchParams.has("check") || !key) return Response.json({ ai });
  const looksRight = key.startsWith("AIza") && key.length === 39;
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", {
      headers: { "x-goog-api-key": key },
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; status?: string } };
    // Also confirm this key can reach each model the app will call (a 404 means it can't).
    const models: Record<string, string> = {};
    if (res.ok) {
      for (const m of MODELS) {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}`, {
          headers: { "x-goog-api-key": key },
          signal: AbortSignal.timeout(10_000),
        }).catch(() => null);
        models[m] = r ? (r.ok ? "ok" : `${r.status}`) : "no answer";
      }
    }
    return Response.json({
      ai,
      models,
      keyAccepted: res.ok,
      keyLooksLikeAnAIStudioKey: looksRight,
      google: res.ok ? "ok" : `${res.status} ${json.error?.status ?? ""}: ${json.error?.message ?? "no message"}`.slice(0, 300),
    });
  } catch {
    return Response.json({ ai, keyAccepted: null, keyLooksLikeAnAIStudioKey: looksRight, google: "couldn't reach Google" });
  }
}
