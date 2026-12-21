"use client";

import { ConsentCheck, CONSENT_MSG } from "@/components/ConsentCheck";
import { Field } from "@/components/Field";
import { useState } from "react";
import { motion } from "motion/react";
import { SkillPicker } from "@/components/SkillPicker";
import { ForgotPassword, RecoveryCodeCard } from "@/components/member/Account";
import { session, social, SocialFail } from "@/lib/social/client";
import type { AccountType, PublicProfile } from "@/lib/social/types";
import type { Skill } from "@/lib/types";

/* ───────────────────────── login / sign up ───────────────────────── */


export function Auth({ compact = false }: { compact?: boolean } = {}) {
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
  const [agreed, setAgreed] = useState(false);
  const username = f.username.trim().toLowerCase().replace(/^@/, "");

  // checked on the page before anything is sent, so each missing field gets a clear message
  function missing(): string {
    if (!f.username.trim()) return mode === "login" ? "type your @username or email" : "pick a username";
    if (mode === "login") return f.password ? "" : "type your password";
    if (!f.password) return "pick a password (6+ characters)";
    if (f.password.length < 6) return "password needs 6+ characters";
    if (!f.email.trim()) return "add your email (it stays private, it's for password resets)";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return "enter a valid email, like you@gmail.com";
    if (!f.displayName.trim()) return "add a display name";
    if (!skills.length) return "add at least one skill";
    if (!agreed) return CONSENT_MSG;
    return "";
  }

  async function go() {
    const problem = missing();
    if (problem) {
      setErr(problem);
      return;
    }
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
    <div className={compact ? "" : "grid items-start gap-10 md:grid-cols-[1fr_440px]"}>
      {!compact && <div className="pt-4">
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
      </div>}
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
                  required
                  aria-required="true"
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
                  required
                  aria-required="true"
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
                      required
                      aria-required="true"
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
                required
                aria-required="true"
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
              {mode === "signup" && <ConsentCheck checked={agreed} onChange={setAgreed} invalid={!!err && !agreed} />}
              {err && <p role="alert" className="text-sm font-bold text-pink">{err}</p>}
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

