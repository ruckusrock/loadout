"use client";

import { Volume2, VolumeX } from "lucide-react";
import { setMuted, sfx, useMuted } from "@/lib/sfx";

export function MuteButton() {
  const muted = useMuted();
  return (
    <button
      onClick={() => {
        setMuted(!muted);
        if (muted) setTimeout(() => sfx("pop"), 0);
      }}
      title={muted ? "sound off" : "sound on"}
      aria-label={muted ? "Turn sound on" : "Turn sound off"}
      aria-pressed={!muted}
      className="grid h-8 w-8 place-items-center rounded-full border border-cream/50 hover:bg-cream/20"
    >
      {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
    </button>
  );
}
