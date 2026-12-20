"use client";

import { useSyncExternalStore } from "react";

// Tiny synthesized sound effects (no audio files). Muted state lives in localStorage.
type Sfx = "pop" | "coin" | "win" | "levelup" | "hit";

const KEY = "loadout-muted";
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

export const isMuted = () => typeof window !== "undefined" && localStorage.getItem(KEY) === "1";
export function setMuted(m: boolean) {
  localStorage.setItem(KEY, m ? "1" : "0");
  listeners.forEach((l) => l());
}
export const useMuted = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    isMuted,
    () => true,
  );

const NOTES: Record<Sfx, [number, number][]> = {
  pop: [[660, 0.06], [990, 0.08]],
  coin: [[988, 0.07], [1319, 0.18]],
  hit: [[220, 0.05], [140, 0.1]],
  win: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.3]],
  levelup: [[392, 0.08], [523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.35]],
};

export function sfx(kind: Sfx) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const [freq, dur] of NOTES[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "hit" ? "square" : "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      t += dur * 0.85;
    }
  } catch {
    /* audio not available */
  }
}
