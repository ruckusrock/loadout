"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Check, Copy, KeyRound, Mail } from "lucide-react";
import { session, social, SocialFail } from "@/lib/social/client";
import type { PublicProfile } from "@/lib/social/types";

// Account safety for the member portal: private email, recovery code, forgot password.

const input = "w-full rounded-2xl border border-ink/10 bg-white px-4 py-3 text-sm outline-none focus:border-pink";
const msg = (e: unknown) => (e instanceof SocialFail ? e.message : "couldn't reach the server");

/** Shown once: the recovery code that resets the password without email. */
export function RecoveryCodeCard({ code, onDone, title = "save your recovery code" }: { code: string; onDone: () => void; title?: string }) {
  const [copied, setCopied] = useState(false);
  const [ok, setOk] = useState(false);
  return (
    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card mx-auto max-w-md p-6 text-center">
      <KeyRound className="mx-auto text-pink" size={32} />
      <h2 className="display mt-3 text-3xl">{title}</h2>
      <p className="mt-2 text-sm text-ink/60">if you forget your password and can&apos;t get the email, this code resets it. it&apos;s shown only once, so screenshot it or write it down.</p>
      <div className="mt-5 rounded-2xl bg-ink py-4 font-mono text-xl font-black tracking-widest text-mint">{code}</div>
      <button
        onClick={() => {
          navigator.clipboard?.writeText(code).catch(() => null);
          setCopied(true);
        }}
        className="mx-auto mt-3 flex items-center gap-1.5 text-xs font-bold text-ink/60"
      >
        {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "copied" : "copy"}
      </button>
      <label className="mt-4 flex items-center justify-center gap-2 text-sm">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="accent-pink" /> I saved it somewhere safe
      </label>
      <button disabled={!ok} onClick={onDone} className="mt-4 w-full rounded-full bg-pink py-3 font-black text-cream disabled:opacity-40">
        continue →
      </button>
    </motion.div>
  );
}

/** Forgot password: emailed 6-digit code, or the recovery code. */
export function ForgotPassword({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState<"ask" | "code" | "saved">("ask");
  const [id, setId] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ username: string; recoveryCode: string } | null>(null);

  async function send() {
    setErr("");
    setBusy(true);
    try {
      const r = await social<{ mailReady: boolean }>("forgot", { id });
      setNote(
        r.mailReady
          ? "if that account has an email saved, a 6-digit code is on its way (check spam too). no email? use your recovery code instead."
          : "reset emails aren't switched on yet, so use your recovery code.",
      );
      setStep("code");
    } catch (e) {
      setErr(msg(e));
    }
    setBusy(false);
  }

  async function reset() {
    setErr("");
    setBusy(true);
    try {
      const r = await social<{ profile: PublicProfile; recoveryCode: string }>("reset", { id, code, password: pw });
      setDone({ username: r.profile.username, recoveryCode: r.recoveryCode });
      setStep("saved");
    } catch (e) {
      setErr(msg(e));
    }
    setBusy(false);
  }

  if (step === "saved" && done)
    return <RecoveryCodeCard title="password changed ✓" code={done.recoveryCode} onDone={() => session.set(done.username)} />;

  return (
    <div className="space-y-3">
      <div className="display-soft text-2xl">forgot password</div>
      {step === "ask" ? (
        <>
          <p className="text-sm text-ink/60">enter your @username or email. we&apos;ll send a reset code to your email.</p>
          <input value={id} onChange={(e) => setId(e.target.value)} placeholder="@username or email" aria-label="Username or email" name="username" autoComplete="username" spellCheck={false} autoCapitalize="none" className={input} onKeyDown={(e) => e.key === "Enter" && send()} />
          <button disabled={busy || id.trim().length < 3} onClick={send} className="w-full rounded-full bg-pink py-3 font-black text-cream disabled:opacity-50">
            {busy ? "…" : "send me a code"}
          </button>
          <button onClick={() => setStep("code")} className="w-full text-xs font-bold text-ink/55 underline">
            I have a recovery code
          </button>
        </>
      ) : (
        <>
          {note && <p className="rounded-2xl bg-mint/40 p-3 text-xs">{note}</p>}
          {!note && <input value={id} onChange={(e) => setId(e.target.value)} placeholder="@username or email" aria-label="Username or email" name="username" autoComplete="username" spellCheck={false} autoCapitalize="none" className={input} />}
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code or recovery code" aria-label="Reset code or recovery code" autoComplete="one-time-code" spellCheck={false} autoCapitalize="characters" className={`${input} font-mono tracking-wider`} />
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="new password (6+ characters)" aria-label="New password" autoComplete="new-password" className={input} onKeyDown={(e) => e.key === "Enter" && reset()} />
          <button disabled={busy || code.trim().length < 6 || pw.length < 6 || id.trim().length < 3} onClick={reset} className="w-full rounded-full bg-pink py-3 font-black text-cream disabled:opacity-50">
            {busy ? "…" : "set new password"}
          </button>
        </>
      )}
      {err && <p className="text-sm font-bold text-pink">{err}</p>}
      <button onClick={onBack} className="w-full text-xs font-bold text-ink/55">
        ← back to log in
      </button>
    </div>
  );
}

