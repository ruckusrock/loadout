"use client";

import { ConsentCheck, CONSENT_MSG } from "@/components/ConsentCheck";
import { Field } from "@/components/Field";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Building2, GraduationCap, Sparkles, X } from "lucide-react";
import ShaderBg from "@/components/ShaderBg";
import { SourceTag, Squiggle } from "@/components/bits";
import { useStore } from "@/lib/store";
import { uid } from "@/lib/engine";
import { callAI, UserError } from "@/lib/ai/client";
import { offlineSetup } from "@/lib/ai/offline";
import type { SetupOut } from "@/lib/ai/schemas";
import type { FirmProfile, Mode, Skill, StudentProfile, Workspace, WorkspaceConfig } from "@/lib/types";
import { SkillPicker } from "@/components/SkillPicker";
import { RecoveryCodeCard } from "@/components/member/Account";
import { session, social, SocialFail, useSession } from "@/lib/social/client";

// same rule as the @username directory
const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

const blankFirm: FirmProfile = {
  firmName: "",
  industry: "",
  size: "",
  location: "",
  whatWeDo: "",
  services: "",
  method: "Agile sprints",
  sprintLength: "2 weeks",
  workingDays: "Mon–Fri",
  departments: "",
  approvalStages: "",
  maxWeeklyHours: 40,
  overloadThreshold: 110,
};

type Field = { key: keyof FirmProfile; label: string; placeholder: string; long?: boolean; options?: string[]; number?: boolean; required?: boolean };

const FIRM_STEPS: { title: string; blurb: string; fields: Field[] }[] = [
  {
    title: "the basics",
    blurb: "who are you?",
    fields: [
      { key: "firmName", label: "firm name", placeholder: "Acme Studio", required: true },
      { key: "industry", label: "industry", placeholder: "IT services, marketing agency, architecture…", required: true },
      { key: "size", label: "size", placeholder: "12 people", options: ["1–10 people", "11–50 people", "51–200 people", "200+ people"], required: true },
      { key: "location", label: "location / time zone", placeholder: "Mumbai, IST" },
    ],
  },
  {
    title: "what you do",
    blurb: "the AI reads this to tune everything.",
    fields: [
      { key: "whatWeDo", label: "describe your work", placeholder: "We design and build web and mobile apps for small businesses…", long: true, required: true },
      { key: "services", label: "services / typical projects", placeholder: "web apps, mobile apps, UI/UX, maintenance" },
    ],
  },
  {
    title: "how you work",
    blurb: "your rhythm.",
    fields: [
      { key: "method", label: "method", placeholder: "", options: ["Agile sprints", "Kanban", "Step-by-step phases", "Whatever works"], required: true },
      { key: "sprintLength", label: "sprint / cycle length", placeholder: "2 weeks" },
      { key: "workingDays", label: "working days & hours", placeholder: "Mon–Fri, 10–7" },
      { key: "approvalStages", label: "review / approval stages", placeholder: "code review, client approval" },
    ],
  },
  {
    title: "team + rules",
    blurb: "structure and the overload line.",
    fields: [
      { key: "departments", label: "departments / roles", placeholder: "Design, Engineering, QA" },
      { key: "maxWeeklyHours", label: "max hours per person per week", placeholder: "40", number: true },
      { key: "overloadThreshold", label: "warn when someone is above (%)", placeholder: "110", number: true },
    ],
  },
];

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <Onboarding />
    </Suspense>
  );
}

