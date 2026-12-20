"use client";

import { ask } from "@/components/Dialog";
import { Field } from "@/components/Field";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Check, ListChecks, LogOut, Mail, Repeat, Send, User, X } from "lucide-react";
import { BellButton, NotificationsPanel, PhoneMenu, useUnread } from "@/components/Inbox";
import { canSwap, memberNotes, SwapModal, SwapRequests } from "@/components/member/Swaps";
import { Avatar } from "@/components/bits";
import { SkillPicker } from "@/components/SkillPicker";
import { Confetti } from "@/components/Confetti";
import { MuteButton } from "@/components/MuteButton";
import { sfx } from "@/lib/sfx";
import { daysLeft, dueLabel } from "@/lib/useful";
import {
  AccountCard,
  EmailGate,
  ForgotPassword,
  RecoveryCodeCard,
} from "@/components/member/Account";
import { funStats, squadBoard } from "@/lib/fun";
import { callAI } from "@/lib/ai/client";
import { offlineReview } from "@/lib/ai/offline";
import type { ReviewOut } from "@/lib/ai/schemas";
import {
  session,
  social,
  SocialFail,
  useSession,
  useSocialStatus,
} from "@/lib/social/client";
import type {
  AccountType,
  Invite,
  MyTeam,
  PublicProfile,
  TeamSnapshot,
} from "@/lib/social/types";
import { memberIdFor, REACTIONS } from "@/lib/social/types";
import type { Review, Skill } from "@/lib/types";
import { DriftBackdrop } from "@/components/DriftBackdrop";

// Member portal for employees (one firm at a time) and students (many groups): log in, accept join
// requests, then do your tasks, with XP, streaks, badges and confetti to keep it fun.