/** Old accounts made before emails existed must add one before carrying on. */
export function EmailGate({ username, onSaved }: { username: string; onSaved: () => void }) {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  async function save() {
    setErr("");
    setBusy(true);
    try {
      const r = await social<{ recoveryCode?: string }>("email", { username, email });
      if (r.recoveryCode) setCode(r.recoveryCode);
      else onSaved();
    } catch (e) {
      setErr(msg(e));
    }
    setBusy(false);
  }

  if (code) return <RecoveryCodeCard code={code} onDone={onSaved} />;
  return (
    <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card mx-auto max-w-md p-6">
      <Mail className="text-pink" size={30} />
      <h2 className="display mt-3 text-3xl">one quick thing</h2>
      <p className="mt-2 text-sm text-ink/60">
        add your email to keep going, @{username}. it&apos;s only for resetting your password: it stays private and never shows in the directory.
      </p>
      <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" aria-label="Email" type="email" autoComplete="email" spellCheck={false} autoCapitalize="none" className={`${input} mt-4`} onKeyDown={(e) => e.key === "Enter" && save()} />
      {err && <p className="mt-2 text-sm font-bold text-pink">{err}</p>}
      <button disabled={busy || !email.includes("@")} onClick={save} className="mt-4 w-full rounded-full bg-pink py-3 font-black text-cream disabled:opacity-50">
        {busy ? "…" : "save & continue"}
      </button>
    </motion.div>
  );
}

/** Small settings card on the dashboard: change email, get a new recovery code. */
export function AccountCard({ username, email, onChanged }: { username: string; email: string; onChanged: () => void }) {
  const [open, setOpen] = useState<null | "email" | "code">(null);
  const [newEmail, setNewEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [code, setCode] = useState<string | null>(null);

  async function go() {
    setErr("");
    try {
      if (open === "email") {
        await social("email", { username, email: newEmail, password: pw });
        setOpen(null);
        onChanged();
      } else {
        const r = await social<{ recoveryCode: string }>("recovery", { username, password: pw });
        setCode(r.recoveryCode);
      }
      setPw("");
    } catch (e) {
      setErr(msg(e));
    }
  }

  if (code)
    return (
      <div className="mt-12">
        <RecoveryCodeCard
          title="new recovery code"
          code={code}
          onDone={() => {
            setCode(null);
            setOpen(null);
          }}
        />
      </div>
    );

  return (
    <section id="account" className="card mt-12 scroll-mt-6 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="display-soft text-lg">account</div>
          <div className="text-xs text-ink/55">
            🔒 {email} · private, only used for password resets
          </div>
        </div>
        <div className="flex gap-2 text-xs font-bold">
          <button onClick={() => setOpen(open === "email" ? null : "email")} className="rounded-full border border-ink/15 px-3 py-1.5">
            change email
          </button>
          <button onClick={() => setOpen(open === "code" ? null : "code")} className="rounded-full border border-ink/15 px-3 py-1.5">
            new recovery code
          </button>
        </div>
      </div>
      {open && (
        <div className="mt-4 flex flex-wrap gap-2">
          {open === "email" && <input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="new email" aria-label="New email" type="email" autoComplete="email" spellCheck={false} className={`${input} sm:max-w-xs`} />}
          <input value={pw} onChange={(e) => setPw(e.target.value)} placeholder="current password" aria-label="Current password" type="password" autoComplete="current-password" className={`${input} sm:max-w-xs`} onKeyDown={(e) => e.key === "Enter" && go()} />
          <button onClick={go} className="rounded-full bg-pink px-5 py-2 text-sm font-black text-cream">
            {open === "email" ? "save email" : "make new code"}
          </button>
          {err && <p className="w-full text-sm font-bold text-pink">{err}</p>}
        </div>
      )}
    </section>
  );
}

/** After a one-time password: pick your own before anything else. */
export function PasswordGate({ username, onSaved }: { username: string; onSaved: () => void }) {
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (pw !== again) return setErr("the two passwords don't match");
    setErr("");
    setBusy(true);
    try {
      await social("password", { username, password: pw });
      onSaved();
    } catch (e) {
      setErr(msg(e));
    }
    setBusy(false);
  }

  return (
    <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card mx-auto max-w-md p-6">
      <KeyRound className="text-pink" size={30} />
      <h2 className="display mt-3 text-3xl">pick your own password</h2>
      <p className="mt-2 text-sm text-ink/60">you logged in with a one-time password, @{username}. choose a new one to keep going.</p>
      <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="new password (6+ characters)" aria-label="New password" autoComplete="new-password" className={`${input} mt-4`} />
      <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} placeholder="type it again" aria-label="New password again" autoComplete="new-password" className={`${input} mt-2`} onKeyDown={(e) => e.key === "Enter" && save()} />
      {err && <p className="mt-2 text-sm font-bold text-pink">{err}</p>}
      <button disabled={busy || pw.length < 6 || !again} onClick={save} className="mt-4 w-full rounded-full bg-pink py-3 font-black text-cream disabled:opacity-50">
        {busy ? "…" : "save & continue"}
      </button>
    </motion.div>
  );
}
