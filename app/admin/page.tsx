"use client";

import { ask } from "@/components/Dialog";
import { HoldToConfirm } from "@/components/HoldToConfirm";
import { Field } from "@/components/Field";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { social, SocialFail, useSession } from "@/lib/social/client";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeftRight, FolderKanban, ListChecks, Plus, ScrollText, Settings, Sparkles, Users, X } from "lucide-react";
import AppShell from "@/components/AppShell";
import { setPendingSwapCount } from "@/components/Inbox";
import ProjectView from "@/components/admin/ProjectView";
import { PhoneTabs } from "@/components/admin/PhoneTabs";
import { WorkloadSidebar } from "@/components/admin/WorkloadSidebar";
import { FindPeople, removeFromTeam, useTeamSync } from "@/components/admin/People";
import { MyTasks } from "@/components/admin/MyTasks";
import { leadTeam } from "@/components/admin/LeadSwaps";
import { SwapRequests } from "@/components/member/Swaps";
import type { MyTeam } from "@/lib/social/types";
import { HallOfFame, SquadLevel } from "@/components/admin/Fun";
import { NeedsYou } from "@/components/admin/Attention";
import { Standup } from "@/components/admin/Standup";
import { Starter } from "@/components/admin/Starter";
import { SaveTeam } from "@/components/admin/SaveTeam";
import { Avatar, Dial, LoadBar, Pill, SourceTag } from "@/components/bits";
import { useStore, swapOptions } from "@/lib/store";
import { fairnessScore, ledger, loadPercent, progress, projectRisk, uid, vibeLine } from "@/lib/engine";
import { callAI, UserError } from "@/lib/ai/client";
import { offlineBreakdown } from "@/lib/ai/offline";
import type { BreakdownOut } from "@/lib/ai/schemas";
import type { Invite } from "@/lib/social/types";
import type { Member, Skill, SwapRequest, Task, Workspace } from "@/lib/types";
import { SkillPicker, Stars } from "@/components/SkillPicker";

type Tab = "projects" | "mine" | "team" | "swaps" | "ledger" | "setup";

export default function AdminPage() {
  return (
    <AppShell>
      <Admin />
    </AppShell>
  );
}

function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const toast = useCallback((s: string) => {
    setMsg(s);
    setTimeout(() => setMsg((m) => (m === s ? null : m)), 3200);
  }, []);
  const node = (
    <div aria-live="polite" role="status">
    <AnimatePresence>
      {msg && (
        <motion.div
          initial={{ y: 40, opacity: 0, rotate: -2 }}
          animate={{ y: 0, opacity: 1, rotate: -1 }}
          exit={{ y: 40, opacity: 0 }}
          className="fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-3xl bg-ink px-5 py-3 text-center text-sm font-bold text-cream shadow-2xl sm:bottom-6 sm:rounded-full"
        >
          {msg}
        </motion.div>
      )}
    </AnimatePresence>
    </div>
  );
  return { toast, node };
}

