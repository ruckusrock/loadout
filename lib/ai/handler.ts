import "server-only";
import { AIUnavailable, clientIp, rateLimited } from "./server";

/** Wraps an AI route: rate limit, JSON parsing, and a clean "use offline mode" signal on failure. */
export function aiRoute<T>(fn: (body: T) => Promise<unknown>) {
  return async (req: Request) => {
    if (rateLimited(clientIp(req))) {
      return Response.json({ ok: false, error: "Slow down a sec, too many AI calls" }, { status: 429 });
    }
    let body: T;
    try {
      body = (await req.json()) as T;
    } catch {
      return Response.json({ ok: false, error: "Bad request" }, { status: 400 });
    }
    try {
      const result = await fn(body);
      return Response.json({ ok: true, ...(result as object) });
    } catch (e) {
      if (e instanceof AIUnavailable) return Response.json({ ok: false, error: e.message }, { status: 503 });
      if (e instanceof InputError) return Response.json({ ok: false, error: e.message }, { status: 400 });
      console.error(e);
      return Response.json({ ok: false, error: "Something broke on our side" }, { status: 500 });
    }
  };
}

export class InputError extends Error {}
