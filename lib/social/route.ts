import "server-only";
import type { z } from "zod/v4";
import { dbMode } from "./db";
import { SocialError } from "./server";

// Per-IP limit so a public link can't flood the directory.
const hits = new Map<string, number[]>();
export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
function limited(ip: string, perMinute = 60) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > perMinute;
}

const fail = (error: string, status: number) => Response.json({ ok: false, error }, { status });

/** Validates the JSON body with zod, runs fn, and turns errors into friendly JSON. */
export function socialRoute<S extends z.ZodType>(schema: S, fn: (body: z.infer<S>, req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    if (dbMode === "off") return fail("the people directory isn't connected yet", 503);
    if (limited(clientIp(req))) return fail("slow down a sec", 429);
    const raw = await req.json().catch(() => null);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "bad request", 400);
    try {
      const result = await fn(parsed.data, req);
      return Response.json({ ok: true, ...((result as object) ?? {}) });
    } catch (e) {
      if (e instanceof SocialError) return fail(e.message, e.status);
      console.error("social route failed:", e);
      return fail("something broke on our side", 500);
    }
  };
}
