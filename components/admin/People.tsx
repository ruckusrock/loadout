"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Search, UserPlus } from "lucide-react";
import { Avatar } from "@/components/bits";
import { useStore } from "@/lib/store";
import { social, SocialFail } from "@/lib/social/client";
import type { Invite, PeerSwap, PublicProfile, RemoteSubmission, TeamSnapshot } from "@/lib/social/types";
import { memberIdFor } from "@/lib/social/types";
import type { Member, SwapRequest, Workspace } from "@/lib/types";
import { horizonWeeks } from "@/lib/engine";
import type { Stuck } from "@/lib/useful";

// Firm side of the directory: find people by @username, invite them, and keep the team in sync
// with the employees' own devices (who joined, what they submitted).

type SyncResult = { invites: Invite[]; submissions: RemoteSubmission[]; profiles: PublicProfile[]; stuck?: Stuck[]; swaps?: PeerSwap[] };

/** The lead swaps like any teammate, so in the shared snapshot they go by their @username id. */
const leadSnapId = (ws: Workspace) => (ws.leadAccount ? memberIdFor(ws.leadAccount) : null);

export function snapshotOf(ws: Workspace): TeamSnapshot {
  const admin = ws.members.find((m) => m.isAdmin);
  const lid = leadSnapId(ws);
  const id = (x: string | null) => (lid && admin && x === admin.id ? lid : x);
  return {
    ...(ws.leadAccount ? { leadUsername: ws.leadAccount } : {}),
    name: ws.name,
    mode: ws.mode,
    members: ws.members.map((m) => ({ id: id(m.id)!, name: m.name, emoji: m.emoji, role: m.role, username: m.isAdmin && ws.leadAccount ? ws.leadAccount : m.username, hoursPerWeek: m.hoursPerWeek })),
    weeks: Math.round(horizonWeeks(ws) * 10) / 10,
    limit: ws.config.overloadThreshold || 100,
    projects: ws.projects.map((p) => ({ id: p.id, title: p.title, createdAt: p.createdAt })),
    // only tasks the lead has approved and sent out
    tasks: ws.tasks
      .filter((t) => t.approved)
      .map((t) => ({
        id: t.id,
        projectId: t.projectId,
        phase: t.phase,
        title: t.title,
        description: t.description,
        estimateHours: t.estimateHours,
        dueInDays: t.dueInDays,
        status: t.status,
        assigneeId: id(t.assigneeId),
        definitionOfDone: t.definitionOfDone,
        adminNote: ws.submissions.find((s) => s.taskId === t.id)?.adminNote,
        kudos: t.kudos,
      })),
    updatedAt: Date.now(),
  };
}

const memberFrom = (p: PublicProfile): Member => ({
  id: memberIdFor(p.username),
  name: p.displayName,
  role: p.role || "Member",
  emoji: p.emoji || "🙂",
  skills: p.skills,
  hoursPerWeek: p.hoursPerWeek,
  busyNote: "",
  learning: p.learning,
  username: p.username,
});

/** Polls the directory while the admin portal is open. */
/** What the lead is told about a swap teammates sorted out themselves. */
export function swapLine(w: PeerSwap) {
  const what = w.backTitle ? `“${w.taskTitle}” ↔ “${w.backTitle}”` : `“${w.taskTitle}”`;
  if (w.status === "accepted")
    return `🔁 ${w.fromName} and ${w.toName} swapped ${what}${w.backTitle ? "" : ` (${w.toName} took it)`}${w.overload ? `. heads up: ${w.overload}` : ""}`;
  return `🔁 ${w.toName} said no to ${w.fromName}'s swap for ${what}`;
}

/** Back from the shared @username id to this workspace's own id (matters for the lead). */
const localId = (username: string, ws?: Workspace) => (ws?.leadAccount === username ? ws.members.find((m) => m.isAdmin)?.id ?? memberIdFor(username) : memberIdFor(username));

const asLocal = (w: PeerSwap, ws?: Workspace): SwapRequest => ({
  id: w.id,
  taskId: w.taskId,
  fromId: localId(w.fromUsername, ws),
  toId: localId(w.toUsername, ws),
  backTaskId: w.backTaskId,
  reason: w.reason,
  status: w.status === "accepted" ? "done" : w.status === "declined" ? "declined" : w.status === "cancelled" ? "cancelled" : "pending",
  peer: true,
  overload: w.overload,
  createdAt: w.createdAt,
  respondedAt: w.respondedAt,
});

