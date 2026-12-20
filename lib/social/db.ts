import "server-only";
import { Redis } from "@upstash/redis";

// Tiny hash-based storage. Uses Upstash Redis (set up from Vercel's Storage tab) when its
// env vars exist. Locally, without them, an in-memory store keeps development working.

export interface KV {
  hget<T>(key: string, field: string): Promise<T | null>;
  hset(key: string, field: string, value: unknown): Promise<void>;
  hgetall<T>(key: string): Promise<Record<string, T>>;
  hdel(key: string, field: string): Promise<void>;
}

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const dbMode: "redis" | "memory" | "off" =
  url && token ? "redis" : process.env.NODE_ENV === "production" ? "off" : "memory";

function redisKV(): KV {
  const r = new Redis({ url: url!, token: token! });
  return {
    hget: (k, f) => r.hget(k, f),
    hset: async (k, f, v) => {
      await r.hset(k, { [f]: v });
    },
    hgetall: async <T,>(k: string) => ((await r.hgetall<Record<string, T>>(k)) ?? {}) as Record<string, T>,
    hdel: async (k, f) => {
      await r.hdel(k, f);
    },
  };
}

function memoryKV(): KV {
  const g = globalThis as unknown as { __loadoutMem?: Map<string, Map<string, string>> };
  const mem = (g.__loadoutMem ??= new Map());
  const h = (k: string) => {
    if (!mem.has(k)) mem.set(k, new Map());
    return mem.get(k)!;
  };
  return {
    hget: async (k, f) => (h(k).has(f) ? JSON.parse(h(k).get(f)!) : null),
    hset: async (k, f, v) => {
      h(k).set(f, JSON.stringify(v));
    },
    hgetall: async <T,>(k: string) =>
      Object.fromEntries([...h(k)].map(([f, v]) => [f, JSON.parse(v) as T])) as Record<string, T>,
    hdel: async (k, f) => {
      h(k).delete(f);
    },
  };
}

let kv: KV | null = null;
export function db(): KV {
  if (dbMode === "off") throw new Error("directory not connected");
  return (kv ??= dbMode === "redis" ? redisKV() : memoryKV());
}
