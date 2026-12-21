"use client";

import { useCallback, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeftRight, Check, Repeat, X } from "lucide-react";
import { useModalKeys } from "@/components/Dialog";
import { Field } from "@/components/Field";
import { sfx } from "@/lib/sfx";
import type { Note } from "@/components/Inbox";
import { social, SocialFail } from "@/lib/social/client";
import type { Invite, MyTeam, PeerSwap, TeamSnapshot } from "@/lib/social/types";
import { memberIdFor } from "@/lib/social/types";

// Swaps between teammates, on the member's side: ask, answer, and see how full a plate gets.

type Task = TeamSnapshot["tasks"][number];
type Snap = TeamSnapshot;

/** Hours of unfinished work on someone's plate, as a % of what they said they can do. */
export function loadPct(snap: Snap, memberId: string, extra: number = 0) {
  const m = snap.members.find((x) => x.id === memberId);
  if (!m?.hoursPerWeek || !snap.weeks) return null;
  const open = snap.tasks.filter((t) => t.assigneeId === memberId && t.status !== "approved").reduce((s, t) => s + t.estimateHours, 0);
  return Math.round(((open + extra) / (m.hoursPerWeek * snap.weeks)) * 100);
}

/** Still yours, not handed in, not finished, and nobody's already been asked about it. */
export function canSwap(team: MyTeam, t: Task, username: string) {
  if (t.assigneeId !== memberIdFor(username)) return false;
  if (t.status !== "todo" && t.status !== "doing") return false;
  if (team.submissions.some((s) => s.taskId === t.id)) return false;
  if (team.swaps.some((w) => w.status === "pending" && (w.taskId === t.id || w.backTaskId === t.id))) return false;
  return (team.snapshot?.members ?? []).some((m) => m.username && m.username !== username);
}

const first = (s: string) => s.split(" ")[0];

/** Everything the member should hear about, newest first. */
export function memberNotes(
  username: string,
  invites: Invite[],
  teams: MyTeam[],
  go: { swaps: () => void; invites: () => void; task: (teamId: string) => void },
): Note[] {
  const notes: Note[] = [];
  for (const i of invites.filter((x) => x.status === "pending"))
    notes.push({ id: `inv:${i.id}`, emoji: "📨", text: `${i.fromName} wants you on ${i.teamName}.`, at: i.createdAt, tone: "action", action: { label: "answer", run: go.invites } });
  const me = memberIdFor(username);
  for (const team of teams) {
    const teamId = team.invite.teamId;
    for (const w of team.swaps) {
      const what = w.backTitle ? `“${w.taskTitle}” for your “${w.backTitle}”` : `“${w.taskTitle}”`;
      if (w.toUsername === username && w.status === "pending")
        notes.push({ id: `swapin:${w.id}`, kind: "swap-request", emoji: "🔁", text: `${w.fromName} asked you to ${w.backTitle ? "trade" : "take"} ${what}${w.reason ? `: “${w.reason}”` : "."}`, at: w.createdAt, tone: "action", action: { label: "see swap request", run: go.swaps } });
      if (w.fromUsername === username && (w.status === "accepted" || w.status === "declined"))
        notes.push({
          id: `swapans:${w.id}`,
          emoji: w.status === "accepted" ? "🤝" : "🙅",
          text: w.status === "accepted" ? `${first(w.toName)} said yes. “${w.taskTitle}” is theirs now${w.backTitle ? ` and “${w.backTitle}” is yours` : ""}.` : `${first(w.toName)} said no to swapping “${w.taskTitle}”. It's still yours.`,
          at: w.respondedAt,
          tone: w.status === "accepted" ? "good" : "info",
        });
    }
    for (const st of Object.values(team.stuck ?? {})) {
      const last = st.thread?.at(-1);
      const title = team.snapshot?.tasks.find((t) => t.id === st.taskId)?.title ?? "your task";
      if (last?.from === "lead")
        notes.push({ id: `help:${st.taskId}:${last.at}`, emoji: "💬", text: `Your lead replied about “${title}”: “${last.text}”`, at: last.at, tone: "good", action: { label: "open", run: () => go.task(teamId) } });
    }
    for (const t of team.snapshot?.tasks ?? []) {
      if (t.assigneeId !== me) continue;
      if (t.status === "approved") notes.push({ id: `ok:${t.id}`, emoji: "✅", text: `Your lead approved “${t.title}”. XP added!`, tone: "good" });
      if (t.status === "changes") notes.push({ id: `back:${t.id}:${t.adminNote ?? ""}`, emoji: "↩️", text: `Your lead sent back “${t.title}”${t.adminNote ? `: “${t.adminNote}”` : "."}`, tone: "warn", action: { label: "open task", run: () => go.task(teamId) } });
      if (t.kudos?.length) notes.push({ id: `kudos:${t.id}:${t.kudos.length}`, emoji: t.kudos[t.kudos.length - 1], text: `Your lead sent kudos on “${t.title}”.`, tone: "good" });
      if (t.status === "todo") notes.push({ id: `task:${t.id}`, emoji: "📌", text: `New task for you in ${team.invite.teamName}: “${t.title}”.`, tone: "info", action: { label: "open task", run: () => go.task(teamId) } });
    }
  }
  // dated ones first (newest on top), then the rest
  return notes.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
}