export function useTeamSync(ws: Workspace, toast: (s: string) => void) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [pendingSwaps, setPendingSwaps] = useState<SwapRequest[]>([]);
  const [peerSwaps, setPeerSwaps] = useState<PeerSwap[]>([]);
  const [stuck, setStuck] = useState<Stuck[]>([]);
  const seenStuck = useRef(new Set<string>());
  const lastSnap = useRef("");

  const sync = useCallback(async () => {
    const state = useStore.getState();
    const w = state.ws();
    if (!w?.shareId) return;
    const snap = snapshotOf(w);
    const key = JSON.stringify({ ...snap, updatedAt: 0 });
    const changed = key !== lastSnap.current;
    try {
      const appliedSwaps = w.swaps.filter((x) => x.peer && x.status === "done").map((x) => x.id);
      const r = await social<SyncResult>("team", { teamId: w.shareId, appliedSwaps, ...(changed ? { snapshot: snap } : {}) });
      if (changed) lastSnap.current = key;
      setInvites(r.invites);
      setStuck(r.stuck ?? []);
      for (const st of r.stuck ?? []) {
        const id = `${st.taskId}:${st.at}`;
        if (!seenStuck.current.has(id)) {
          seenStuck.current.add(id);
          const line = `🆘 @${st.username} is stuck: ${st.reason || "no reason given"}`;
          if (!useStore.getState().ws()?.activity.some((a) => a.text === line)) state.log(line);
          toast(line);
        }
      }
      for (const p of r.profiles) {
        const fresh = useStore.getState().ws();
        if (!fresh?.members.some((m) => m.id === memberIdFor(p.username))) {
          state.upsertMember(memberFrom(p));
          state.log(`@${p.username} accepted the invite and joined`);
          toast(`@${p.username} joined the team 🎉`);
        }
      }
      // swaps are settled between teammates; the lead just finds out
      setPendingSwaps((r.swaps ?? []).filter((x) => x.status === "pending").map((x) => asLocal(x, w)));
      setPeerSwaps(r.swaps ?? []);
      for (const x of (r.swaps ?? []).filter((y) => y.status === "pending")) {
        const line = `🔁 ${x.fromName} asked ${x.toName} to take “${x.taskTitle}”`;
        if (!useStore.getState().ws()?.activity.some((a) => a.text === line)) state.log(line);
      }
      for (const x of r.swaps ?? []) {
        if (x.status !== "accepted" && x.status !== "declined") continue;
        const fresh = useStore.getState().ws();
        if (fresh && !fresh.swaps.some((y) => y.id === x.id)) {
          state.applyPeerSwap(asLocal(x, fresh), swapLine(x));
          if (x.status === "accepted") toast(`🔁 ${x.fromName} and ${x.toName} swapped a task`);
        }
      }
      for (const s of r.submissions) {
        const fresh = useStore.getState().ws();
        if (fresh && !fresh.submissions.some((x) => x.id === s.id)) {
          state.addRemoteSubmission({ id: s.id, taskId: s.taskId, memberId: memberIdFor(s.username), content: s.content, link: s.link, createdAt: s.createdAt, review: s.review });
          toast(`@${s.username} submitted work`);
        }
      }
    } catch {
      /* directory offline: try again on the next tick */
    }
  }, [toast]);

  useEffect(() => {
    const first = setTimeout(sync, 0);
    const id = setInterval(sync, 8_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [sync, ws.shareId, ws.tasks, ws.members.length]);

  return { invites, sync, stuck, pendingSwaps, peerSwaps };
}

export function FindPeople({ ws, invites, toast, onInvited }: { ws: Workspace; invites: Invite[]; toast: (s: string) => void; onInvited: () => void }) {
  const ensureShareId = useStore((s) => s.ensureShareId);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PublicProfile[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const admin = ws.members.find((m) => m.isAdmin);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const r = await social<{ profiles: PublicProfile[] }>("search", { q, mode: ws.mode });
        setResults(r.profiles);
        setErr("");
      } catch (e) {
        setErr(e instanceof SocialFail ? e.message : "directory offline");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q, ws.mode]);

  async function invite(p: PublicProfile) {
    setBusy(p.username);
    try {
      const teamId = ensureShareId();
      const r = await social<{ invite: Invite }>("invites", {
        teamId,
        teamName: ws.name,
        teamMode: ws.mode,
        fromName: admin?.name ?? "Your lead",
        fromEmoji: admin?.emoji ?? "🧢",
        toUsername: p.username,
      });
      toast(r.invite.status === "accepted" ? `@${p.username} (sample profile) joined right away` : `join request sent to @${p.username}`);
      onInvited();
    } catch (e) {
      toast(e instanceof SocialFail ? e.message : "couldn't send the invite");
    }
    setBusy(null);
  }

  const stateOf = (u: string) =>
    ws.members.some((m) => m.username === u) ? "joined" : invites.find((i) => i.toUsername === u && (i.status === "pending" || i.status === "accepted"))?.status;

  return (
    <div className="card h-fit p-5">
      <div className="display-soft text-xl">add people</div>
      <p className="mt-1 text-xs text-ink/50">
        {ws.mode === "firm"
          ? "search employee accounts by @username, skill or role. an employee can only be at one firm at a time."
          : "search student accounts by @username, skill or role. students can be in as many groups as they like."}
      </p>
      <div className="relative mt-4">
        <Search size={15} className="absolute top-3 left-3 text-ink/35" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="@username or skill" aria-label="Search people by @username or skill" spellCheck={false} autoCapitalize="none" className="w-full rounded-2xl border border-ink/10 py-2.5 pr-3 pl-9 text-sm outline-none focus:border-pink" />
      </div>
      {err && <p className="mt-3 text-xs font-bold text-pink">{err}</p>}
      <div className="mt-3 max-h-[420px] space-y-2 overflow-auto pr-1">
        {results?.length === 0 && <p className="py-4 text-center text-xs text-ink/45">nobody matches “{q}”</p>}
        {results?.map((p) => {
          const st = stateOf(p.username);
          return (
            <motion.div layout key={p.username} className="flex items-center gap-3 rounded-2xl border border-ink/8 p-2.5">
              <Avatar emoji={p.emoji} size={36} ring="transparent" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-black">
                  @{p.username} {p.demo && <span className="rounded-full bg-ink/8 px-1.5 text-[9px] font-bold uppercase text-ink/50">sample</span>}
                </div>
                <div className="truncate text-[11px] text-ink/55">
                  {p.role || p.displayName} · {p.skills.map((s) => s.name).join(", ")} · {p.hoursPerWeek}h/wk
                </div>
              </div>
              {!st && !p.demo && p.employer && p.employer.teamId !== ws.shareId ? (
                <span className="text-right text-[10px] font-bold leading-tight text-ink/45">
                  at {p.employer.teamName}
                  <br />
                  (taken)
                </span>
              ) : st === "joined" || st === "accepted" ? (
                <span className="text-[11px] font-black text-mint-deep">on team ✓</span>
              ) : st === "pending" ? (
                <span className="text-[11px] font-bold text-ink/45">invited ⏳</span>
              ) : (
                <button disabled={busy === p.username} onClick={() => invite(p)} className="flex items-center gap-1 rounded-full bg-pink px-3 py-1.5 text-xs font-black text-cream disabled:opacity-50">
                  <UserPlus size={13} /> invite
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
      {invites.length > 0 && (
        <div className="mt-4 border-t border-ink/8 pt-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-ink/40">requests sent</div>
          <ul className="mt-2 space-y-1 text-xs">
            {invites.map((i) => (
              <li key={i.id} className="flex justify-between">
                <span className="font-bold">@{i.toUsername}</span>
                <span className={i.status === "accepted" ? "text-mint-deep" : i.status === "pending" ? "text-ink/45" : "text-pink"}>{i.status}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Remove someone from the team: on the server first (frees an employee to join another firm), then locally. */
export async function removeFromTeam(ws: Workspace, memberId: string) {
  const m = ws.members.find((x) => x.id === memberId);
  if (m?.username && ws.shareId) await social("remove", { teamId: ws.shareId, username: m.username });
  useStore.getState().removeMember(memberId);
  useStore.getState().log(`${m?.name ?? "someone"} was removed from the team`);
}
