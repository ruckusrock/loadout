"use client";

import { motion } from "motion/react";
import { ask } from "@/components/Dialog";
import { attention, type Attention, type Stuck } from "@/lib/useful";
import { social, SocialFail } from "@/lib/social/client";
import type { Workspace } from "@/lib/types";

/** The lead's to-do: everything waiting on them, one click away. */
export function NeedsYou({ ws, stuck, open, toast, sync }: { ws: Workspace; stuck: Stuck[]; open: (a: Attention) => void; toast?: (s: string) => void; sync?: () => void }) {
  const items = attention(ws, stuck);

  async function reply(a: Attention) {
    const s = a.stuck;
    if (!s || !ws.shareId) return;
    const name = ws.members.find((m) => m.id === `u_${s.username}`)?.name ?? `@${s.username}`;
    const text = await ask({
      title: `Reply to ${name}`,
      body: s.thread?.length ? `They wrote: “${s.thread.filter((m) => m.from === "member").at(-1)?.text ?? s.reason}”` : `They're stuck: “${s.reason}”`,
      input: { label: "Your reply", placeholder: "e.g. try X first, and ping me if it's still stuck…" },
      confirm: "Send reply",
    });
    if (!text) return;
    try {
      await social("stuck-reply", { teamId: ws.shareId, taskId: s.taskId, text });
      toast?.(`reply sent to ${name.split(" ")[0]} 💬`);
      sync?.();
    } catch (e) {
      toast?.(e instanceof SocialFail ? e.message : "couldn't send that reply");
    }
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="display-soft text-xl">
          needs you {items.length > 0 && <span className="text-pink">· {items.length}</span>}
        </span>
        <span className="text-[11px] text-ink/45">things waiting on you · urgent first</span>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink/55">inbox zero. nothing&apos;s waiting on you 🧘</p>
      ) : (
        <ul className="mt-3 max-h-56 space-y-1.5 overflow-auto pr-1">
          {items.map((a) => {
            const last = a.stuck?.thread?.at(-1);
            return (
              <motion.li key={a.id} layout>
                <button onClick={() => open(a)} className={`flex w-full items-start gap-2 rounded-2xl px-3 py-2 text-left text-sm transition hover:bg-pink/8 ${a.urgent ? "bg-pink/6" : ""}`}>
                  <span>{a.emoji}</span>
                  <span className={`min-w-0 break-words [overflow-wrap:anywhere] ${a.urgent ? "font-bold" : ""}`}>{a.text}</span>
                  <span className="ml-auto shrink-0 text-xs font-bold text-pink">open →</span>
                </button>
                {a.stuck && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 px-3 pb-1 text-xs text-ink/60">
                    {last && <span className="min-w-0 flex-1 break-words">{last.from === "member" ? "💬 they wrote" : "✓ you replied"}: “{last.text}”</span>}
                    <button onClick={() => reply(a)} className="rounded-full bg-ink px-3 py-1 font-black text-cream">
                      {last?.from === "lead" ? "reply again" : "reply"}
                    </button>
                  </div>
                )}
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