/* ───── the Swap requests section ───── */

export function SwapRequests({ teams, username, reload, say }: { teams: MyTeam[]; username: string; reload: () => void; say: (s: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const all = teams.flatMap((t) => t.swaps.map((w) => ({ w, team: t })));
  const incoming = all.filter(({ w }) => w.toUsername === username && w.status === "pending");
  const outgoing = all.filter(({ w }) => w.fromUsername === username && w.status === "pending");
  const past = all.filter(({ w }) => w.status !== "pending").slice(0, 6);

  async function answer(w: PeerSwap, action: "accept" | "decline" | "cancel") {
    setBusy(w.id);
    try {
      await social("swaps", { username, teamId: w.teamId, swapId: w.id, action }, "PATCH");
      if (action === "accept") sfx("coin");
      say(action === "accept" ? "swapped 🤝 your lead's been told" : action === "decline" ? "said no. it stays with them" : "request cancelled");
    } catch (e) {
      say(e instanceof SocialFail ? e.message : "couldn't send that");
    }
    setBusy(null);
    reload();
  }

  return (
    <section id="swaps" className="mt-10 scroll-mt-6">
      <h2 className="display-soft text-2xl">
        swap requests {incoming.length > 0 && <span className="text-pink">· {incoming.length}</span>}
      </h2>
      <p className="mt-1 text-sm text-ink/55">swap a task with a teammate. you two sort it out, and your lead just gets told.</p>
      {!incoming.length && !outgoing.length && !past.length && (
        <p className="card mt-4 p-5 text-sm text-ink/55">
          no swaps yet. tap <b>swap</b> on any task you haven&apos;t handed in to ask a teammate.
        </p>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <AnimatePresence>
          {incoming.map(({ w, team }) => {
            const snap = team.snapshot;
            const me = memberIdFor(username);
            const task = snap?.tasks.find((t) => t.id === w.taskId);
            const back = w.backTaskId ? snap?.tasks.find((t) => t.id === w.backTaskId) : undefined;
            const now = snap ? loadPct(snap, me) : null;
            const after = snap && task ? loadPct(snap, me, task.estimateHours - (back?.estimateHours ?? 0)) : null;
            const limit = snap?.limit ?? 100;
            return (
              <motion.div key={w.id} layout initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="grain relative overflow-hidden rounded-[28px] bg-ink p-5 text-cream">
                <div className="ribs absolute inset-0 opacity-30" />
                <div className="relative">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-mint">{w.teamName} · swap request</div>
                  <p className="mt-2 text-base">
                    {w.fromEmoji} <b>{w.fromName}</b> asks you to {back ? "trade" : "take"}:
                  </p>
                  <div className="mt-2 rounded-2xl bg-cream/10 p-3 text-sm">
                    <div>
                      <span className="text-cream/60">you get</span> <b>{w.taskTitle}</b> {task && <span className="text-cream/60">· ~{task.estimateHours}h</span>}
                    </div>
                    {w.backTitle && (
                      <div className="mt-1">
                        <span className="text-cream/60">they take your</span> <b>{w.backTitle}</b> {back && <span className="text-cream/60">· ~{back.estimateHours}h</span>}
                      </div>
                    )}
                  </div>
                  {w.reason && <p className="mt-2 text-sm text-cream/80">“{w.reason}”</p>}
                  {now !== null && after !== null && (
                    <p className={`mt-2 text-sm font-bold ${after > limit ? "text-pink-soft" : "text-mint"}`}>
                      {after > limit ? "⚠ " : ""}your plate: {now}% → {after}%{after > limit ? ` (over your ${limit}% limit)` : ""}
                    </p>
                  )}
                  <div className="mt-4 flex gap-2">
                    <button disabled={busy === w.id} onClick={() => answer(w, "accept")} className="flex items-center gap-1 rounded-full bg-mint px-4 py-2 text-sm font-black text-ink disabled:opacity-50">
                      <Check size={15} aria-hidden /> accept swap
                    </button>
                    <button disabled={busy === w.id} onClick={() => answer(w, "decline")} className="flex items-center gap-1 rounded-full border-2 border-cream/40 px-4 py-2 text-sm font-bold disabled:opacity-50">
                      <X size={15} aria-hidden /> say no
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
          {outgoing.map(({ w }) => (
            <motion.div key={w.id} layout initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="card p-5">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-700">waiting for {first(w.toName)}</div>
              <p className="mt-1 text-sm">
                you asked {w.toEmoji} <b>{w.toName}</b> to {w.backTitle ? "trade" : "take"} <b>{w.taskTitle}</b>
                {w.backTitle && (
                  <>
                    {" "}
                    for <b>{w.backTitle}</b>
                  </>
                )}
              </p>
              {w.overload && <p className="mt-1 text-xs font-bold text-pink">⚠ {w.overload}</p>}
              <button disabled={busy === w.id} onClick={() => answer(w, "cancel")} className="mt-3 rounded-full border-2 border-ink/15 px-4 py-1.5 text-xs font-bold disabled:opacity-50">
                cancel request
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {past.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm text-ink/60">
          {past.map(({ w }) => {
            const mineAsked = w.fromUsername === username;
            const other = mineAsked ? w.toName : w.fromName;
            const verb = w.status === "accepted" ? "swapped" : w.status === "declined" ? (mineAsked ? `${first(other)} said no to` : "you said no to") : "cancelled";
            return (
              <li key={w.id}>
                {w.status === "accepted" ? "🤝" : "·"} {w.status === "accepted" ? `you and ${first(other)} ${verb}` : verb} “{w.taskTitle}”{w.backTitle ? ` ↔ “${w.backTitle}”` : ""}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ───── asking for a swap ───── */

export function SwapModal({ team, task, username, close, done }: { team: MyTeam; task: Task; username: string; close: () => void; done: (msg: string) => void }) {
  const snap = team.snapshot!;
  const me = memberIdFor(username);
  const mates = snap.members.filter((m) => m.username && m.username !== username);
  const [to, setTo] = useState(mates[0]?.username ?? "");
  const [kind, setKind] = useState<"take" | "trade">("take");
  const [backId, setBackId] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const closeCb = useCallback(() => close(), [close]);
  const ref = useModalKeys(true, closeCb);

  const toId = to ? memberIdFor(to) : "";
  const pendingIds = new Set(team.swaps.filter((w) => w.status === "pending").flatMap((w) => [w.taskId, w.backTaskId]));
  const theirs = useMemo(
    () => snap.tasks.filter((t) => t.assigneeId === toId && (t.status === "todo" || t.status === "doing") && !pendingIds.has(t.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snap, toId],
  );
  const back = kind === "trade" ? theirs.find((t) => t.id === backId) : undefined;
  const mate = mates.find((m) => m.username === to);
  const limit = snap.limit ?? 100;
  const theirNow = toId ? loadPct(snap, toId) : null;
  const theirAfter = toId ? loadPct(snap, toId, task.estimateHours - (back?.estimateHours ?? 0)) : null;
  const myNow = loadPct(snap, me);
  const myAfter = loadPct(snap, me, (back?.estimateHours ?? 0) - task.estimateHours);
  const warnings = [
    theirAfter !== null && theirAfter > limit ? `${mate ? first(mate.name) : "they"} would be at ${theirAfter}%, over the ${limit}% limit` : "",
    back && myAfter !== null && myAfter > limit ? `you would be at ${myAfter}%, over the ${limit}% limit` : "",
  ].filter(Boolean);

  async function send() {
    if (!to) return setErr("pick a teammate");
    if (kind === "trade" && !back) return setErr("pick which of their tasks you'll take in return");
    setBusy(true);
    setErr("");
    try {
      const r = await social<{ swap: PeerSwap }>("swaps", {
        username,
        teamId: team.invite.teamId,
        toUsername: to,
        taskId: task.id,
        ...(back ? { backTaskId: back.id } : {}),
        reason: reason.trim(),
        ...(warnings.length ? { overload: warnings.join("; ") } : {}),
      });
      sfx("pop");
      done(r.swap.status === "accepted" ? `${first(r.swap.toName)} said yes straight away 🤝` : `asked ${first(r.swap.toName)} 🔁 you'll get a notification when they answer`);
    } catch (e) {
      setErr(e instanceof SocialFail ? e.message : "couldn't send the request");
      setBusy(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center overscroll-contain bg-ink/60 p-4" onClick={close}>
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={`Swap “${task.title}”`}
        initial={{ y: 20, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-[32px] bg-cream p-6 text-ink shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-pink">swap a task</div>
            <div className="display mt-1 text-3xl">{task.title}</div>
            <div className="text-xs text-ink/50">~{task.estimateHours}h · due day {task.dueInDays}</div>
          </div>
          <button onClick={close} aria-label="Close" className="rounded-full bg-ink/6 p-2">
            <X size={16} aria-hidden />
          </button>
        </div>

        {mates.length === 0 ? (
          <p className="mt-5 text-sm text-ink/60">nobody else on this team has an account yet, so there&apos;s no one to swap with.</p>
        ) : (
          <>
            <div className="mt-5 text-sm font-black">who do you want to ask?</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {mates.map((m) => (
                <button
                  key={m.username}
                  onClick={() => {
                    setTo(m.username!);
                    setBackId("");
                  }}
                  aria-pressed={to === m.username}
                  className={`flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-sm font-bold ${to === m.username ? "border-pink bg-pink text-cream" : "border-ink/15"}`}
                >
                  <span aria-hidden>{m.emoji}</span> {m.name}
                </button>
              ))}
            </div>

            <div className="mt-5 text-sm font-black">what kind of swap?</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  ["take", <Repeat key="t" size={16} aria-hidden />, "they take it", "you hand this one over"],
                  ["trade", <ArrowLeftRight key="r" size={16} aria-hidden />, "trade tasks", "you take one of theirs back"],
                ] as const
              ).map(([k, icon, t, d]) => (
                <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={`rounded-2xl border-2 p-3 text-left ${kind === k ? "border-pink bg-pink/8" : "border-ink/10"}`}>
                  <div className="flex items-center gap-1.5 text-sm font-black">
                    {icon} {t}
                  </div>
                  <div className="text-[11px] text-ink/55">{d}</div>
                </button>
              ))}
            </div>

            {kind === "trade" && (
              <div className="mt-4">
                <div className="text-sm font-black">which of {mate ? first(mate.name) : "their"}&apos;s tasks will you take?</div>
                {theirs.length === 0 ? (
                  <p className="mt-2 text-sm text-ink/55">they don&apos;t have a task that can be traded right now. ask them to just take yours instead.</p>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {theirs.map((t) => (
                      <label key={t.id} className={`flex cursor-pointer items-center gap-2 rounded-2xl border-2 p-2.5 text-sm ${backId === t.id ? "border-pink bg-pink/8" : "border-ink/10"}`}>
                        <input type="radio" name="back" className="accent-pink" checked={backId === t.id} onChange={() => setBackId(t.id)} />
                        <span className="flex-1 font-bold">{t.title}</span>
                        <span className="text-xs text-ink/50">~{t.estimateHours}h</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="mt-4">
              <Field label="Why? (optional, they'll see it)">
                <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="e.g. exam on day 9, can't fit this in" className="w-full rounded-2xl border border-ink/15 bg-white px-4 py-3 text-sm" />
              </Field>
            </div>

            {theirNow !== null && theirAfter !== null && (
              <div className="mt-4 rounded-2xl bg-ink/4 p-3 text-sm">
                <div>
                  {mate ? first(mate.name) : "they"}: {theirNow}% → <b className={theirAfter > limit ? "text-pink" : ""}>{theirAfter}%</b>
                </div>
                {myNow !== null && myAfter !== null && (
                  <div>
                    you: {myNow}% → <b className={myAfter > limit ? "text-pink" : ""}>{myAfter}%</b>
                  </div>
                )}
              </div>
            )}
            {warnings.length > 0 && (
              <p className="mt-2 rounded-2xl bg-pink/10 p-3 text-sm font-bold text-pink">
                ⚠ {warnings.join(". ")}. you can still ask, they&apos;ll see this warning too, and your lead gets told.
              </p>
            )}
            {err && (
              <p className="mt-3 text-sm font-bold text-pink" role="alert">
                {err}
              </p>
            )}
            <button disabled={busy} onClick={send} className="mt-5 w-full rounded-full bg-pink py-3 font-black text-cream shadow-lg shadow-pink/30 disabled:opacity-50">
              {busy ? "sending…" : "send swap request"}
            </button>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
