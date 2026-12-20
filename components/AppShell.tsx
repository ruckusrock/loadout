"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { useHydrated, useStore } from "@/lib/store";
import { Avatar } from "./bits";
import { MuteButton } from "./MuteButton";
import { HelpGuide } from "./HelpGuide";
import { ask } from "./Dialog";

export function useAIStatus() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((j) => setOn(Boolean(j.ai)))
      .catch(() => setOn(false));
  }, []);
  return on;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const ws = useStore((s) => s.workspaces.find((w) => w.id === s.activeId));
  const resetDemos = useStore((s) => s.resetDemos);
  const ai = useAIStatus();

  if (!hydrated) return <div className="grid min-h-screen place-items-center text-sm text-ink/50">loading…</div>;
  if (!ws)
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <div className="display text-5xl">no team yet</div>
          <p className="mt-3 text-ink/60">pick a demo or set up your own.</p>
          <Link href="/#demo" className="mt-6 inline-block rounded-full bg-pink px-5 py-2.5 font-bold text-cream">
            go to demos →
          </Link>
        </div>
      </div>
    );

  const admin = ws.members.find((m) => m.isAdmin);
  const isDemo = ws.id.startsWith("demo-");

  return (
    <div className="grid-bg-ink min-h-screen">
      <header className="grain relative z-30 overflow-visible bg-pink text-cream">
        <div className="blob-bg absolute inset-0 opacity-70" />
        <div className="ribs absolute inset-0 opacity-50" />
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-1">
            <span className="rounded-full bg-cream px-2.5 py-0.5 text-[12px] font-black text-ink">LOAD</span>
            <span className="rounded-full border-2 border-cream px-2.5 py-0 text-[12px] font-black">OUT</span>
          </Link>
          <div className="ml-1 flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-black">{ws.name}</span>
            <span className="rounded-full bg-cream/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              {ws.mode === "firm" ? "firm" : "student team"}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <HelpGuide />
            <MuteButton />
            <span
              title={ai ? "Live AI is connected" : "AI not connected: the offline planner is used"}
              className={`hidden rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider sm:inline ${
                ai ? "bg-mint text-ink" : "bg-ink/30 text-cream"
              }`}
            >
              {ai === null ? "…" : ai ? "✦ AI live" : "AI offline mode"}
            </span>
            {isDemo && (
              <button
                onClick={async () => {
                  if (
                    await ask({
                      title: "Start the demo again?",
                      body: "Every change you made in the demo is undone and the made-up teams go back to how they started.",
                      confirm: "Reset demo",
                      danger: true,
                    })
                  )
                    resetDemos();
                }}
                title="Reset demo data"
                aria-label="Reset demo data"
                className="rounded-full border border-cream/40 p-1.5 transition hover:bg-cream/20"
              >
                <RotateCcw size={14} aria-hidden />
              </button>
            )}
            <span className="flex items-center gap-2 rounded-full bg-cream py-1 pr-3 pl-1 text-sm font-bold text-ink">
              <Avatar emoji={admin?.emoji ?? "🧢"} size={26} ring="transparent" />
              <span className="hidden sm:inline">
                {admin?.name ?? "Lead"} · {ws.config.vocabulary.admin.toLowerCase()}
              </span>
            </span>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
