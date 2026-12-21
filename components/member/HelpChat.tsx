"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Repeat, Send, X } from "lucide-react";
import { useModalKeys } from "../Dialog";
import { callAI } from "@/lib/ai/client";
import { offlineHelp, type HelpFacts } from "@/lib/ai/help";
import type { HelpOut } from "@/lib/ai/schemas";
import { social, SocialFail } from "@/lib/social/client";
import { memberIdFor, type MyTeam, type TeamSnapshot } from "@/lib/social/types";
import { loadPct } from "./Swaps";

type Task = TeamSnapshot["tasks"][number];

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

/**
 * The "I'm stuck" help chat. Step 1: say what's in the way. Then: a few next steps to try, teammates who
 * could help, and a box to message the lead. The lead's replies show up here (and in the bell).
 */
export function HelpChat({
  team,
  task,
  username,
  close,
  reload,
  say,
  onSwap,
}: {
  team: MyTeam;
  task: Task;
  username: string;
  close: () => void;
  reload: () => void;
  say: (s: string) => void;
  onSwap?: () => void;
}) {
  const closeCb = useCallback(() => close(), [close]);
  const ref = useModalKeys(true, closeCb);
  const entry = team.stuck?.[task.id];
  const snap = team.snapshot;
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setHelp] = useState<{ out: HelpOut; offline: boolean; key: string } | null>(null);
  const [draft, setDraft] = useState("");
  const touched = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  const facts = useMemo<HelpFacts | null>(() => {
    if (!entry) return null;
    const me = memberIdFor(username);
    return {
      task: task.title,
      description: task.description,
      reason: entry.reason,
      limit: snap?.limit ?? 100,
      mates: (snap?.members ?? [])
        .filter((m) => m.id !== me)
        .map((m) => ({ name: m.name, role: m.role, loadPct: snap ? loadPct(snap, m.id) : null, skills: [] })),
    };
  }, [entry, task, snap, username]);

  // fetch suggestions once per reason
  const reasonKey = `${task.id}:${entry?.reason ?? ""}`;
  const help = result?.key === reasonKey ? result : null;
  useEffect(() => {
    if (!facts) return;
    let live = true;
    callAI<HelpOut>("help", facts, () => offlineHelp(facts))
      .then((r) => live && setHelp({ out: r.data, offline: r.source === "offline", key: reasonKey }))
      .catch(() => live && setHelp({ out: offlineHelp(facts), offline: true, key: reasonKey }));
    return () => {
      live = false;
    };
    // only re-ask when the problem changes, not on every refresh of the team
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reasonKey, task.id]);

  useEffect(() => {
    if (help && !touched.current) setDraft(help.out.message);
  }, [help]);
  const threadLen = entry?.thread?.length ?? 0;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [threadLen]);

  async function flag() {
    if (!reason.trim()) return setErr("say what's in the way, even a few words");
    setBusy(true);
    setErr("");
    try {
      await social("stuck", { username, teamId: team.invite.teamId, taskId: task.id, reason: reason.trim() });
      say("flagged 🆘 your lead's been told");
      reload();
    } catch (e) {
      setErr(e instanceof SocialFail ? e.message : "couldn't send that");
    }
    setBusy(false);
  }

  async function sendToLead() {
    if (!entry || !draft.trim()) return setErr("write a message first");
    setBusy(true);
    setErr("");
    try {
      await social("stuck", { username, teamId: team.invite.teamId, taskId: task.id, reason: entry.reason, message: draft.trim() });
      setDraft("");
      touched.current = true;
      say("sent to your lead ✉️ you'll get a notification when they reply");
      reload();
    } catch (e) {
      setErr(e instanceof SocialFail ? e.message : "couldn't send that");
    }
    setBusy(false);
  }

  async function unstuck() {
    setBusy(true);
    try {
      await social("stuck", { username, teamId: team.invite.teamId, taskId: task.id });
      say("nice, unblocked 💪");
      reload();
      close();
    } catch (e) {
      setErr(e instanceof SocialFail ? e.message : "couldn't update that");
      setBusy(false);
    }
  }

  const thread = entry?.thread ?? [];
  const waiting = thread.length > 0 && thread[thread.length - 1].from === "member";

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center overscroll-contain bg-ink/60 p-4" onClick={close}>
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={`Get help with “${task.title}”`}
        initial={{ y: 20, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-[32px] bg-cream p-6 text-ink shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-pink">🆘 let&apos;s get you unstuck</div>
            <div className="display mt-1 text-3xl">{task.title}</div>
          </div>
          <button onClick={close} aria-label="Close" className="rounded-full bg-ink/6 p-2">
            <X size={16} aria-hidden />
          </button>
        </div>

        {!entry ? (
          <div className="mt-4">
            <label htmlFor="stuck-why" className="text-sm font-black">
              What&apos;s in the way?
            </label>
            <p className="text-xs text-ink/55">A sentence is enough. You&apos;ll get ideas to try, who could help, and your lead is told.</p>
            <textarea
              id="stuck-why"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              rows={3}
              placeholder="e.g. waiting for the menu data from Kabir…"
              className="mt-2 w-full resize-none rounded-2xl border-2 border-ink/10 bg-white/70 p-3 text-sm outline-none focus:border-pink"
            />
            {err && (
              <p role="alert" className="mt-2 text-sm font-bold text-pink">
                {err}
              </p>
            )}
            <button onClick={flag} disabled={busy} className="mt-3 w-full rounded-full bg-pink px-5 py-3 font-black text-cream disabled:opacity-60">
              {busy ? "sending…" : "Ask for help →"}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            <p className="rounded-2xl bg-pink/10 p-3 text-sm">
              🆘 you said: <b>{entry.reason}</b>
            </p>

            <section aria-live="polite">
              <h3 className="display-soft text-lg">
                things to try {help && <span className="ml-1 align-middle text-[10px] font-black uppercase tracking-wider text-ink/40">{help.offline ? "quick tips" : "✦ AI"}</span>}
              </h3>
              {!help ? (
                <p className="mt-2 text-sm text-ink/55">thinking of a few ideas…</p>
              ) : (
                <ol className="mt-2 space-y-2">
                  {help.out.steps.map((s, i) => (
                    <li key={s} className="flex gap-2.5 rounded-2xl bg-white/70 p-3 text-sm">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-pink text-xs font-black text-cream">{i + 1}</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {help && help.out.helpers.length > 0 && (
              <section>
                <h3 className="display-soft text-lg">teammates who could help</h3>
                <ul className="mt-2 space-y-2">
                  {help.out.helpers.map((h) => {
                    const m = snap?.members.find((x) => x.name === h.name);
                    return (
                      <li key={h.name} className="flex items-center gap-2.5 rounded-2xl bg-mint/40 p-3 text-sm">
                        <span className="text-xl" aria-hidden>
                          {m?.emoji ?? "🙂"}
                        </span>
                        <span className="min-w-0 flex-1">
                          <b>{h.name}</b> <span className="text-ink/60">{h.why}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {onSwap && (
                  <button onClick={onSwap} className="mt-2 flex items-center gap-1.5 text-xs font-black text-pink underline">
                    <Repeat size={12} aria-hidden /> or ask a teammate to swap this task
                  </button>
                )}
              </section>
            )}

            <section>
              <h3 className="display-soft text-lg">message my lead</h3>
              {thread.length > 0 && (
                <ul className="mt-2 space-y-2" aria-label="Your chat with your lead">
                  {thread.map((m) => (
                    <li key={m.at + m.from} className={`flex ${m.from === "member" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${m.from === "member" ? "bg-pink text-cream" : "bg-mint text-ink"}`}>
                        <div className="text-[10px] font-black uppercase tracking-wider opacity-70">
                          {m.from === "member" ? "you" : "your lead"} · {ago(m.at)}
                        </div>
                        <div className="break-words">{m.text}</div>
                      </div>
                    </li>
                  ))}
                  <div ref={endRef} />
                </ul>
              )}
              {waiting && <p className="mt-2 text-xs text-ink/55">⏳ waiting for your lead. we&apos;ll ping your bell when they reply.</p>}
              <label htmlFor="help-msg" className="sr-only">
                Message to your lead
              </label>
              <textarea
                id="help-msg"
                value={draft}
                onChange={(e) => {
                  touched.current = true;
                  setDraft(e.target.value);
                }}
                maxLength={500}
                rows={3}
                placeholder="write to your lead…"
                className="mt-2 w-full resize-none rounded-2xl border-2 border-ink/10 bg-white/70 p-3 text-sm outline-none focus:border-pink"
              />
              {err && (
                <p role="alert" className="mt-1 text-sm font-bold text-pink">
                  {err}
                </p>
              )}
              <button onClick={sendToLead} disabled={busy || !draft.trim()} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-pink px-5 py-3 font-black text-cream disabled:opacity-50">
                <Send size={14} aria-hidden /> {busy ? "sending…" : "Send to my lead"}
              </button>
            </section>

            <button onClick={unstuck} disabled={busy} className="w-full rounded-full border-2 border-ink/15 px-4 py-2.5 text-sm font-bold">
              I&apos;m unstuck now ✓
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
