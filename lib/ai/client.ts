"use client";

// Browser-side helpers: call the AI route, and fall back to the offline planner
// if AI isn't available, so every button always does something useful.

export type AIResult<T> = { data: T; source: "ai" | "offline"; checks: string[]; note?: string; ms?: number };

export async function callAI<T>(path: string, body: unknown, fallback: () => T): Promise<AIResult<T>> {
  try {
    const res = await fetch(`/api/ai/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (res.status === 400 && json?.error) throw new UserError(json.error);
    if (res.ok && json?.ok) return { data: json.data as T, source: "ai", checks: json.checks ?? [], ms: json.ms };
    return { data: fallback(), source: "offline", checks: [], note: json?.error ?? "AI offline" };
  } catch (e) {
    if (e instanceof UserError) throw e;
    return { data: fallback(), source: "offline", checks: [], note: "AI offline" };
  }
}

/** A problem with what the user typed: show it, don't fall back. */
export class UserError extends Error {}