export default function EmployeePortal() {
  const username = useSession();
  const status = useSocialStatus();
  return (
    <div className={`min-h-screen ${username ? "grid-bg-ink" : ""}`}>
      {/* Moving background on the sign-in screen only; the dashboard stays calm. */}
      {!username && <DriftBackdrop vivid />}
      <header className="grain relative z-30 bg-pink text-cream">
        <div className="blob-bg absolute inset-0 opacity-70" />
        <div className="ribs absolute inset-0 opacity-50" />
        <div className="relative mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-1">
            <span className="rounded-full bg-cream px-2.5 py-0.5 text-[12px] font-black text-ink">
              LOAD
            </span>
            <span className="rounded-full border-2 border-cream px-2.5 py-0 text-[12px] font-black">
              OUT
            </span>
          </Link>
          <span className="hidden rounded-full bg-cream/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline">
            employee & student portal
          </span>
          <div className="ml-auto">
            <MuteButton />
          </div>
          <div id="member-header-slot" className="flex items-center gap-2" />
          {username && (
            <button
              onClick={async () => {
                await social("logout", { username }).catch(() => null);
                session.clear();
              }}
              className="hidden items-center gap-1.5 rounded-full border border-cream/50 px-3 py-1 text-xs font-bold hover:bg-cream/20 sm:flex"
            >
              <LogOut size={13} /> log out<span className="hidden sm:inline"> @{username}</span>
            </button>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {username === undefined || status === null ? (
          <p className="py-20 text-center text-sm text-ink/50">loading…</p>
        ) : !status.connected ? (
          <p className="card mx-auto max-w-md p-6 text-center text-sm">
            the people directory isn&apos;t connected yet. try again in a bit.
          </p>
        ) : username ? (
          <Dashboard username={username} />
        ) : (
          <Auth />
        )}
      </main>
    </div>
  );
}

/* ───────────────────────── login / sign up ───────────────────────── */


function Auth() {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [accountType, setAccountType] = useState<AccountType>("student");
  const [f, setF] = useState({
    username: "",
    email: "",
    password: "",
    displayName: "",
    emoji: "🙂",
    role: "",
    hours: 8,
  });
  const [saved, setSaved] = useState<{ username: string; code: string } | null>(
    null,
  );
  const [skills, setSkills] = useState<Skill[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const username = f.username.trim().toLowerCase().replace(/^@/, "");

  async function go() {
    setErr("");
    setBusy(true);
    try {
      if (mode === "login") {
        // @username or email both work
        const r = await social<{ profile: PublicProfile }>("login", {
          id: f.username.trim(),
          password: f.password,
        });
        session.set(r.profile.username);
      } else {
        const r = await social<{
          profile: PublicProfile;
          recoveryCode: string;
        }>("signup", {
          password: f.password,
          email: f.email.trim(),
          profile: {
            username,
            accountType,
            displayName: f.displayName.trim(),
            emoji: f.emoji || "🙂",
            role: f.role.trim(),
            skills,
            hoursPerWeek: f.hours,
            learning: [],
          },
        });
        setSaved({ username: r.profile.username, code: r.recoveryCode });
      }
    } catch (e) {
      setErr(e instanceof SocialFail ? e.message : "couldn't reach the server");
    }
    setBusy(false);
  }

  const input =
    "w-full rounded-2xl border border-ink/10 bg-white px-4 py-3 text-sm outline-none focus:border-pink focus-visible:ring-2 focus-visible:ring-pink/40";

  if (saved)
    return (
      <RecoveryCodeCard
        code={saved.code}
        onDone={() => session.set(saved.username)}
      />
    );

  return (
    <div className="grid items-start gap-10 md:grid-cols-[1fr_440px]">
      <div className="pt-4">
        <p className="text-sm font-bold text-pink">for employees & students</p>
        <h1 className="display mt-2 text-[clamp(44px,7vw,88px)] text-ink">
          your <span className="text-pink">@</span>
          <br />
          on the team.
        </h1>
        <p className="mt-5 max-w-md text-ink/65">
          make a profile with your skills and free hours. firms and student
          teams find you by your @username and send a join request. accept it
          and the fun starts: tasks, XP, streaks, badges.
        </p>
      </div>
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="card p-6"
      >
        {mode === "forgot" ? (
          <ForgotPassword onBack={() => setMode("login")} />
        ) : (
          <>
            <div className="flex gap-2 rounded-full bg-ink/5 p-1 text-sm font-bold">
              {(["login", "signup"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`flex-1 rounded-full py-2 ${mode === m ? "bg-pink text-cream" : "text-ink/60"}`}
                >
                  {m === "login" ? "log in" : "sign up"}
                </button>
              ))}
            </div>
            <div className="mt-5 space-y-3">
              <Field label={mode === "login" ? "Username or email" : "Pick a username"}>
              <div className="relative">
                <span aria-hidden className="absolute top-3 left-4 text-sm font-black text-pink">
                  @
                </span>
                <input
                  value={f.username}
                  onChange={(e) => setF({ ...f, username: e.target.value })}
                  placeholder={
                    mode === "login" ? "e.g. riya or riya@gmail.com…" : "e.g. riya_codes…"
                  }
                  name="username"
                  autoComplete="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  className={`${input} pl-8`}
                />
              </div>
              </Field>
              {mode === "signup" && (
                <Field label="Email (kept private, only for password resets)">
                <input
                  value={f.email}
                  onChange={(e) => setF({ ...f, email: e.target.value })}
                  placeholder="you@gmail.com…"
                  type="email"
                  name="email"
                  autoComplete="email"
                  spellCheck={false}
                  autoCapitalize="none"
                  className={input}
                />
                </Field>
              )}
              {mode === "signup" && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        [
                          "student",
                          "🎓",
                          "student",
                          "join as many groups as you like",
                        ],
                        ["employee", "💼", "employee", "one firm at a time"],
                      ] as const
                    ).map(([t, e, name, sub]) => (
                      <button
                        key={t}
                        onClick={() => setAccountType(t)}
                        className={`rounded-2xl border-2 p-3 text-left transition ${accountType === t ? "border-pink bg-pink/8" : "border-ink/10"}`}
                      >
                        <div className="text-xl">{e}</div>
                        <div className="mt-1 text-sm font-black">{name}</div>
                        <div className="text-[11px] text-ink/55">{sub}</div>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={f.emoji}
                      onChange={(e) =>
                        setF({ ...f, emoji: e.target.value.slice(0, 2) })
                      }
                      className={`${input.replace("w-full", "w-16")} shrink-0 self-end text-center`}
                      aria-label="Your emoji"
                    />
                    <Field label="Display name (a nickname is fine)" className="flex-1">
                    <input
                      value={f.displayName}
                      onChange={(e) =>
                        setF({ ...f, displayName: e.target.value })
                      }
                      placeholder="e.g. Riya…"
                      name="nickname"
                      autoComplete="nickname"
                      className={input}
                    />
                    </Field>
                  </div>
                  <Field label="What you do">
                  <input
                    value={f.role}
                    onChange={(e) => setF({ ...f, role: e.target.value })}
                    placeholder="e.g. frontend dev…"
                    autoComplete="off"
                    className={input}
                  />
                  </Field>
                  <SkillPicker value={skills} onChange={setSkills} />
                  <label className="flex items-center gap-3 text-sm">
                    free hours / week
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={f.hours}
                      onChange={(e) =>
                        setF({ ...f, hours: Number(e.target.value) || 1 })
                      }
                      className="w-20 rounded-xl border border-ink/10 px-2 py-1.5"
                    />
                  </label>
                </>
              )}
              <Field label="Password">
              <input
                type="password"
                value={f.password}
                onChange={(e) => setF({ ...f, password: e.target.value })}
                placeholder={mode === "login" ? "your password…" : "6+ characters…"}
                name="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                className={input}
                onKeyDown={(e) => e.key === "Enter" && go()}
              />
              </Field>
              {mode === "signup" && (
                <p className="text-[11px] text-ink/50">
                  your profile is public in the directory (your email
                  isn&apos;t). use a nickname, and don&apos;t add real personal
                  details.
                </p>
              )}
              {err && <p className="text-sm font-bold text-pink">{err}</p>}
              <button
                disabled={busy}
                onClick={go}
                className="w-full rounded-full bg-pink py-3 font-black text-cream transition hover:scale-[1.02] disabled:opacity-50"
              >
                {busy ? "…" : mode === "login" ? "log in" : "create my profile"}
              </button>
              {mode === "login" && (
                <button
                  onClick={() => setMode("forgot")}
                  className="w-full text-xs font-bold text-ink/55 underline"
                >
                  forgot password?
                </button>
              )}
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}

/* ───────────────────────── logged-in view ───────────────────────── */

type MeData = {
  profile: PublicProfile;
  account: { email: string | null; hasRecovery: boolean; mustChangePassword?: boolean };
  invites: Invite[];
  teams: MyTeam[];
};
type Task = TeamSnapshot["tasks"][number];

function Dashboard({ username }: { username: string }) {
  const [data, setData] = useState<MeData | null>(null);
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState<{
    team: MyTeam;
    task: Task;
  } | null>(null);
  const [burst, setBurst] = useState(0);
  const [welcome, setWelcome] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [swapping, setSwapping] = useState<{ team: MyTeam; task: Task } | null>(null);
  const [bellOpen, setBellOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setSlot(document.getElementById("member-header-slot")), 0);
    return () => clearTimeout(t);
  }, []);
  const jump = useCallback((id: string) => {
    setBellOpen(false);
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }, []);
  const notes = useMemo(
    () =>
      data
        ? memberNotes(username, data.invites, data.teams, {
            swaps: () => jump("swaps"),
            invites: () => jump("join-requests"),
            task: (teamId) => jump(`team-${teamId}`),
          })
        : [],
    [data, username, jump],
  );
  const { unread, seen, markAll } = useUnread(`member-${username}`, notes);

  const say = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 3500);
  }, []);

  const load = useCallback(async () => {
    try {
      const d = await social<MeData>("me", { username });
      setData(d);
      setErr("");
      // celebrate work that got approved since the last visit
      const seenKey = `loadout-seen-approved-${username}`;
      const stats = funStats(username, d.teams, d.profile.accountType);
      const seenRaw = localStorage.getItem(seenKey);
      const seen = new Set<string>(
        seenRaw ? JSON.parse(seenRaw) : stats.approvedIds,
      );
      const fresh = stats.approvedIds.filter((id) => !seen.has(id));
      if (fresh.length) {
        setBurst((b) => b + 1);
        sfx("win");
        say(fresh.length === 1 ? "your work got approved! 🎉 XP added" : `${fresh.length} tasks approved! 🎉 XP added`);
      }
      localStorage.setItem(seenKey, JSON.stringify(stats.approvedIds));
      // kudos and level-ups since last time
      const kKey = `loadout-seen-kudos-${username}`;
      const lKey = `loadout-seen-level-${username}`;
      const seenK = Number(localStorage.getItem(kKey) ?? stats.kudosReceived);
      const seenL = Number(localStorage.getItem(lKey) ?? stats.level);
      if (stats.kudosReceived > seenK && !fresh.length) {
        sfx("coin");
        say(`your lead sent you kudos! +${(stats.kudosReceived - seenK) * 5} XP`);
      }
      if (stats.level > seenL) {
        setBurst((b) => b + 1);
        sfx("levelup");
        setTimeout(() => say(`LEVEL UP! you're level ${stats.level}: ${stats.levelName} 🚀`), fresh.length ? 3600 : 0);
      }
      localStorage.setItem(kKey, String(stats.kudosReceived));
      localStorage.setItem(lKey, String(stats.level));
    } catch (e) {
      if (e instanceof SocialFail && (e.status === 401 || e.status === 404))
        session.clear();
      else setErr("can't reach the directory right now");
    }
  }, [username, say]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, 10_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  async function respond(invite: Invite, accept: boolean) {
    try {
      await social(
        "invites",
        { username, inviteId: invite.id, accept },
        "PATCH",
      );
      if (accept) {
        setBurst((b) => b + 1);
        sfx("levelup");
        setWelcome(invite.teamName);
      }
    } catch (e) {
      say(e instanceof SocialFail ? e.message : "couldn't answer that request");
    }
    load();
  }

  if (!data)
    return (
      <p className="py-20 text-center text-sm text-ink/50">
        {err || "loading…"}
      </p>
    );
  // accounts made before emails existed add one before carrying on
  if (!data.account?.email)
    return <EmailGate username={username} onSaved={load} />;
  const pending = data.invites.filter((i) => i.status === "pending");
  const inTeam = data.teams.length > 0;
  const stats = funStats(username, data.teams, data.profile.accountType);
  const p = data.profile;
  const swapsForMe = data.teams.flatMap((t) => t.swaps).filter((w) => w.toUsername === username && w.status === "pending").length;
  // open swaps sit near the top; with nothing open, the section moves under the tasks
  const swapsOpen = data.teams.some((t) => t.swaps.some((w) => w.status === "pending"));

  return (
    <div>
      {slot &&
        createPortal(
          <>
            {inTeam && (
              <button
                onClick={() => jump("swaps")}
                className="hidden items-center gap-1.5 rounded-full border border-cream/50 px-2.5 py-1 text-xs font-bold hover:bg-cream/20 sm:flex"
              >
                <Repeat size={13} aria-hidden /> swap requests
                {swapsForMe > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-cream px-1 text-[10px] font-black text-pink">{swapsForMe}</span>}
              </button>
            )}
            <BellButton count={unread.length} onClick={() => setBellOpen(true)} className="hidden sm:flex" />
            <PhoneMenu
              items={[
                { label: "Notifications", icon: <Bell size={18} />, count: unread.length, strong: true, run: () => setBellOpen(true) },
                ...(inTeam ? [{ label: "Swap requests", icon: <Repeat size={18} />, count: swapsForMe, strong: true, run: () => jump("swaps") }] : []),
                ...(pending.length || !inTeam ? [{ label: "Join requests", icon: <Mail size={18} />, count: pending.length, run: () => jump("join-requests") }] : []),
                ...(inTeam ? [{ label: "My tasks", icon: <ListChecks size={18} />, run: () => jump(`team-${data.teams[0].invite.teamId}`) }] : []),
                { label: "My account", icon: <User size={18} />, run: () => jump("account") },
                {
                  label: `Log out @${username}`,
                  icon: <LogOut size={18} />,
                  run: async () => {
                    await social("logout", { username }).catch(() => null);
                    session.clear();
                  },
                },
              ]}
            />
          </>,
          slot,
        )}
      <NotificationsPanel open={bellOpen} close={() => setBellOpen(false)} notes={notes} seen={seen} markAll={markAll} />
      <Confetti burst={burst} />
      <div aria-live="polite" role="status" className="sr-only">{toast}</div>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-cream shadow-2xl"
          >
            {toast}
          </motion.div>
        )}
        {welcome && <Welcome team={welcome} close={() => setWelcome(null)} />}
      </AnimatePresence>

      {/* hero: plain until you join a team, then it lights up */}
      {inTeam ? (
        <div className="grain relative overflow-hidden rounded-[36px] bg-pink p-6 text-cream sm:p-8">
          <div className="blob-bg absolute inset-0 opacity-60" />
          <div className="ribs absolute inset-0 opacity-40" />
          <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <div className="flex items-center gap-4">
              <motion.div
                animate={{ rotate: [0, -6, 6, 0] }}
                transition={{ repeat: Infinity, duration: 4 }}
              >
                <Avatar emoji={p.emoji} size={60} ring="#7ff5cf" />
              </motion.div>
              <div className="min-w-0">
                <h1 className="display text-[clamp(28px,5vw,64px)] break-words [overflow-wrap:anywhere]">
                  yo {p.displayName.toLowerCase()}
                </h1>
                <p className="text-sm text-cream/80">
                  @{p.username} ·{" "}
                  {p.accountType === "employee"
                    ? `💼 ${p.employer ? `at ${p.employer.teamName}` : "employee"}`
                    : `🎓 student · ${data.teams.length} group${data.teams.length > 1 ? "s" : ""}`}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="rounded-[24px] bg-cream/15 px-4 py-3 text-center backdrop-blur">
                <div className="display text-4xl">{stats.streak}🔥</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cream/75">
                  day streak
                </div>
              </div>
              <div className="min-w-[170px] rounded-[24px] bg-cream px-4 py-3 text-ink">
                <div className="flex items-baseline justify-between">
                  <span className="display text-3xl">lvl {stats.level}</span>
                  <span className="text-xs font-black text-pink">
                    {stats.xp} XP
                  </span>
                </div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-ink/50">
                  {stats.levelName}
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-pink to-mint-deep"
                    initial={{ width: 0 }}
                    animate={{ width: `${stats.progress}%` }}
                    transition={{ type: "spring", stiffness: 60 }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-ink/45">
                  {100 - stats.progress} XP to level {stats.level + 1}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <Avatar emoji={p.emoji} size={64} ring="#fefdfe" />
          <div>
            <h1 className="display text-[clamp(36px,5vw,64px)] text-ink">
              yo {p.displayName.toLowerCase()}
            </h1>
            <p className="text-sm text-ink/55">
              @{p.username} ·{" "}
              {p.accountType === "employee" ? "💼 employee" : "🎓 student"} ·{" "}
              {p.hoursPerWeek}h/week
            </p>
          </div>
        </div>
      )}

      {/* join requests */}
      {(pending.length > 0 || !inTeam) && (
        <section id="join-requests" className="mt-10 scroll-mt-6">
          <h2 className="display-soft text-2xl">
            join requests{" "}
            {pending.length > 0 && (
              <span className="text-pink">· {pending.length}</span>
            )}
          </h2>
          {pending.length === 0 ? (
            <p className="mt-3 text-sm text-ink/55">
              no requests right now. share your <b>@{p.username}</b> with your{" "}
              {p.accountType === "employee" ? "firm" : "group lead"}.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <AnimatePresence>
                {pending.map((i, n) => (
                  <motion.div
                    key={i.id}
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="grain relative overflow-hidden rounded-[28px] bg-ink p-5 text-cream"
                    style={{ rotate: `${n % 2 ? 0.8 : -0.8}deg` }}
                  >
                    <div className="ribs absolute inset-0 opacity-30" />
                    <div className="relative">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-mint">
                        {i.teamMode === "firm" ? "firm" : "student group"}
                      </div>
                      <div className="display mt-1 text-3xl">{i.teamName}</div>
                      <p className="mt-2 text-sm text-cream/80">
                        {i.fromEmoji} {i.fromName} wants you on the team.
                      </p>
                      {p.accountType === "employee" &&
                        p.employer &&
                        i.teamMode === "firm" && (
                          <p className="mt-2 text-xs text-pink-soft">
                            you&apos;re at {p.employer.teamName}. they need to
                            remove you before you can join another firm.
                          </p>
                        )}
                      <div className="mt-4 flex gap-2">
                        <button
                          onClick={() => respond(i, true)}
                          className="flex items-center gap-1 rounded-full bg-mint px-4 py-2 text-sm font-black text-ink"
                        >
                          <Check size={15} /> accept
                        </button>
                        <button
                          onClick={() => respond(i, false)}
                          className="flex items-center gap-1 rounded-full border-2 border-cream/40 px-4 py-2 text-sm font-bold"
                        >
                          <X size={15} /> decline
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      )}

      {inTeam && swapsOpen && (
        <SwapRequests teams={data.teams} username={username} reload={load} say={say} />
      )}

      {inTeam && (
        <>
          {/* do this next */}
          <section className="mt-8">
            {stats.nextUp ? (
              <motion.div
                whileHover={{ rotate: -0.5 }}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] border-2 border-dashed border-pink bg-white p-5"
              >
                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider text-pink">
                    {stats.nextUp.task.status === "changes"
                      ? "↩ sent back: fix this first"
                      : "⚡ do this next"}
                  </div>
                  <div className="mt-1 text-xl font-black">
                    {stats.nextUp.task.title}
                  </div>
                  <div className="text-xs text-ink/55">
                    {stats.nextUp.team.invite.teamName} · ~
                    {stats.nextUp.task.estimateHours}h · due day{" "}
                    {stats.nextUp.task.dueInDays} · worth ~
                    {20 + Math.round(stats.nextUp.task.estimateHours * 2)} XP
                  </div>
                </div>
                <button
                  onClick={() =>
                    setSubmitting({
                      team: stats.nextUp!.team,
                      task: stats.nextUp!.task,
                    })
                  }
                  className="flex items-center gap-1.5 rounded-full bg-pink px-5 py-2.5 font-black text-cream shadow-lg shadow-pink/30"
                >
                  <Send size={15} /> submit it
                </button>
              </motion.div>
            ) : (
              <div className="rounded-[28px] bg-mint/40 p-5 text-sm font-bold">
                nothing waiting on you. you&apos;re all caught up 😌
              </div>
            )}
          </section>

          {/* badges + hype feed */}
          <section className="mt-8 grid gap-5 lg:grid-cols-[1fr_340px]">
            <div className="card p-5">
              <div className="display-soft text-xl">badges</div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {stats.badges.map((b) => (
                  <motion.div
                    key={b.id}
                    whileHover={{ scale: 1.05, rotate: b.unlocked ? -3 : 0 }}
                    title={b.how}
                    className={`rounded-[20px] p-3 text-center ${b.unlocked ? "bg-pink/10" : "bg-ink/4 opacity-45 grayscale"}`}
                  >
                    <div className="text-3xl">{b.emoji}</div>
                    <div className="mt-1 text-xs font-black">{b.name}</div>
                    <div className="text-[10px] text-ink/50">
                      {b.unlocked ? "unlocked" : b.how}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
            <div className="card p-5">
              <div className="display-soft text-xl">hype feed</div>
              {stats.shipped.length === 0 ? (
                <p className="mt-3 text-sm text-ink/55">
                  nothing shipped yet. be the first one on the board 👀
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {stats.shipped.map((s) => {
                    const counts = REACTIONS.map((e) => [e, Object.values(s.reactions).filter((x) => x === e).length] as const);
                    const mine = s.reactions[username];
                    return (
                      <li key={`${s.teamId}-${s.id}`} className="text-sm">
                        <div className="flex items-start gap-2">
                          <span className="text-lg">{s.emoji}</span>
                          <span>
                            <b>{s.who}</b> shipped <b>{s.title}</b> <span className="text-ink/45">· {s.team}</span>
                            {s.kudos.length > 0 && <span className="ml-1">{s.kudos.join("")}</span>}
                          </span>
                        </div>
                        <div className="mt-1 ml-7 flex gap-1.5">
                          {counts.map(([e, n]) => (
                            <motion.button
                              key={e}
                              whileTap={{ scale: 1.4 }}
                              disabled={s.who === "you"}
                              onClick={async () => {
                                sfx("pop");
                                await social("react", { username, teamId: s.teamId, taskId: s.id, emoji: e }).catch(() => null);
                                load();
                              }}
                              className={`rounded-full px-2 py-0.5 text-xs font-bold transition ${mine === e ? "bg-pink text-cream" : "bg-ink/5"} ${s.who === "you" ? "cursor-default" : "hover:bg-pink/20"}`}
                            >
                              {e} {n > 0 ? n : ""}
                            </motion.button>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {data.teams.map((team) => (
            <TeamSpace
              key={team.invite.id}
              team={team}
              username={username}
              onSubmit={(task) => setSubmitting({ team, task })}
              onSwap={(task) => setSwapping({ team, task })}
              reload={load}
              say={say}
            />
          ))}
          {!swapsOpen && (
            <SwapRequests teams={data.teams} username={username} reload={load} say={say} />
          )}
        </>
      )}

      <AccountCard
        username={username}
        email={data.account.email}
        onChanged={load}
      />

      <AnimatePresence>
        {swapping && (
          <SwapModal
            team={swapping.team}
            task={swapping.task}
            username={username}
            close={() => setSwapping(null)}
            done={(msg) => {
              setSwapping(null);
              sfx("pop");
              say(msg);
              load();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {submitting && (
          <SubmitModal
            username={username}
            team={submitting.team}
            task={submitting.task}
            close={() => setSubmitting(null)}
            done={(clean) => {
              setSubmitting(null);
              setBurst((b) => b + 1);
              sfx("coin");
              say(
                clean
                  ? "sent! +20 XP (clean first try ✨)"
                  : "sent! +10 XP. your lead will review it",
              );
              load();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Welcome({ team, close }: { team: string; close: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={close}
      className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.6, rotate: -8 }}
        animate={{ scale: 1, rotate: -2 }}
        transition={{ type: "spring", stiffness: 180, damping: 12 }}
        onClick={(e) => e.stopPropagation()}
        className="grain relative w-full max-w-md overflow-hidden rounded-[36px] bg-pink p-8 text-center text-cream"
      >
        <div className="ribs absolute inset-0 opacity-40" />
        <div className="relative">
          <div className="text-6xl">🎟️</div>
          <div className="mt-2 text-xs font-bold uppercase tracking-widest text-mint">
            badge unlocked · +15 XP
          </div>
          <div className="display mt-3 text-5xl">you&apos;re in.</div>
          <p className="mt-3 text-cream/85">
            welcome to <b>{team}</b>. your tasks show up here as soon as the
            plan is approved. ship them, stack XP, keep the streak alive 🔥
          </p>
          <button
            onClick={close}
            className="mt-6 rounded-full bg-mint px-6 py-3 font-black text-ink transition hover:scale-105"
          >
            let&apos;s go →
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

const STATUS: Record<string, [string, string]> = {
  todo: ["up next", "bg-ink/8 text-ink/70"],
  doing: ["in progress", "bg-amber-100 text-amber-800"],
  submitted: ["waiting for review", "bg-sky-100 text-sky-800"],
  changes: ["changes asked", "bg-pink/15 text-pink"],
  approved: ["done ✓", "bg-mint text-ink"],
};

function TeamSpace({
  team,
  username,
  onSubmit,
  onSwap,
  reload,
  say,
}: {
  team: MyTeam;
  username: string;
  onSubmit: (t: Task) => void;
  onSwap: (t: Task) => void;
  reload: () => void;
  say: (s: string) => void;
}) {
  async function stuck(t: Task, on: boolean) {
    const reason = on ? await ask({ title: `What's blocking “${t.title}”?`, body: "Your lead sees this straight away.", input: { label: "What's in the way", placeholder: "e.g. waiting for the menu data from Kabir…" }, confirm: "Ask for help" }) : "";
    if (on && !reason) return;
    try {
      await social("stuck", { username, teamId: team.invite.teamId, taskId: t.id, reason: reason || undefined });
      say(on ? "flagged 🆘 your lead's been told" : "nice, unblocked 💪");
      reload();
    } catch (e) {
      say(e instanceof SocialFail ? e.message : "couldn't send that");
    }
  }
  const snap = team.snapshot;
  const mine = (snap?.tasks ?? []).filter(
    (t) => t.assigneeId === memberIdFor(username),
  );
  const project = (id: string) =>
    snap?.projects.find((p) => p.id === id)?.title ?? "";
  const board = squadBoard(team, username);
  const done = mine.filter((t) => t.status === "approved").length;
  return (
    <section id={`team-${team.invite.teamId}`} className="mt-12 scroll-mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="display text-4xl text-ink">{team.invite.teamName}</h2>
        <span className="text-xs text-ink/45">
          {team.invite.teamMode === "firm" ? "💼 firm" : "🎓 group"} · {done}/
          {mine.length} of your tasks done
        </span>
      </div>
      <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_300px]">
        <div>
          {mine.length === 0 ? (
            <p className="card p-5 text-sm text-ink/55">
              you&apos;re in. no tasks sent to you yet: they show up here once
              your lead approves the plan.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {mine.map((t, i) => {
                const sub = team.submissions.find((s) => s.taskId === t.id);
                const waiting =
                  sub && (t.status === "todo" || t.status === "doing");
                const [label, cls] = STATUS[waiting ? "submitted" : t.status];
                const canSubmit =
                  t.status === "changes" ||
                  (!sub && t.status !== "approved" && t.status !== "submitted");
                return (
                  <motion.div
                    key={t.id}
                    whileHover={{ y: -4, rotate: i % 2 ? 0.6 : -0.6 }}
                    className={`card p-5 ${t.status === "approved" ? "ring-2 ring-mint" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-pink">
                        {project(t.projectId)} · {t.phase}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${cls}`}
                      >
                        {label}
                      </span>
                    </div>
                    <div className="mt-1 text-lg font-black">{t.title}</div>
                    <p className="mt-1 text-sm text-ink/60">{t.description}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ink/50">
                      ~{t.estimateHours}h · due day {t.dueInDays} ·{" "}
                      <span className="font-bold text-pink">
                        +{20 + Math.round(t.estimateHours * 2)} XP
                      </span>
                      {(() => {
                        if (t.status === "approved" || waiting) return null;
                        const due = dueLabel(daysLeft(snap?.projects.find((p) => p.id === t.projectId)?.createdAt, t.dueInDays));
                        return due && <span className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${due[1]}`}>{due[0]}</span>;
                      })()}
                    </div>
                    <ul className="mt-3 space-y-1 text-sm">
                      {t.definitionOfDone.map((d) => (
                        <li key={d}>◆ {d}</li>
                      ))}
                    </ul>
                    {t.adminNote && t.status === "changes" && (
                      <p className="mt-3 rounded-2xl bg-pink/10 p-3 text-sm">
                        💬 {t.adminNote}
                      </p>
                    )}
                    {t.kudos && t.kudos.length > 0 && (
                      <div className="mt-3 rounded-2xl bg-mint/40 px-3 py-2 text-sm font-bold">
                        kudos from your lead: <span className="text-lg">{t.kudos.join("")}</span> <span className="text-xs text-ink/50">+{t.kudos.length * 5} XP</span>
                      </div>
                    )}
                    {team.stuck?.[t.id] && canSubmit && (
                      <div className="mt-3 rounded-2xl bg-pink/10 p-3 text-sm">
                        🆘 you flagged: <b>{team.stuck[t.id].reason}</b>
                      </div>
                    )}
                    {(() => {
                      const w = team.swaps.find((x) => x.status === "pending" && (x.taskId === t.id || x.backTaskId === t.id));
                      return w ? (
                        <div className="mt-3 rounded-2xl bg-sky-100 px-3 py-2 text-sm text-sky-900">
                          🔁 {w.fromUsername === username ? `waiting for ${w.toName.split(" ")[0]} to answer your swap request` : `${w.fromName.split(" ")[0]} wants to swap this`}
                        </div>
                      ) : null;
                    })()}
                    {canSubmit && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button onClick={() => onSubmit(t)} className="flex items-center gap-1.5 rounded-full bg-pink px-4 py-2 text-sm font-black text-cream">
                          <Send size={14} /> {t.status === "changes" ? "resubmit" : "submit"}
                        </button>
                        <button onClick={() => stuck(t, !team.stuck?.[t.id])} className="rounded-full border-2 border-ink/15 px-4 py-2 text-sm font-bold">
                          {team.stuck?.[t.id] ? "I'm unstuck ✓" : "I'm stuck 🆘"}
                        </button>
                        {canSwap(team, t, username) && (
                          <button onClick={() => onSwap(t)} className="flex items-center gap-1.5 rounded-full border-2 border-ink/15 px-4 py-2 text-sm font-bold hover:border-pink" title="Ask a teammate to take this or trade tasks with you">
                            <Repeat size={14} aria-hidden /> swap
                          </button>
                        )}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
        <div className="card h-fit p-5">
          <div className="display-soft text-lg">squad board</div>
          <p className="text-[11px] text-ink/45">
            share of their own plate done, so it&apos;s fair whoever has more
            work
          </p>
          {board.length === 0 ? (
            <p className="mt-3 text-xs text-ink/50">no tasks handed out yet.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {board.map((m, i) => (
                <li
                  key={m.id}
                  className={`rounded-2xl p-2 ${m.isMe ? "bg-pink/8" : ""}`}
                >
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-5 text-center">
                      {i === 0 && m.pct > 0 ? (
                        "👑"
                      ) : (
                        <span className="text-xs text-ink/40">{i + 1}</span>
                      )}
                    </span>
                    <span>{m.emoji}</span>
                    <span className="flex-1 truncate font-bold">
                      {m.isMe ? "you" : m.name}
                    </span>
                    <span className="text-xs font-black">
                      {m.done}/{m.total}
                    </span>
                  </div>
                  <div className="mt-1 ml-7 h-1.5 overflow-hidden rounded-full bg-ink/8">
                    <motion.div
                      className={`h-full rounded-full ${m.isMe ? "bg-pink" : "bg-mint-deep"}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${m.pct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function SubmitModal({
  username,
  team,
  task,
  close,
  done,
}: {
  username: string;
  team: MyTeam;
  task: Task;
  close: () => void;
  done: (clean: boolean) => void;
}) {
  const [content, setContent] = useState("");
  const [link, setLink] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function check() {
    setErr("");
    if (!content.trim() && !link.trim())
      return setErr("add a note or a link about what you did");
    if (link && !/^https?:\/\//.test(link))
      return setErr("links start with http:// or https://");
    setBusy(true);
    const r = await callAI<ReviewOut>(
      "review",
      {
        title: task.title,
        description: task.description,
        definitionOfDone: task.definitionOfDone,
        content,
        link,
      },
      () => offlineReview(task.definitionOfDone, content, link),
    ).catch(() => null);
    setReview(r ? { ...r.data, source: r.source } : null);
    setBusy(false);
  }

  async function send() {
    setBusy(true);
    try {
      await social("submit", {
        username,
        teamId: team.invite.teamId,
        taskId: task.id,
        content,
        link,
        review,
      });
      done(review?.verdict === "ready");
    } catch (e) {
      setErr(e instanceof SocialFail ? e.message : "couldn't send it");
      setBusy(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={close}
      className="fixed inset-0 z-40 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ y: 40, scale: 0.95 }}
        animate={{ y: 0, scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="grain relative max-h-[90vh] w-full max-w-lg overflow-auto rounded-[34px] bg-pink p-6 text-cream"
      >
        <div className="ribs absolute inset-0 opacity-40" />
        <div className="relative">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-cream/70">
                submit to {team.invite.teamName}
              </div>
              <div className="display mt-1 text-3xl">{task.title}</div>
            </div>
            <button onClick={close} aria-label="Close" className="rounded-full bg-cream/20 p-1.5">
              <X size={16} aria-hidden />
            </button>
          </div>
          {!review ? (
            <div className="mt-5 space-y-3">
              <Field label="What did you do?" light>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={4}
                placeholder="mention each “done means” point…"
                className="w-full rounded-2xl bg-cream p-3 text-sm text-ink"
              />
              </Field>
              <Field label="Link to your work (optional)" light>
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://…"
                type="url"
                inputMode="url"
                className="w-full rounded-2xl bg-cream px-3 py-2.5 text-sm text-ink"
              />
              </Field>
              {err && <p className="text-sm font-bold text-mint">{err}</p>}
              <button
                disabled={busy}
                onClick={check}
                className="w-full rounded-full bg-ink py-3 font-black text-cream disabled:opacity-50"
              >
                {busy ? "checking…" : "check it before i send"}
              </button>
            </div>
          ) : (
            <div className="mt-5 rounded-[24px] bg-cream p-4 text-ink">
              <div className="flex items-center justify-between">
                <span className="font-black">AI pre-review</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${review.verdict === "ready" ? "bg-mint" : "bg-amber-100 text-amber-800"}`}
                >
                  {review.verdict === "ready" ? "looks ready" : "needs work"}
                </span>
              </div>
              <p className="mt-2 text-sm italic text-ink/70">
                “{review.summary}”
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {review.checklist.map((c) => (
                  <li key={c.item}>
                    {c.met ? "✅" : "⭕"} <b>{c.item}</b>
                    <div className="pl-6 text-xs text-ink/55">{c.note}</div>
                  </li>
                ))}
              </ul>
              {err && <p className="mt-2 text-sm font-bold text-pink">{err}</p>}
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => setReview(null)}
                  className="flex-1 rounded-full border-2 border-ink/15 py-2.5 text-sm font-bold"
                >
                  fix it first
                </button>
                <button
                  disabled={busy}
                  onClick={send}
                  className="flex-1 rounded-full bg-pink py-2.5 text-sm font-black text-cream disabled:opacity-50"
                >
                  {review.verdict === "ready" ? "send it" : "send anyway"}
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
