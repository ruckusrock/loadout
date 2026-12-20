"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// Browser side of the @username directory.
// The device key is a random secret that never leaves this browser except to prove "this is me".

const KEY = "loadout-device-key";
const SESSION = "loadout-employee";

export function deviceKey() {
  let k = localStorage.getItem(KEY);
  if (!k) {
    k = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
    localStorage.setItem(KEY, k);
  }
  return k;
}

const EVENT = "loadout-session";
export const session = {
  get: () => localStorage.getItem(SESSION),
  set: (username: string) => {
    localStorage.setItem(SESSION, username);
    window.dispatchEvent(new Event(EVENT));
  },
  clear: () => {
    localStorage.removeItem(SESSION);
    window.dispatchEvent(new Event(EVENT));
  },
};

/** Logged-in employee's username; undefined while the page is still loading in the browser. */
export function useSession() {
  return useSyncExternalStore<string | null | undefined>(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => session.get(),
    () => undefined,
  );
}

export class SocialFail extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/** POST/PATCH/DELETE to /api/social/*, adding the device key. Throws SocialFail with a friendly message. */
export async function social<T>(path: string, body: Record<string, unknown> = {}, method = "POST"): Promise<T> {
  const res = await fetch(`/api/social/${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key: deviceKey(), ...body }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) throw new SocialFail(json?.error ?? "couldn't reach the directory", res.status);
  return json as T;
}

export function useSocialStatus() {
  const [s, setS] = useState<{ connected: boolean; mode: string } | null>(null);
  useEffect(() => {
    fetch("/api/social/status")
      .then((r) => r.json())
      .then(setS)
      .catch(() => setS({ connected: false, mode: "off" }));
  }, []);
  return s;
}