function Admin() {
  const ws = useStore((s) => s.workspaces.find((w) => w.id === s.activeId))!;
  const [tab, setTab] = useState<Tab>("projects");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [sideOpen, setSideOpen] = useState(true); // PC workload panel
  const [composer, setComposer] = useState(false);
  const { toast, node } = useToast();
  const { invites, sync, stuck, pendingSwaps, peerSwaps } = useTeamSync(ws, toast);
  const team = leadTeam(ws, peerSwaps);
  const admin = ws.members.find((m) => m.isAdmin);
  const limit = ws.config.overloadThreshold || 100;
  const fair = fairnessScore(ws);
  // swaps: teammates settle them, the lead only sees what happened
  const [weekAgo] = useState(() => Date.now() - 7 * 864e5);
  const pendingCount = pendingSwaps.length + ws.swaps.filter((s) => s.status === "pending" || (!s.peer && s.status === "open")).length;
  const recentSwaps = ws.swaps.filter((s) => s.status === "done" && (s.respondedAt ?? s.createdAt) > weekAgo).length;
  useEffect(() => setPendingSwapCount(pendingCount), [pendingCount]);
  // the header's phone menu asks for a tab
  useEffect(() => {
    const go = (e: Event) => {
      setTab((e as CustomEvent<Tab>).detail);
      setProjectId(null);
      setTimeout(() => scrollToTabs(), 50);
    };
    window.addEventListener("loadout:tab", go);
    return () => window.removeEventListener("loadout:tab", go);
  }, []);
  const project = ws.projects.find((p) => p.id === projectId);
  const v = ws.config.vocabulary;
  const teammates = ws.members.filter((m) => !m.isAdmin).length;
  const myOpen = ws.tasks.filter((t) => t.approved && t.assigneeId === admin?.id && t.status !== "approved").length;
  const openComposer = () => {
    if (!teammates) {
      setTab("team");
      setProjectId(null);
      toast("invite your people first (search their @username), so the AI has someone to split work between 👀");
      return;
    }
    setComposer(true);
  };

  return (
    <main className={`mx-auto max-w-7xl px-4 pt-8 pb-32 sm:px-6 sm:pb-8 ${sideOpen ? "lg:pr-60" : ""}`}>
      {node}
      {/* soft pink and mint glow behind the cards, so the glass (tab bar, menu, cards) has colour to pick up */}
      <div aria-hidden className="phone-glow pointer-events-none fixed inset-0 -z-10" />
      <WorkloadSidebar ws={ws} open={sideOpen} setOpen={setSideOpen} />
      {/* greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-pink">{v.admin} portal</div>
          <h1 className="display mt-1 text-[clamp(40px,6vw,80px)]">hey {admin?.name.toLowerCase() ?? "boss"} 👋</h1>
          <p className="mt-2 text-ink/60">{vibeLine(ws)}</p>
          <div className="mt-3">
            <SquadLevel ws={ws} />
          </div>
        </div>
        <button onClick={openComposer} className="flex items-center gap-2 rounded-full bg-pink px-5 py-3 font-black text-cream shadow-lg shadow-pink/30 transition hover:scale-105">
          <Plus size={18} /> new {v.project.toLowerCase()}
        </button>
      </div>

      <SaveTeam ws={ws} toast={toast} />

      <Starter
        ws={ws}
        invites={invites}
        go={(t, fresh) => {
          setTab(t);
          setProjectId(null);
          if (fresh) openComposer();
          else setTimeout(() => scrollToTabs(), 50);
        }}
      />

      {/* stat row */}
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-[220px_1fr_220px]">
        <motion.div whileHover={{ rotate: -1.5 }} className="card grid place-items-center p-5" style={{ rotate: "-1.2deg" }}>
          <Dial value={fair} label="fairness" size={130} />
          <p className="mt-2 text-center text-xs text-ink/55">{fair >= 75 ? "work's spread nicely" : fair >= 50 ? "a bit lopsided" : "very lopsided"}</p>
        </motion.div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="display-soft text-xl">overload radar</span>
            <span className="text-[11px] text-ink/45">line = {limit}% limit</span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ws.members.map((m) => {
              const pct = loadPercent(ws, m.id);
              return (
                <div key={m.id} className="flex items-center gap-3">
                  <Avatar emoji={m.emoji} size={34} ring="transparent" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="truncate font-bold">{m.name}</span>
                      <span className={`font-black ${pct > limit ? "text-pink" : "text-ink/60"}`}>
                        {pct}%{pct > limit ? " 🔥" : ""}
                      </span>
                    </div>
                    <LoadBar pct={pct} threshold={limit} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <motion.button
          whileHover={{ rotate: 1.5 }}
          onClick={() => setTab("swaps")}
          className={`card p-5 text-left ${pendingCount ? "bg-mint!" : ""}`}
          style={{ rotate: "1.2deg" }}
        >
          <div className="display text-6xl">{recentSwaps}</div>
          <div className="mt-2 font-black">swap{recentSwaps === 1 ? "" : "s"} this week</div>
          <div className="text-xs text-ink/60">
            {pendingCount ? `${pendingCount} being sorted out between teammates →` : "teammates swap between themselves. you just get told."}
          </div>
        </motion.button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
        <NeedsYou
          ws={ws}
          stuck={stuck}
          toast={toast}
          sync={sync}
          open={(a) => {
            setTab(a.tab);
            setProjectId(a.projectId ?? null);
            setTimeout(() => scrollToTabs(), 50);
          }}
        />
        <HallOfFame ws={ws} />
      </div>
      <div className="mt-4">
        <Standup ws={ws} stuck={stuck} toast={toast} />
      </div>

      {/* tabs: wrapping pills on bigger screens; on phones a floating glass bar at the bottom (PhoneTabs) */}
      <div id="tabs" className="mt-10 hidden scroll-mt-4 flex-wrap gap-2 text-ink sm:flex">
        {TABS.map((t) => (
          <Pill
            key={t}
            active={tab === t}
            onClick={() => {
              setTab(t);
              setProjectId(null);
            }}
          >
            {tabLabel(t, v.project, myOpen, pendingCount)}
          </Pill>
        ))}
      </div>
      <div id="tabs-phone" className="mt-10 flex scroll-mt-4 items-center gap-2 sm:hidden">
        <span className="display-soft text-2xl">{tabLabel(tab, v.project, 0, 0)}</span>
        <span className="h-px flex-1 bg-ink/10" />
      </div>
      <PhoneTabs
        active={tab}
        tabs={TABS.map((t) => ({
          id: t,
          label: PHONE_LABEL[t] || `${v.project.toLowerCase()}s`,
          ariaLabel: tabLabel(t, v.project, myOpen, pendingCount),
          icon: TAB_ICONS[t],
          badge: t === "mine" ? myOpen : t === "swaps" ? pendingCount : 0,
        }))}
        pick={(t) => {
          setTab(t);
          setProjectId(null);
          setTimeout(() => document.getElementById("tabs-phone")?.scrollIntoView({ behavior: "smooth" }), 30);
        }}
      />

      <div className="mt-6">
        {tab === "projects" &&
          (project ? (
            <ProjectView ws={ws} project={project} onBack={() => setProjectId(null)} toast={toast} />
          ) : (
            <Projects ws={ws} open={setProjectId} newOne={openComposer} />
          ))}
        {tab === "mine" && <MyTasks ws={ws} toast={toast} team={team} reload={sync} />}
        {tab === "team" && <Team ws={ws} toast={toast} invites={invites} onInvited={sync} />}
        {tab === "swaps" && <Swaps ws={ws} toast={toast} pending={pendingSwaps} team={team} reload={sync} />}
        {tab === "ledger" && <Ledger ws={ws} />}
        {tab === "setup" && <Setup ws={ws} />}
      </div>

      <AnimatePresence>
        {composer && (
          <Composer
            ws={ws}
            close={() => setComposer(false)}
            done={(id) => {
              setComposer(false);
              setTab("projects");
              setProjectId(id);
            }}
            toast={toast}
          />
        )}
      </AnimatePresence>
    </main>
  );
}

const TABS: Tab[] = ["projects", "mine", "team", "swaps", "ledger", "setup"];

function tabLabel(t: Tab, projectWord: string, mine: number, swaps: number) {
  if (t === "projects") return `${projectWord.toLowerCase()}s`;
  if (t === "mine") return `my tasks${mine ? ` · ${mine}` : ""}`;
  if (t === "setup") return "workspace setup";
  if (t === "ledger") return "contribution ledger";
  if (t === "swaps") return `swaps${swaps ? ` · ${swaps}` : ""}`;
  return t;
}

/** Scroll to the tab content: the pill row on bigger screens, the section heading on phones. */
function scrollToTabs() {
  const phone = window.matchMedia("(max-width: 639px)").matches;
  document.getElementById(phone ? "tabs-phone" : "tabs")?.scrollIntoView({ behavior: "smooth" });
}

const TAB_ICONS = { projects: FolderKanban, mine: ListChecks, team: Users, swaps: ArrowLeftRight, ledger: ScrollText, setup: Settings } as const;
const PHONE_LABEL: Record<Tab, string> = { projects: "", mine: "my tasks", team: "team", swaps: "swaps", ledger: "ledger", setup: "setup" };

function Projects({ ws, open, newOne }: { ws: Workspace; open: (id: string) => void; newOne: () => void }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {ws.projects.map((p, i) => {
        const pr = progress(ws, p.id);
        const risk = projectRisk(ws, p);
        const waiting = ws.tasks.filter((t) => t.projectId === p.id && t.status === "submitted").length;
        return (
          <motion.button
            key={p.id}
            onClick={() => open(p.id)}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            whileHover={{ y: -5, rotate: i % 2 ? 1 : -1 }}
            className="card p-6 text-left"
          >
            <div className="flex items-center gap-2">
              <SourceTag source={p.breakdownSource} />
              {waiting > 0 && <span className="rounded-full bg-pink px-2 py-0.5 text-[10px] font-black uppercase text-cream">{waiting} to review</span>}
            </div>
            <div className="display-soft mt-4 text-2xl leading-tight">{p.title}</div>
            <p className="mt-2 line-clamp-2 text-sm text-ink/55">{p.brief}</p>
            <div className="mt-5 flex items-center justify-between text-xs font-bold">
              <span>
                {pr.done}/{pr.total} done
              </span>
              <span className={risk.label === "at risk" ? "text-pink" : risk.label === "tight" ? "text-amber-600" : "text-mint-deep"}>deadline {risk.label}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/8">
              <div className="h-full rounded-full bg-gradient-to-r from-pink to-pink-soft" style={{ width: `${pr.pct}%` }} />
            </div>
          </motion.button>
        );
      })}
      <button onClick={newOne} className="grid min-h-52 place-items-center rounded-[28px] border-2 border-dashed border-pink/40 text-pink transition hover:bg-pink/5">
        <span className="flex items-center gap-2 font-black">
          <Plus /> drop a new one
        </span>
      </button>
    </div>
  );
}

const EXAMPLES: Record<"student" | "firm", { title: string; brief: string; days: number }> = {
  student: {
    title: "School science-fair website",
    brief: "A website for our school's science fair: a page per project with photos and a short video, a voting form for visitors, and a live leaderboard on the big screen in the hall. Needs to be ready in 3 weeks.",
    days: 21,
  },
  firm: {
    title: "Loyalty app for a café chain",
    brief: "A mobile-first loyalty web app for a (fictional) 6-outlet café chain: customers collect stamps by scanning a QR at the counter, see rewards, and get offers. Staff need a simple screen to redeem rewards. Includes an admin dashboard for the owner.",
    days: 35,
  },
};

function Composer({ ws, close, done, toast }: { ws: Workspace; close: () => void; done: (id: string) => void; toast: (s: string) => void }) {
  const addProject = useStore((s) => s.addProject);
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [days, setDays] = useState(21);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [checks, setChecks] = useState<string[] | null>(null);

  async function go() {
    setErr("");
    if (title.trim().length < 3 || brief.trim().length < 20) {
      setErr("give it a title and at least a sentence or two of brief");
      return;
    }
    setBusy(true);
    const teamHours = ws.members.reduce((s, m) => s + m.hoursPerWeek, 0);
    try {
      const r = await callAI<BreakdownOut>(
        "breakdown",
        {
          title,
          brief,
          deadlineDays: days,
          mode: ws.mode,
          phases: ws.config.phases,
          skillLibrary: ws.config.skillLibrary,
          vocabulary: ws.config.vocabulary,
          team: ws.members.map((m) => ({ name: m.name, role: m.role, skills: m.skills, hoursPerWeek: m.hoursPerWeek })),
        },
        () => offlineBreakdown(title, brief, days, ws.config.phases, ws.config.skillLibrary, teamHours),
      );
      const id = uid();
      const keyToId = new Map(r.data.tasks.map((t) => [t.key, `${id}-${t.key}`]));
      const tasks: Task[] = r.data.tasks.map((t) => ({
        id: keyToId.get(t.key)!,
        projectId: id,
        phase: t.phase,
        title: t.title,
        description: t.description,
        requiredSkills: t.requiredSkills,
        estimateHours: t.estimateHours,
        dependsOn: t.dependsOn.map((d) => keyToId.get(d)!).filter(Boolean),
        definitionOfDone: t.definitionOfDone,
        assigneeId: null,
        suggestions: [],
        approved: false,
        status: "todo",
        dueInDays: days,
      }));
      addProject({ id, title, brief, deadlineDays: days, createdAt: Date.now(), stretchMode: false }, tasks, r.source);
      toast(r.source === "ai" ? `✦ split into ${tasks.length} tasks${r.ms ? ` in ${Math.round(r.ms / 1000)}s` : ""}` : `offline planner used (${r.note})`);
      if (r.checks.length || r.data.assumptions.length) {
        setChecks([...r.checks.map((c) => `🛠 ${c}`), ...r.data.assumptions.map((a) => `💭 ${a}`)]);
        setBusy(false);
        setTimeout(() => done(id), 2600);
        return;
      }
      done(id);
    } catch (e) {
      setErr(e instanceof UserError ? e.message : "something went wrong, try again");
      setBusy(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm" onClick={close}>
      <motion.div
        initial={{ y: 40, rotate: -2, scale: 0.95 }}
        animate={{ y: 0, rotate: 0, scale: 1 }}
        exit={{ y: 40, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="grain relative w-full max-w-xl overflow-hidden rounded-[34px] bg-pink p-6 text-cream"
      >
        <div className="ribs absolute inset-0 opacity-40" />
        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="display text-4xl">new {ws.config.vocabulary.project.toLowerCase()}</span>
            <button onClick={close} className="rounded-full bg-cream/20 p-2">
              <X size={16} />
            </button>
          </div>
          {checks ? (
            <div className="mt-5 rounded-3xl bg-cream p-4 text-sm text-ink">
              <div className="font-black">AI checks + assumptions</div>
              <ul className="mt-2 max-h-64 space-y-1 overflow-auto">
                {checks.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              <div className="mt-2 text-xs text-ink/50">opening the plan…</div>
            </div>
          ) : (
            <>
              <p className="mt-2 text-sm text-cream/85">describe it like you&apos;d text a friend. the AI does the splitting.</p>
              <button
                onClick={() => {
                  const ex = EXAMPLES[ws.mode];
                  setTitle(ex.title);
                  setBrief(ex.brief);
                  setDays(ex.days);
                }}
                className="mt-3 rounded-full border border-cream/50 px-3 py-1 text-xs font-bold hover:bg-cream/15"
              >
                ✨ fill an example
              </button>
              <Field label="Project name" light className="mt-4"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Canteen pre-order app…" aria-label="Project title" className="w-full rounded-2xl bg-cream px-4 py-3 font-bold text-ink placeholder:text-ink/35" /></Field>
              <Field label="What needs building? A few lines is enough" light className="mt-3">
              <textarea
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                rows={5}
                placeholder="what are we building, for who, anything important…"
                className="w-full rounded-2xl bg-cream px-4 py-3 text-sm text-ink placeholder:text-ink/35"
              />
              </Field>
              <label className="mt-3 flex items-center gap-3 text-sm font-bold">
                deadline in
                <input type="number" min={3} max={180} value={days} onChange={(e) => setDays(Math.max(3, Math.min(180, Number(e.target.value) || 3)))} className="w-20 rounded-xl bg-cream px-3 py-2 text-ink" />
                days
              </label>
              {err && <div className="mt-3 rounded-xl bg-ink/30 px-3 py-2 text-sm">{err}</div>}
              <button onClick={go} disabled={busy} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-mint py-3 font-black text-ink transition enabled:hover:scale-[1.02] disabled:opacity-70">
                <Sparkles size={18} className={busy ? "animate-spin" : ""} /> {busy ? "splitting it up… (can take ~30s)" : "split it with AI"}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

function EditMe({ m, onDone }: { m: Member; onDone: (msg?: string) => void }) {
  const upsert = useStore((s) => s.upsertMember);
  const [skills, setSkills] = useState<Skill[]>(m.skills);
  const [hours, setHours] = useState(m.hoursPerWeek);
  return (
    <div className="mt-3 space-y-3 rounded-2xl border-2 border-mint p-3">
      <SkillPicker value={skills} onChange={setSkills} />
      <label className="flex items-center gap-3 text-sm">
        hours you can do yourself / week
        <input type="number" min={1} max={60} value={hours} onChange={(e) => setHours(Number(e.target.value) || 1)} className="w-20 rounded-xl border border-ink/10 px-2 py-1.5" />
      </label>
      <div className="flex gap-2">
        <button
          onClick={() => {
            upsert({ ...m, skills, hoursPerWeek: Math.min(60, Math.max(1, hours)) });
            onDone("saved. new tasks will use your skills and hours.");
          }}
          className="rounded-full bg-pink px-4 py-1.5 text-xs font-black text-cream"
        >
          save
        </button>
        <button onClick={() => onDone()} className="rounded-full bg-ink/6 px-4 py-1.5 text-xs font-bold">
          cancel
        </button>
      </div>
    </div>
  );
}

function Team({ ws, toast, invites, onInvited }: { ws: Workspace; toast: (s: string) => void; invites: Invite[]; onInvited: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const remove = async (id: string) => {
    const m = ws.members.find((x) => x.id === id);
    if (!(await ask({ title: `Remove ${m?.name ?? "them"} from ${ws.name}?`, body: "Their open tasks go back to the pool so you can give them to someone else.", confirm: "Remove", danger: true }))) return;
    try {
      await removeFromTeam(ws, id);
      toast(`${m?.name} removed${m?.username && ws.mode === "firm" ? `. @${m.username} is free to join another firm` : ""}`);
      onInvited();
    } catch {
      toast("couldn't remove them right now, try again");
    }
  };
  const limit = ws.config.overloadThreshold || 100;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {ws.members.map((m, i) => {
          const pct = loadPercent(ws, m.id);
          return (
            <motion.div key={m.id} layout className="card p-5" style={{ rotate: `${i % 2 ? 0.6 : -0.6}deg` }}>
              <div className="flex items-center gap-3">
                <Avatar emoji={m.emoji} size={48} ring="#fefdfe" />
                <div className="min-w-0 flex-1">
                  <div className="font-black">
                    {m.name} {m.isAdmin && <span className="rounded-full bg-pink px-1.5 text-[9px] font-black uppercase text-cream">lead</span>}
                  </div>
                  <div className="text-xs text-ink/55">
                    {m.username ? `@${m.username} · ` : ""}
                    {m.role} · {m.hoursPerWeek}h/week
                  </div>
                </div>
                {!m.isAdmin && (
                  <button onClick={() => remove(m.id)} className="text-ink/30 hover:text-pink" title="remove" aria-label={`Remove ${m.name}`}>
                    <X size={16} />
                  </button>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {m.skills.map((s) => (
                  <span key={s.name} className="inline-flex items-center gap-1 rounded-full bg-ink/6 px-2 py-0.5 text-[11px] font-bold">
                    {s.name} <Stars level={s.level} size={10} />
                  </span>
                ))}
                {m.isAdmin && m.skills.length === 0 && editing !== m.id && (
                  <span className="text-xs text-ink/55">no skills yet. add yours so the AI can give you the right tasks.</span>
                )}
              </div>
              {m.isAdmin &&
                (editing === m.id ? (
                  <EditMe m={m} onDone={(msg) => { setEditing(null); if (msg) toast(msg); }} />
                ) : (
                  <button onClick={() => setEditing(m.id)} className="mt-3 rounded-full bg-mint px-3 py-1.5 text-xs font-black text-ink">
                    ✏️ edit my skills &amp; hours
                  </button>
                ))}
              {m.learning.length > 0 && <div className="mt-2 text-xs text-ink/55">🌱 learning: {m.learning.join(", ")}</div>}
              {m.busyNote && <div className="mt-1 text-xs text-ink/55">📅 {m.busyNote}</div>}
              <div className="mt-3 flex items-center gap-2">
                <LoadBar pct={pct} threshold={limit} />
                <span className={`text-xs font-black ${pct > limit ? "text-pink" : ""}`}>{pct}%</span>
              </div>
            </motion.div>
          );
        })}
      </div>
      <FindPeople ws={ws} invites={invites} toast={toast} onInvited={onInvited} />
    </div>
  );
}

function Swaps({ ws, toast, pending, team, reload }: { ws: Workspace; toast: (s: string) => void; pending: SwapRequest[]; team: MyTeam | null; reload: () => void }) {
  const resolve = useStore((s) => s.resolveSwap);
  const limit = ws.config.overloadThreshold || 100;
  const name = (id?: string) => ws.members.find((m) => m.id === id)?.name ?? "someone";
  const emoji = (id?: string) => ws.members.find((m) => m.id === id)?.emoji ?? "❔";
  const title = (id?: string) => ws.tasks.find((x) => x.id === id)?.title ?? "a task";
  const legacy = ws.swaps.filter((s) => !s.peer && s.status === "open");
  const feed = [...pending, ...ws.swaps.filter((s) => s.peer || s.status !== "open")].sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending") || (b.respondedAt ?? b.createdAt) - (a.respondedAt ?? a.createdAt),
  );
  return (
    <div className="space-y-4">
      <div className="rounded-[24px] bg-mint/35 p-4 text-sm">
        <b>Teammates swap tasks between themselves.</b> Someone asks, the other person accepts or says no, and the tasks move on their own.
        You can swap too: ask a teammate from <b>my tasks</b>, and answer their requests to you right here. Everything else is just to keep you in the loop.
      </div>
      {team && ws.leadAccount && team.swaps.some((w) => w.status === "pending") && <SwapRequests teams={[team]} username={ws.leadAccount} reload={reload} say={toast} />}
      {legacy.map((sw) => {
        const opts = swapOptions(ws, sw.taskId, sw.fromId);
        return (
          <div key={sw.id} className="card p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Avatar emoji={emoji(sw.fromId)} size={40} ring="transparent" />
              <div className="flex-1">
                <div className="font-black">
                  {name(sw.fromId)} wants to hand off “{title(sw.taskId)}”
                </div>
                <div className="text-sm text-ink/60">“{sw.reason}” · an older request that still needs you to pick someone</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {opts.map((o, i) => {
                const m = ws.members.find((x) => x.id === o.memberId)!;
                return (
                  <button
                    key={o.memberId}
                    onClick={() => {
                      resolve(sw.id, m.id);
                      toast(`moved to ${m.name} ✓`);
                    }}
                    className={`rounded-2xl border p-3 text-left transition hover:border-pink ${i === 0 ? "border-mint-deep bg-mint/25" : "border-ink/10"}`}
                  >
                    <div className="flex items-center gap-2 text-sm font-black">
                      <Avatar emoji={m.emoji} size={22} ring="transparent" /> {m.name}
                      {i === 0 && <span className="ml-auto text-[9px] uppercase text-mint-deep">fairest</span>}
                    </div>
                    <div className="mt-1 text-[11px] text-ink/55">{o.reasons.slice(0, 3).join(" · ")}</div>
                    <div className="mt-2">
                      <LoadBar pct={o.loadAfter} threshold={limit} slim />
                    </div>
                  </button>
                );
              })}
              <button
                onClick={() => {
                  resolve(sw.id, null);
                  toast("declined");
                }}
                className="rounded-2xl border border-dashed border-ink/20 p-3 text-sm font-bold text-ink/50 sm:col-span-3"
              >
                decline
              </button>
            </div>
          </div>
        );
      })}
      {!feed.length && !legacy.length && <div className="card p-10 text-center text-ink/55">no swaps yet. everyone&apos;s happy with their tasks 🧊</div>}
      {feed.map((sw) => {
        const what = sw.backTaskId ? `“${title(sw.taskId)}” ↔ “${title(sw.backTaskId)}”` : `“${title(sw.taskId)}”`;
        const [badge, cls] =
          sw.status === "pending"
            ? [`waiting for ${name(sw.toId)}`, "bg-amber-100 text-amber-800"]
            : sw.status === "done"
              ? ["swapped ✓", "bg-mint text-ink"]
              : sw.status === "cancelled"
                ? ["cancelled", "bg-ink/6 text-ink/60"]
                : ["said no", "bg-ink/6 text-ink/60"];
        return (
          <div key={sw.id} className={`card p-5 ${sw.status === "declined" || sw.status === "cancelled" ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex -space-x-2">
                <Avatar emoji={emoji(sw.fromId)} size={36} ring="#fefdfe" />
                <Avatar emoji={emoji(sw.toId)} size={36} ring="#fefdfe" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-black">
                  {sw.status === "done"
                    ? `${name(sw.fromId)} and ${name(sw.toId)} swapped ${what}`
                    : `${name(sw.fromId)} asked ${name(sw.toId)} to ${sw.backTaskId ? `trade ${what}` : `take ${what}`}`}
                </div>
                {sw.reason && <div className="text-sm text-ink/60">“{sw.reason}”</div>}
                {sw.overload && sw.status !== "declined" && sw.status !== "cancelled" && <div className="mt-1 text-sm font-bold text-pink">⚠ {sw.overload}</div>}
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${cls}`}>{badge}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Ledger({ ws }: { ws: Workspace }) {
  const rows = ledger(ws).sort((a, b) => b.points - a.points);
  const max = Math.max(1, ...rows.map((r) => r.points));
  return (
    <div className="card p-6">
      <div className="display-soft text-2xl">who did what 🧾</div>
      <p className="mt-1 text-sm text-ink/55">approved work only, counted in hours of effort. receipts for grading, reviews and &quot;i did the most!!&quot; arguments.</p>
      <div className="mt-6 space-y-4">
        {rows.map((r, i) => (
          <div key={r.member.id} className="flex items-center gap-3">
            <Avatar emoji={r.member.emoji} size={36} ring="transparent" />
            <div className="w-24 truncate text-sm font-black">{r.member.name}</div>
            <div className="h-8 flex-1 overflow-hidden rounded-full bg-ink/6">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(r.points / max) * 100}%` }}
                transition={{ delay: i * 0.08, type: "spring", stiffness: 70 }}
                className="flex h-full items-center justify-end rounded-full bg-gradient-to-r from-pink to-pink-soft pr-3 text-xs font-black text-cream"
              >
                {r.points > 0 && `${r.points}h`}
              </motion.div>
            </div>
            <div className="w-28 text-right text-xs text-ink/60">
              <span className="font-black text-ink">{r.share}%</span> · {r.done} done · {r.active} open
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DeleteTeam({ ws }: { ws: Workspace }) {
  const router = useRouter();
  const username = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      // only teams that were shared or backed up exist on the server
      if (ws.shareId || ws.leadAccount) {
        await social("lead/delete", { username: ws.leadAccount ?? username ?? undefined, id: ws.id, shareId: ws.shareId });
      }
      useStore.getState().removeWorkspace(ws.id);
      router.push("/");
    } catch (e) {
      setError(e instanceof SocialFail ? e.message : "couldn't delete the team, try again");
      setBusy(false);
    }
  }

  return (
    <div className="card p-6 lg:col-span-2">
      <div className="display-soft text-2xl">delete this team</div>
      <p className="mt-2 text-sm text-ink/65">Finished, or just testing? This removes the team everywhere, including for the people you invited. You&apos;ll be asked to press and hold to confirm.</p>
      <HoldToConfirm onConfirm={remove} disabled={busy} holdLabel="Hold to delete team" className="mt-4">
        {busy ? "deleting…" : "Delete team"}
      </HoldToConfirm>
      {error && (
        <p role="alert" className="mt-2 text-sm font-bold text-pink">
          {error}
        </p>
      )}
    </div>
  );
}

function Setup({ ws }: { ws: Workspace }) {
  const c = ws.config;
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="card p-6">
        <div className="flex items-center gap-2">
          <span className="display-soft text-2xl">how your workspace tuned itself</span>
          <SourceTag source={ws.configSource} />
        </div>
        <p className="mt-2 text-ink/65">{c.summary}</p>
        <Row label="phases" items={c.phases} />
        <Row label="skill library" items={c.skillLibrary} />
        <Row label="workflow stages" items={c.workflowStages} />
        <div className="mt-4 text-sm">
          <span className="font-black">words:</span> a <b>{c.vocabulary.project}</b> has <b>{c.vocabulary.task}s</b>, done by <b>{c.vocabulary.member}s</b>, led by the <b>{c.vocabulary.admin}</b>
        </div>
        <div className="mt-2 text-sm">
          <span className="font-black">overload limit:</span> {c.overloadThreshold}% of free hours
        </div>
        <ul className="mt-4 space-y-1 text-sm text-ink/70">
          {c.tips.map((t) => (
            <li key={t}>✦ {t}</li>
          ))}
        </ul>
      </div>
      <div className="card p-6">
        <div className="display-soft text-2xl">{ws.mode === "firm" ? "firm profile" : "team profile"}</div>
        <dl className="mt-4 grid grid-cols-[130px_1fr] gap-x-3 gap-y-2 text-sm">
          {Object.entries((ws.mode === "firm" ? ws.firm : ws.student) ?? {}).map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="text-ink/45">{k.replace(/([A-Z])/g, " $1").toLowerCase()}</dt>
              <dd className="font-medium">{String(val)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <DeleteTeam ws={ws} />
    </div>
  );
}

function Row({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="mt-4">
      <div className="text-[11px] font-bold uppercase tracking-widest text-ink/40">{label}</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((x) => (
          <span key={x} className="rounded-full bg-pink/8 px-2.5 py-1 text-xs font-bold text-pink">
            {x}
          </span>
        ))}
      </div>
    </div>
  );
}