function Onboarding() {
  const router = useRouter();
  const addWorkspace = useStore((s) => s.addWorkspace);
  // the homepage cards link here with ?type=student or ?type=firm, so skip the "who's using this?" step
  const type = useSearchParams().get("type");
  const [mode, setMode] = useState<Mode | null>(type === "student" || type === "firm" ? type : null);
  const [step, setStep] = useState(0);
  const [firm, setFirm] = useState<FirmProfile>(blankFirm);
  const [student, setStudent] = useState<StudentProfile>({ teamName: "", institution: "", projectType: "School project" });
  const [me, setMe] = useState({ name: "", emoji: "🧢", role: "", hours: 6 });
  // the lead's @username account: needed unless they're already logged in on this browser
  const loggedIn = useSession();
  const [account, setAccount] = useState({ username: "", email: "", password: "" });
  // after a new account is made, its recovery code is shown once before the portal opens
  const [agreed, setAgreed] = useState(false);
  const [made, setMade] = useState<{ ws: Workspace; code: string } | null>(null);
  const [mySkills, setMySkills] = useState<Skill[]>([]);
  const [config, setConfig] = useState<(WorkspaceConfig & { source: "ai" | "offline"; checks: string[] }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const totalSteps = mode === "firm" ? FIRM_STEPS.length + 2 : 3; // + you + preview

  function validFirmStep() {
    const missing = FIRM_STEPS[step]?.fields.filter((f) => f.required && !String(firm[f.key]).trim());
    if (missing?.length) {
      setErr(`fill in: ${missing.map((m) => m.label).join(", ")}`);
      return false;
    }
    return true;
  }

  async function tune() {
    setBusy(true);
    setErr("");
    try {
      const profile = mode === "firm" ? firm : student;
      const r = await callAI<SetupOut>("setup", { mode, profile }, () => offlineSetup(mode!, firm.industry, firm.whatWeDo));
      const threshold = mode === "firm" && firm.overloadThreshold ? Math.min(150, Math.max(80, firm.overloadThreshold)) : r.data.overloadThreshold;
      setConfig({ ...r.data, overloadThreshold: threshold, source: r.source, checks: r.checks });
    } catch (e) {
      setErr(e instanceof UserError ? e.message : "couldn't tune it, try again");
    }
    setBusy(false);
  }

  async function next() {
    setErr("");
    if (mode === "firm" && step < FIRM_STEPS.length) {
      if (!validFirmStep()) return;
      setStep(step + 1);
      return;
    }
    if (mode === "student" && step === 0) {
      if (!student.teamName.trim()) return setErr("your team needs a name");
      setStep(1);
      return;
    }
    // "you" step → tune
    if (!me.name.trim()) return setErr("what should we call you? this is your nickname, shown to the team");
    if (!mySkills.length) return setErr("add at least one skill, so the AI knows which tasks suit you");
    if (loggedIn === undefined) return setErr("hold on a second…");
    if (!loggedIn) {
      const u = account.username.trim().toLowerCase().replace(/^@/, "");
      if (!USERNAME_RE.test(u)) return setErr("pick a username: 3-20 characters, lowercase letters, numbers, _ or .");
      if (!account.email.trim()) return setErr("add your email (it stays private, it's for password resets)");
      if (!/^\S+@\S+\.\S+$/.test(account.email.trim())) return setErr("enter a valid email, like you@gmail.com");
      if (account.password.length < 6) return setErr("password needs 6+ characters");
      if (!agreed) return setErr(CONSENT_MSG);
    }
    await tune();
    setStep(step + 1);
  }

  async function finish() {
    if (!config || !mode) return;
    const { source, checks: _checks, ...cfg } = config;
    void _checks;
    const ws: Workspace = {
      id: uid(),
      mode,
      name: mode === "firm" ? firm.firmName : student.teamName,
      firm: mode === "firm" ? firm : undefined,
      student: mode === "student" ? student : undefined,
      config: cfg,
      configSource: source,
      members: [
        {
          id: uid(),
          name: me.name.trim(),
          emoji: me.emoji || "🧢",
          role: me.role.trim() || (mode === "firm" ? cfg.vocabulary.admin : "Team lead"),
          isAdmin: true,
          hoursPerWeek: Math.max(1, me.hours),
          skills: mySkills,
          busyNote: "",
          learning: [],
        },
      ],
      projects: [],
      tasks: [],
      submissions: [],
      swaps: [],
      activity: [{ id: uid(), at: Date.now(), text: `Workspace ${source === "ai" ? "tuned by AI" : "set up from a template"}` }],
    };
    setErr("");
    setBusy(true);
    try {
      let username = loggedIn ?? "";
      let code = "";
      if (!loggedIn) {
        // make the account first, so the team is saved to it straight away
        const u = account.username.trim().toLowerCase().replace(/^@/, "");
        const r = await social<{ recoveryCode: string; profile: { username: string } }>("signup", {
          password: account.password,
          email: account.email.trim(),
          profile: {
            username: u,
            accountType: mode === "firm" ? "employee" : "student",
            displayName: me.name.trim(),
            emoji: me.emoji || "🧢",
            role: me.role.trim(),
            skills: mySkills,
            hoursPerWeek: Math.max(1, me.hours),
            learning: [],
          },
        });
        username = r.profile.username;
        code = r.recoveryCode;
        session.set(username);
      }
      const named: Workspace = { ...ws, leadAccount: username };
      await social("lead/save", { username, workspace: named });
      if (code) setMade({ ws: named, code });
      else {
        addWorkspace(named);
        router.push("/admin");
      }
    } catch (e) {
      setErr(e instanceof SocialFail ? e.message : "couldn't reach the server, try again");
    }
    setBusy(false);
  }

  const youStep = mode === "firm" ? FIRM_STEPS.length : 1;
  const previewStep = youStep + 1;

  return (
    <main className="grain relative min-h-screen overflow-hidden text-cream">
      <ShaderBg calm />
      <div className="grid-bg absolute inset-0" />
      <Squiggle className="absolute top-10 right-6 hidden w-48 md:block" variant={1} />

      <div className="relative z-10 mx-auto max-w-3xl px-5 py-8">
        <Link href="/" className="inline-flex items-center gap-1 text-sm font-bold text-cream/80 hover:text-cream">
          <ArrowLeft size={16} /> back
        </Link>

        <AnimatePresence mode="wait">
          {!mode ? (
            <motion.div key="pick" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <h1 className="display mt-10 text-[clamp(44px,9vw,110px)]">
                who&apos;s
                <br />
                using <span className="text-mint">this?</span>
              </h1>
              <div className="mt-10 grid gap-5 sm:grid-cols-2">
                {[
                  { m: "student" as Mode, icon: <GraduationCap size={28} />, t: "student project team", d: "quick 2-minute setup. exam-aware hours, simple words, a ledger for grading.", tilt: -2 },
                  { m: "firm" as Mode, icon: <Building2 size={28} />, t: "firm / organisation", d: "full firm profile. the app reads it and tunes phases, skills, words and rules to you.", tilt: 2 },
                ].map((o) => (
                  <motion.button
                    key={o.m}
                    whileHover={{ rotate: 0, scale: 1.03 }}
                    style={{ rotate: `${o.tilt}deg` }}
                    onClick={() => {
                      setMode(o.m);
                      setStep(0);
                    }}
                    className="glass rounded-[32px] p-6 text-left"
                  >
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-mint text-ink">{o.icon}</span>
                    <div className="display-soft mt-6 text-3xl">{o.t}</div>
                    <p className="mt-2 text-sm text-cream/85">{o.d}</p>
                    <div className="mt-6 inline-flex items-center gap-1 rounded-full bg-cream px-4 py-2 text-sm font-black text-pink">
                      this one <ArrowRight size={16} />
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div key={`${mode}-${step}`} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="mt-8">
              <div className="flex items-center gap-3">
                <button onClick={() => (step === 0 ? setMode(null) : setStep(step - 1))} className="rounded-full bg-cream/20 p-2">
                  <ArrowLeft size={16} />
                </button>
                <div className="flex flex-1 gap-1.5">
                  {Array.from({ length: totalSteps }).map((_, i) => (
                    <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-mint" : "bg-cream/25"}`} />
                  ))}
                </div>
                <span className="text-xs font-bold text-cream/70">{mode === "firm" ? "firm profile" : "student team"}</span>
              </div>

              <div className="glass mt-6 rounded-[34px] p-6 text-ink sm:p-8">
                {/* FIRM STEPS */}
                {mode === "firm" && step < FIRM_STEPS.length && (
                  <>
                    <h2 className="display text-5xl text-cream drop-shadow">{FIRM_STEPS[step].title}</h2>
                    <p className="mt-1 text-cream/85">{FIRM_STEPS[step].blurb}</p>
                    <div className="mt-6 space-y-4">
                      {FIRM_STEPS[step].fields.map((f) => (
                        <label key={f.key} className="block">
                          <span className="text-xs font-black uppercase tracking-widest text-cream">
                            {f.label} {f.required && <span className="text-mint">*</span>}
                          </span>
                          {f.options ? (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {f.options.map((o) => (
                                <button key={o} type="button" onClick={() => setFirm({ ...firm, [f.key]: o })} className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${firm[f.key] === o ? "bg-ink text-cream" : "bg-cream/90"}`}>
                                  {o}
                                </button>
                              ))}
                            </div>
                          ) : f.long ? (
                            <textarea value={String(firm[f.key])} onChange={(e) => setFirm({ ...firm, [f.key]: e.target.value })} rows={4} placeholder={f.placeholder} className="mt-2 w-full rounded-2xl bg-cream px-4 py-3 text-sm placeholder:text-ink/35" />
                          ) : (
                            <input
                              type={f.number ? "number" : "text"}
                              value={String(firm[f.key])}
                              onChange={(e) => setFirm({ ...firm, [f.key]: f.number ? Number(e.target.value) || 0 : e.target.value })}
                              placeholder={f.placeholder}
                              className="mt-2 w-full rounded-2xl bg-cream px-4 py-3 text-sm placeholder:text-ink/35"
                            />
                          )}
                        </label>
                      ))}
                    </div>
                    <p className="mt-4 text-xs text-cream/70">tip: you can start with a small made-up firm and edit it later.</p>
                  </>
                )}

                {/* STUDENT STEP */}
                {mode === "student" && step === 0 && (
                  <>
                    <h2 className="display text-5xl text-cream drop-shadow">your team</h2>
                    <div className="mt-6 space-y-4">
                      <Field label="Team name (required)" light><input value={student.teamName} onChange={(e) => setStudent({ ...student, teamName: e.target.value })} placeholder="e.g. Byte Squad…" autoComplete="off" className="w-full rounded-2xl bg-cream px-4 py-3 font-bold placeholder:text-ink/35" /></Field>
                      <Field label="School or college (optional)" light><input value={student.institution} onChange={(e) => setStudent({ ...student, institution: e.target.value })} placeholder="e.g. Greenfield High School…" autoComplete="off" className="w-full rounded-2xl bg-cream px-4 py-3 placeholder:text-ink/35" /></Field>
                      <div className="flex flex-wrap gap-2">
                        {["School project", "Hackathon", "College club", "Competition"].map((t) => (
                          <button key={t} onClick={() => setStudent({ ...student, projectType: t })} className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${student.projectType === t ? "bg-ink text-cream" : "bg-cream/90"}`}>
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* YOU STEP */}
                {step === youStep && (
                  <>
                    <h2 className="display text-5xl text-cream drop-shadow">and you?</h2>
                    <p className="mt-1 text-cream/85">you&apos;re the {mode === "firm" ? "admin (manager)" : "team lead"}. add teammates after.</p>
                    <div className="mt-6 space-y-3">
                      <div className="flex gap-2">
                        <input value={me.emoji} aria-label="Your emoji" onChange={(e) => setMe({ ...me, emoji: e.target.value.slice(0, 2) })} className="w-16 self-end rounded-2xl bg-cream px-2 py-3 text-center text-xl" />
                        <Field label="Your nickname (required)" light className="flex-1"><input value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} placeholder="e.g. Aarav…" name="nickname" autoComplete="nickname" className="w-full rounded-2xl bg-cream px-4 py-3 font-bold placeholder:text-ink/35" /></Field>
                      </div>
                      {loggedIn === undefined ? null : loggedIn ? (
                        <p className="rounded-2xl bg-cream/20 px-4 py-3 text-sm text-cream">you&apos;re logged in as <b>@{loggedIn}</b>. this team will be saved to that account.</p>
                      ) : (
                        <div className="space-y-3 rounded-3xl bg-ink/25 p-4">
                          <p className="text-sm font-bold text-cream">make your account. you&apos;ll log in with it later to get back to this team.</p>
                          <Field label="Pick a username (required)" light>
                            <input value={account.username} onChange={(e) => setAccount({ ...account, username: e.target.value })} placeholder="e.g. aarav_lead…" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} className="w-full rounded-2xl bg-cream px-4 py-3 placeholder:text-ink/35" />
                          </Field>
                          <Field label="Email (private, only for password resets) (required)" light>
                            <input value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} placeholder="you@gmail.com…" type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} className="w-full rounded-2xl bg-cream px-4 py-3 placeholder:text-ink/35" />
                          </Field>
                          <Field label="Password, 6+ characters (required)" light>
                            <input value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} type="password" name="password" autoComplete="new-password" className="w-full rounded-2xl bg-cream px-4 py-3 placeholder:text-ink/35" />
                          </Field>
                          <ConsentCheck checked={agreed} onChange={setAgreed} invalid={!!err && !agreed} onDark />
                        </div>
                      )}
                      <Field label="Your role (optional)" light><input value={me.role} onChange={(e) => setMe({ ...me, role: e.target.value })} placeholder="e.g. team lead…" autoComplete="off" className="w-full rounded-2xl bg-cream px-4 py-3 placeholder:text-ink/35" /></Field>
                      <label className="flex items-center gap-3 text-sm font-bold text-cream">
                        hours you can do yourself / week
                        <input type="number" value={me.hours} onChange={(e) => setMe({ ...me, hours: Number(e.target.value) || 1 })} className="w-20 rounded-xl bg-cream px-3 py-2 text-ink" />
                      </label>
                      <SkillPicker value={mySkills} onChange={setMySkills} light />
                      <p className="text-xs text-cream/75">required. your skills help the AI decide which tasks to give you. you can change them later in the Team tab.</p>
                    </div>
                  </>
                )}

                {/* PREVIEW */}
                {step === previewStep && config && (
                  <>
                    <div className="flex items-center gap-2">
                      <h2 className="display text-4xl text-cream drop-shadow sm:text-5xl">here&apos;s your setup</h2>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <SourceTag source={config.source} />
                      <span className="text-sm text-cream/85">{config.summary}</span>
                    </div>
                    <div className="mt-5 space-y-4 rounded-3xl bg-cream p-5">
                      <Editable label="phases" items={config.phases} onChange={(phases) => setConfig({ ...config, phases })} />
                      <Editable label="skill library" items={config.skillLibrary} onChange={(skillLibrary) => setConfig({ ...config, skillLibrary })} />
                      <Editable label="workflow stages" items={config.workflowStages} onChange={(workflowStages) => setConfig({ ...config, workflowStages })} />
                      <div className="text-sm">
                        words: <b>{config.vocabulary.project}</b> → <b>{config.vocabulary.task}</b> → <b>{config.vocabulary.member}</b>, led by <b>{config.vocabulary.admin}</b>
                      </div>
                      <label className="block text-sm">
                        overload warning at <b>{config.overloadThreshold}%</b>
                        <input type="range" min={80} max={150} step={5} value={config.overloadThreshold} onChange={(e) => setConfig({ ...config, overloadThreshold: Number(e.target.value) })} className="mt-1 w-full accent-pink" />
                      </label>
                      {config.tips.map((t) => (
                        <div key={t} className="text-sm text-ink/70">
                          ✦ {t}
                        </div>
                      ))}
                      {config.checks.length > 0 && <div className="text-[11px] text-ink/50">🛠 {config.checks.join(" · ")}</div>}
                    </div>
                  </>
                )}

                {err && <div className="mt-4 rounded-xl bg-ink/40 px-3 py-2 text-sm text-cream">{err}</div>}

                {made && (
                  <div className="mt-6">
                    <RecoveryCodeCard
                      code={made.code}
                      title="save your recovery code"
                      onDone={() => {
                        addWorkspace(made.ws);
                        router.push("/admin");
                      }}
                    />
                  </div>
                )}

                <div className="mt-6">
                  {step === previewStep ? (
                    <button onClick={finish} disabled={busy || !!made} className="flex w-full items-center justify-center gap-2 rounded-full bg-mint py-3.5 font-black text-ink transition enabled:hover:scale-[1.02] disabled:opacity-70">
                      looks good, let&apos;s go <ArrowRight size={18} />
                    </button>
                  ) : (
                    <button onClick={next} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-cream py-3.5 font-black text-pink transition enabled:hover:scale-[1.02] disabled:opacity-70">
                      {step === youStep ? (
                        <>
                          <Sparkles size={18} className={busy ? "animate-spin" : ""} /> {busy ? "AI is tuning your workspace…" : "tune my workspace"}
                        </>
                      ) : (
                        <>
                          next <ArrowRight size={18} />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}

function Editable({ label, items, onChange }: { label: string; items: string[]; onChange: (v: string[]) => void }) {
  const [val, setVal] = useState("");
  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-widest text-ink/40">{label}</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((x) => (
          <span key={x} className="flex items-center gap-1 rounded-full bg-pink/10 py-1 pr-1.5 pl-2.5 text-xs font-bold text-pink">
            {x}
            <button onClick={() => onChange(items.filter((i) => i !== x))} className="rounded-full hover:bg-pink/20">
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && val.trim()) {
              onChange([...items, val.trim()]);
              setVal("");
            }
          }}
          placeholder="+ add"
          className="w-20 rounded-full bg-ink/5 px-2.5 py-1 text-xs"
        />
      </div>
    </div>
  );
}
