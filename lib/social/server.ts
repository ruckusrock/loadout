import "server-only";
import { createHash, randomBytes, randomInt, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { db, dbMode } from "./db";
import { mailReady, sendResetCode } from "./mail";
import type { Invite, MyTeam, PeerSwap, PublicProfile, RemoteSubmission, TeamSnapshot } from "./types";
import { memberIdFor } from "./types";

// Public @username directory. Employees sign up with a username + password (stored as a salted
// scrypt hash). Logging in links that browser's random device key to the profile, so later calls
// only need the key. Teams belong to the device that created them (the firm's admin browser).

export class SocialError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

type Secret = { salt: string; hash: string };
// email, recovery code and reset code are private: strip() removes them before anything leaves the server
type StoredProfile = PublicProfile & {
  ownerHashes: string[];
  password?: Secret;
  email?: string;
  recovery?: Secret;
  reset?: Secret & { exp: number; tries: number };
  mustChange?: { exp: number }; // set by an owner reset: the password is one-time and expires
};

const hashPassword = (password: string, salt = randomBytes(16).toString("hex")): Secret => ({
  salt,
  hash: scryptSync(password, salt, 32).toString("hex"),
});
function secretOk(s: Secret | undefined, value: string) {
  if (!s) return false;
  const a = Buffer.from(hashPassword(value, s.salt).hash, "hex");
  return timingSafeEqual(a, Buffer.from(s.hash, "hex"));
}
const passwordOk = (p: StoredProfile, password: string) => secretOk(p.password, password);

// recovery codes: 16 characters, no look-alikes (0/O, 1/I), shown once, stored hashed
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newRecoveryCode() {
  const raw = Array.from(randomBytes(16), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
  return raw.match(/.{4}/g)!.join("-");
}
export const normalizeCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");

// best-effort brute-force guard for logins and resets
const attempts = new Map<string, number[]>();
function tooManyAttempts(id: string, max = 8) {
  const now = Date.now();
  const recent = (attempts.get(id) ?? []).filter((t) => now - t < 10 * 60_000);
  attempts.set(id, recent);
  return recent.length >= max;
}
const noteAttempt = (...ids: string[]) => ids.forEach((id) => attempts.set(id, [...(attempts.get(id) ?? []), Date.now()]));

const PROFILES = "lo:profiles";
const inboxKey = (u: string) => `lo:inbox:${u}`;
const teamKey = (id: string) => `lo:team:${id}`;
const SEED_FLAG = "lo:meta";
const EMAILS = "lo:emails"; // email -> username (private index)

export const hashKey = (key: string) => createHash("sha256").update(`loadout:${key}`).digest("hex");
export function strip(p: StoredProfile): PublicProfile {
  const pub: Partial<StoredProfile> = { ...p };
  for (const k of ["ownerHashes", "password", "email", "recovery", "reset", "mustChange"] as const) delete pub[k];
  return { ...(pub as PublicProfile), accountType: p.accountType ?? "student" };
}
const accountOf = (p: StoredProfile) => ({ email: p.email ?? null, hasRecovery: Boolean(p.recovery), mustChangePassword: Boolean(p.mustChange) });

/** "@name", "name" or "someone@gmail.com" -> username (or null if that email isn't registered). */
async function resolveId(id: string) {
  const v = id.trim().toLowerCase().replace(/^@/, "");
  return v.includes("@") ? db().hget<string>(EMAILS, v) : v;
}
async function claimEmail(email: string, username: string) {
  const owner = await db().hget<string>(EMAILS, email);
  if (owner && owner !== username) throw new SocialError("that email is already used by another account", 409);
  await db().hset(EMAILS, email, username);
}
const typeOf = (p: PublicProfile) => p.accountType ?? "student";

// Made-up sample profiles so the directory isn't empty; they accept invites instantly.
const SEEDS: Omit<PublicProfile, "createdAt">[] = [
  { username: "zara_builds", accountType: "student", displayName: "Zara", emoji: "🦊", role: "frontend dev", skills: [{ name: "React", level: 5 }, { name: "TypeScript", level: 4 }, { name: "UI/UX", level: 3 }], hoursPerWeek: 8, learning: ["Testing"] },
  { username: "ishaan.dev", accountType: "employee", displayName: "Ishaan", emoji: "🐙", role: "backend dev", skills: [{ name: "Node", level: 5 }, { name: "Database", level: 4 }, { name: "Python", level: 3 }], hoursPerWeek: 10, learning: ["DevOps"] },
  { username: "tara_draws", accountType: "student", displayName: "Tara", emoji: "🎨", role: "designer", skills: [{ name: "Figma", level: 5 }, { name: "UI/UX", level: 5 }, { name: "Presentation", level: 3 }], hoursPerWeek: 6, learning: ["React"] },
  { username: "neel_tests", accountType: "student", displayName: "Neel", emoji: "🧪", role: "QA / testing", skills: [{ name: "Testing", level: 5 }, { name: "Docs", level: 4 }, { name: "Python", level: 2 }], hoursPerWeek: 7, learning: ["Node"] },
  { username: "ananya.data", accountType: "student", displayName: "Ananya", emoji: "📊", role: "data & research", skills: [{ name: "Research", level: 5 }, { name: "Python", level: 4 }, { name: "Docs", level: 3 }], hoursPerWeek: 5, learning: ["Presentation"] },
  { username: "rohan_ships", accountType: "employee", displayName: "Rohan", emoji: "🚀", role: "full-stack", skills: [{ name: "React", level: 4 }, { name: "Node", level: 4 }, { name: "Database", level: 3 }], hoursPerWeek: 9, learning: ["UI/UX"] },
  { username: "mira_pitches", accountType: "student", displayName: "Mira", emoji: "🎤", role: "pitch & docs", skills: [{ name: "Presentation", level: 5 }, { name: "Docs", level: 4 }, { name: "Research", level: 3 }], hoursPerWeek: 6, learning: ["Figma"] },
  { username: "vikram.ops", accountType: "employee", displayName: "Vikram", emoji: "🛠️", role: "devops", skills: [{ name: "DevOps", level: 5 }, { name: "Node", level: 3 }, { name: "Testing", level: 3 }], hoursPerWeek: 8, learning: ["Database"] },
  { username: "sia_writes", accountType: "employee", displayName: "Sia", emoji: "✍️", role: "content & copy", skills: [{ name: "Copywriting", level: 5 }, { name: "Social media", level: 4 }, { name: "Research", level: 3 }], hoursPerWeek: 10, learning: ["SEO"] },
  { username: "dev_aditya", accountType: "student", displayName: "Aditya", emoji: "🐢", role: "mobile dev", skills: [{ name: "React Native", level: 4 }, { name: "React", level: 4 }, { name: "Testing", level: 2 }], hoursPerWeek: 6, learning: ["Node"] },
  { username: "kiara.pm", accountType: "employee", displayName: "Kiara", emoji: "🧭", role: "project manager", skills: [{ name: "Planning", level: 5 }, { name: "Docs", level: 4 }, { name: "Presentation", level: 4 }], hoursPerWeek: 12, learning: ["Research"] },
  { username: "yash_ml", accountType: "employee", displayName: "Yash", emoji: "🤖", role: "ML engineer", skills: [{ name: "Python", level: 5 }, { name: "Machine learning", level: 4 }, { name: "Database", level: 3 }], hoursPerWeek: 7, learning: ["React"] },
];

async function ensureSeeded() {
  const kv = db();
  if (await kv.hget(SEED_FLAG, "seeded_v2")) return;
  await Promise.all(
    SEEDS.map((p) => kv.hset(PROFILES, p.username, { ...p, demo: true, createdAt: Date.now(), ownerHashes: [] } satisfies StoredProfile)),
  );
  await kv.hset(SEED_FLAG, "seeded_v2", true);
}

export function socialStatus() {
  return { connected: dbMode !== "off", mode: dbMode };
}

/** Firms see employees, student teams see students. */
export async function searchProfiles(q: string, mode?: "student" | "firm") {
  await ensureSeeded();
  const want = mode === "firm" ? "employee" : mode === "student" ? "student" : null;
  const all = Object.values(await db().hgetall<StoredProfile>(PROFILES)).filter((p) => !want || typeOf(p) === want);
  const term = q.trim().toLowerCase().replace(/^@/, "");
  const hits = term
    ? all.filter(
        (p) =>
          p.username.includes(term) ||
          p.displayName.toLowerCase().includes(term) ||
          p.role.toLowerCase().includes(term) ||
          p.skills.some((s) => s.name.toLowerCase().includes(term)),
      )
    : all;
  // exact / prefix username matches first, then real people before samples, newest first
  const rank = (p: StoredProfile) => (p.username === term ? 0 : p.username.startsWith(term) ? 1 : 2) * 10 + (p.demo ? 1 : 0);
  return hits
    .sort((a, b) => rank(a) - rank(b) || b.createdAt - a.createdAt)
    .slice(0, 24)
    .map(strip);
}

async function ownedProfile(key: string, username: string) {
  const p = await db().hget<StoredProfile>(PROFILES, username);
  if (!p) throw new SocialError("no profile with that username", 404);
  if (!p.ownerHashes.includes(hashKey(key))) throw new SocialError("you're logged out, log in again", 401);
  return p;
}

export async function signup(key: string, input: Omit<PublicProfile, "createdAt" | "demo">, password: string, email: string) {
  await ensureSeeded();
  const kv = db();
  if (await kv.hget<StoredProfile>(PROFILES, input.username)) throw new SocialError(`@${input.username} is taken, try another`, 409);
  await claimEmail(email, input.username);
  const recoveryCode = newRecoveryCode();
  const profile: StoredProfile = {
    ...input,
    createdAt: Date.now(),
    ownerHashes: [hashKey(key)],
    password: hashPassword(password),
    email,
    recovery: hashPassword(normalizeCode(recoveryCode)),
  };
  await kv.hset(PROFILES, input.username, profile);
  return { profile: strip(profile), recoveryCode };
}

export async function updateProfile(key: string, input: Omit<PublicProfile, "createdAt" | "demo">) {
  const existing = await ownedProfile(key, input.username);
  const profile: StoredProfile = { ...existing, ...input, accountType: typeOf(existing), employer: existing.employer };
  await db().hset(PROFILES, input.username, profile);
  return strip(profile);
}

export async function login(key: string, id: string, password: string, ip: string) {
  const who = id.trim().toLowerCase();
  if (tooManyAttempts(who) || tooManyAttempts(ip)) throw new SocialError("too many tries, wait a few minutes", 429);
  const kv = db();
  const username = await resolveId(id);
  const p = username ? await kv.hget<StoredProfile>(PROFILES, username) : null;
  if (!username || !p || !passwordOk(p, password)) {
    noteAttempt(who, ip);
    throw new SocialError(p?.demo ? "that's a sample profile, it can't log in" : "wrong username/email or password", 401);
  }
  if (p.mustChange && p.mustChange.exp < Date.now()) throw new SocialError("that one-time password expired. ask for a new one", 401);
  const h = hashKey(key);
  const profile: StoredProfile = { ...p, ownerHashes: [h, ...p.ownerHashes.filter((x) => x !== h)].slice(0, 5) };
  await kv.hset(PROFILES, username, profile);
  return strip(profile);
}

export async function logout(key: string, username: string) {
  const kv = db();
  const p = await kv.hget<StoredProfile>(PROFILES, username);
  if (!p) return;
  const h = hashKey(key);
  await kv.hset(PROFILES, username, { ...p, ownerHashes: p.ownerHashes.filter((x) => x !== h) });
}

export async function deleteProfile(key: string, username: string) {
  const p = await ownedProfile(key, username);
  const leadTeams = await db().hgetall<LeadRecord>(leadKey(username));
  await Promise.all(Object.keys(leadTeams).map((id) => db().hdel(leadKey(username), id)));
  await db().hdel(PROFILES, username);
  if (p.email) await db().hdel(EMAILS, p.email);
}

/* ───── email, recovery code, forgot password ───── */

/** Add or change the private email. Changing an existing one needs the password. */
export async function setEmail(key: string, username: string, email: string, password?: string) {
  const p = await ownedProfile(key, username);
  if (p.email && p.email !== email && !(password && passwordOk(p, password))) throw new SocialError("enter your current password to change your email", 401);
  await claimEmail(email, username);
  if (p.email && p.email !== email) await db().hdel(EMAILS, p.email);
  // first email on an old account also gets a recovery code
  const recoveryCode = p.recovery ? undefined : newRecoveryCode();
  const next: StoredProfile = { ...p, email, ...(recoveryCode ? { recovery: hashPassword(normalizeCode(recoveryCode)) } : {}) };
  await db().hset(PROFILES, username, next);
  return { account: accountOf(next), recoveryCode };
}

/** Swap the recovery code for a new one (old one stops working). */
export async function regenerateRecovery(key: string, username: string, password: string) {
  const p = await ownedProfile(key, username);
  if (!passwordOk(p, password)) throw new SocialError("wrong password", 401);
  const recoveryCode = newRecoveryCode();
  await db().hset(PROFILES, username, { ...p, recovery: hashPassword(normalizeCode(recoveryCode)) });
  return { recoveryCode };
}

/** Emails a 6-digit code if the account has an email. Never says whether the account exists. */
export async function forgotPassword(id: string, ip: string) {
  const who = `forgot:${id.trim().toLowerCase()}`;
  if (tooManyAttempts(who, 3) || tooManyAttempts(`forgot-ip:${ip}`, 10)) throw new SocialError("too many requests, wait a few minutes", 429);
  noteAttempt(who, `forgot-ip:${ip}`);
  const username = await resolveId(id);
  const p = username ? await db().hget<StoredProfile>(PROFILES, username) : null;
  if (p?.email && !p.demo) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await db().hset(PROFILES, p.username, { ...p, reset: { ...hashPassword(code), exp: Date.now() + 15 * 60_000, tries: 0 } });
    await sendResetCode(p.email, p.username, code).catch((e) => console.error("reset email failed:", e));
  }
  return { mailReady };
}

/** Reset with the emailed code or the recovery code. Logs out every other device. */
export async function resetPassword(key: string, id: string, code: string, password: string, ip: string) {
  const who = `reset:${id.trim().toLowerCase()}`;
  if (tooManyAttempts(who, 6) || tooManyAttempts(ip)) throw new SocialError("too many tries, wait a few minutes", 429);
  const username = await resolveId(id);
  const p = username ? await db().hget<StoredProfile>(PROFILES, username) : null;
  const emailCodeOk = Boolean(p?.reset && p.reset.exp > Date.now() && p.reset.tries < 5 && secretOk(p.reset, code.trim()));
  const recoveryOk = Boolean(p && !emailCodeOk && secretOk(p.recovery, normalizeCode(code)));
  if (!p || p.demo || !(emailCodeOk || recoveryOk)) {
    noteAttempt(who, ip);
    if (p?.reset) await db().hset(PROFILES, p.username, { ...p, reset: { ...p.reset, tries: p.reset.tries + 1 } });
    throw new SocialError("that code didn't work (or it expired)", 401);
  }
  const recoveryCode = newRecoveryCode();
  const next: StoredProfile = {
    ...p,
    password: hashPassword(password),
    recovery: hashPassword(normalizeCode(recoveryCode)),
    reset: undefined,
    mustChange: undefined,
    ownerHashes: [hashKey(key)],
  };
  await db().hset(PROFILES, p.username, next);
  return { profile: strip(next), recoveryCode };
}

/** Change password. After a one-time password, no current password is asked; it just can't be reused. */
export async function changePassword(key: string, username: string, password: string, current?: string) {
  const p = await ownedProfile(key, username);
  if (!p.mustChange && !(current && passwordOk(p, current))) throw new SocialError("your current password is wrong", 401);
  if (passwordOk(p, password)) throw new SocialError("pick a new password, not the old one");
  const next: StoredProfile = { ...p, password: hashPassword(password), mustChange: undefined, ownerHashes: [hashKey(key)] };
  await db().hset(PROFILES, username, next);
  return { account: accountOf(next) };
}

/** Teams are claimed by the first device that invites from them. */
async function ownedTeam(key: string, teamId: string) {
  const kv = db();
  const owner = await kv.hget<string>(teamKey(teamId), "owner");
  const mine = hashKey(key);
  if (!owner) await kv.hset(teamKey(teamId), "owner", mine);
  else if (owner !== mine && !(await kv.hget(teamKey(teamId), `co:${mine}`)))
    throw new SocialError("this team is managed from another device", 403);
}

/* ───── team lead accounts: back up the lead's workspace so they can log back in ───── */

const leadKey = (u: string) => `lo:lead:${u}`;
const MAX_WORKSPACE_BYTES = 700_000;
type LeadRecord = { id: string; name: string; mode: "student" | "firm"; shareId?: string; updatedAt: number; workspace: unknown };

/** Save (or update) a team under the lead's account. The first save also ties the team's invites to the account. */
export async function saveLeadTeam(key: string, username: string, ws: { id: string; name: string; mode: "student" | "firm"; shareId?: string }) {
  await ownedProfile(key, username);
  if (JSON.stringify(ws).length > MAX_WORKSPACE_BYTES) throw new SocialError("this team is too big to back up. try deleting old projects", 413);
  const kv = db();
  if (ws.shareId) {
    await ownedTeam(key, ws.shareId);
    const acct = await kv.hget<string>(teamKey(ws.shareId), "acct");
    if (acct && acct !== username) throw new SocialError("this team is saved to another account", 403);
    if (!acct) await kv.hset(teamKey(ws.shareId), "acct", username);
  }
  const record: LeadRecord = { id: ws.id, name: ws.name, mode: ws.mode, shareId: ws.shareId, updatedAt: Date.now(), workspace: ws };
  await kv.hset(leadKey(username), ws.id, record);
  return { savedAt: record.updatedAt };
}

export async function listLeadTeams(key: string, username: string) {
  await ownedProfile(key, username);
  const all = Object.values(await db().hgetall<LeadRecord>(leadKey(username)));
  return { teams: all.map(({ id, name, mode, updatedAt }) => ({ id, name, mode, updatedAt })).sort((a, b) => b.updatedAt - a.updatedAt) };
}

/** Hand a saved team back to a (new) device and let that device manage its invites again. */
export async function restoreLeadTeam(key: string, username: string, id: string) {
  await ownedProfile(key, username);
  const kv = db();
  const rec = await kv.hget<LeadRecord>(leadKey(username), id);
  if (!rec) throw new SocialError("couldn't find that saved team", 404);
  if (rec.shareId) {
    const acct = await kv.hget<string>(teamKey(rec.shareId), "acct");
    if (acct === username) await kv.hset(teamKey(rec.shareId), `co:${hashKey(key)}`, true);
  }
  return { workspace: rec.workspace };
}

/** Delete a whole team: its saved backup, invites, tasks and shared copy. Members are told they were removed. */
export async function deleteLeadTeam(key: string, input: { username?: string; id: string; shareId?: string }) {
  const kv = db();
  if (input.username) await ownedProfile(key, input.username);
  let shareId = input.shareId;
  if (input.username) {
    const rec = await kv.hget<LeadRecord>(leadKey(input.username), input.id);
    if (rec?.shareId) shareId = rec.shareId;
  }
  if (shareId) {
    await ownedTeam(key, shareId);
    const acct = await kv.hget<string>(teamKey(shareId), "acct");
    if (acct && acct !== input.username) throw new SocialError("this team is saved to another account", 403);
    const all = await kv.hgetall<Invite>(teamKey(shareId));
    const invites = Object.entries(all).filter(([f]) => f.startsWith("inv:"));
    // tell everyone who was invited or joined that the team is gone, and free employees for another firm
    await Promise.all(
      invites.map(async ([, v]) => {
        await kv.hset(inboxKey(v.toUsername), v.id, { ...v, status: "removed", respondedAt: Date.now() });
        const p = await kv.hget<StoredProfile>(PROFILES, v.toUsername);
        if (p?.employer?.teamId === shareId) {
          const { employer: _e, ...rest } = p;
          void _e;
          await kv.hset(PROFILES, v.toUsername, rest);
        }
      }),
    );
    await Promise.all(Object.keys(all).map((f) => kv.hdel(teamKey(shareId), f)));
  }
  if (input.username) await kv.hdel(leadKey(input.username), input.id);
}

export async function createInvite(key: string, input: Omit<Invite, "id" | "status" | "createdAt" | "respondedAt">) {
  await ownedTeam(key, input.teamId);
  const kv = db();
  const to = await kv.hget<StoredProfile>(PROFILES, input.toUsername);
  if (!to) throw new SocialError(`no one called @${input.toUsername}`, 404);
  if (input.teamMode === "firm" && typeOf(to) !== "employee")
    throw new SocialError(`@${input.toUsername} is a student account. firms invite employee accounts`);
  if (input.teamMode === "student" && typeOf(to) !== "student")
    throw new SocialError(`@${input.toUsername} is an employee account. student teams invite student accounts`);
  if (input.teamMode === "firm" && !to.demo && to.employer && to.employer.teamId !== input.teamId)
    throw new SocialError(`@${input.toUsername} already works at ${to.employer.teamName}`);
  const teamInvites = await kv.hgetall<Invite>(teamKey(input.teamId));
  const already = Object.entries(teamInvites).find(
    ([f, v]) => f.startsWith("inv:") && v.toUsername === input.toUsername && (v.status === "pending" || v.status === "accepted"),
  );
  if (already) return already[1];
  const invite: Invite = {
    ...input,
    id: randomUUID().slice(0, 12),
    // sample profiles have nobody behind them, so they say yes straight away
    status: to.demo ? "accepted" : "pending",
    createdAt: Date.now(),
    ...(to.demo ? { respondedAt: Date.now() } : {}),
  };
  await Promise.all([kv.hset(teamKey(input.teamId), `inv:${invite.id}`, invite), kv.hset(inboxKey(input.toUsername), invite.id, invite)]);
  return invite;
}

export async function respondInvite(key: string, username: string, inviteId: string, accept: boolean) {
  const profile = await ownedProfile(key, username);
  const kv = db();
  const invite = await kv.hget<Invite>(inboxKey(username), inviteId);
  if (!invite) throw new SocialError("invite not found", 404);
  if (invite.status !== "pending") throw new SocialError("that request was already answered");
  const firmJoin = accept && invite.teamMode === "firm" && typeOf(profile) === "employee";
  if (firmJoin && profile.employer && profile.employer.teamId !== invite.teamId)
    throw new SocialError(`you already work at ${profile.employer.teamName}. they need to remove you before you can join another firm`, 409);
  const updated: Invite = { ...invite, status: accept ? "accepted" : "declined", respondedAt: Date.now() };
  await Promise.all([
    kv.hset(inboxKey(username), inviteId, updated),
    kv.hset(teamKey(invite.teamId), `inv:${inviteId}`, updated),
    firmJoin ? kv.hset(PROFILES, username, { ...profile, employer: { teamId: invite.teamId, teamName: invite.teamName } }) : null,
  ]);
  return updated;
}

/** Firm removes someone: frees an employee to join another firm. */
export async function removeFromTeam(key: string, teamId: string, username: string) {
  await ownedTeam(key, teamId);
  const kv = db();
  const all = await kv.hgetall<Invite>(teamKey(teamId));
  const joined = Object.entries(all).filter(([f, v]) => f.startsWith("inv:") && v.toUsername === username && v.status === "accepted");
  await Promise.all(
    joined.flatMap(([f, v]) => {
      const removed: Invite = { ...v, status: "removed", respondedAt: Date.now() };
      return [kv.hset(teamKey(teamId), f, removed), kv.hset(inboxKey(username), v.id, removed)];
    }),
  );
  const p = await kv.hget<StoredProfile>(PROFILES, username);
  if (p?.employer?.teamId === teamId) {
    const { employer: _e, ...rest } = p;
    void _e;
    await kv.hset(PROFILES, username, rest);
  }
}

/** Admin's browser: publish the team snapshot, collect invite answers and remote submissions. */
export async function syncTeam(key: string, teamId: string, snapshot?: TeamSnapshot, appliedSwaps: string[] = []) {
  await ownedTeam(key, teamId);
  const kv = db();
  let all = await kv.hgetall<unknown>(teamKey(teamId));
  const swaps = swapsIn(all);
  // the lead's workspace has taken these swaps in: stop re-applying them
  const nowApplied = swaps.filter((w) => w.status === "accepted" && !w.applied && appliedSwaps.includes(w.id));
  await Promise.all(nowApplied.map((w) => kv.hset(teamKey(teamId), `swap:${w.id}`, { ...w, applied: true })));
  nowApplied.forEach((w) => (w.applied = true));
  if (snapshot) {
    // a snapshot sent before the lead saw an accepted swap would undo it, so lay pending changes on top
    const fixed = swaps.filter((w) => w.status === "accepted" && !w.applied).reduce(applySwap, snapshot);
    await kv.hset(teamKey(teamId), "snapshot", fixed);
    all = { ...all, snapshot: fixed };
  }
  const invites = Object.entries(all).filter(([f]) => f.startsWith("inv:")).map(([, v]) => v as Invite);
  const submissions = Object.entries(all).filter(([f]) => f.startsWith("sub:")).map(([, v]) => v as RemoteSubmission);
  const stuck = Object.entries(all).filter(([f]) => f.startsWith("stuck:")).map(([, v]) => v as MyTeam["stuck"][string]);
  const joined = invites.filter((i) => i.status === "accepted").map((i) => i.toUsername);
  const profiles = await Promise.all(joined.map((u) => kv.hget<StoredProfile>(PROFILES, u)));
  return {
    invites: invites.sort((a, b) => b.createdAt - a.createdAt),
    submissions,
    stuck,
    swaps: swaps.sort((a, b) => b.createdAt - a.createdAt),
    profiles: profiles.filter((p): p is StoredProfile => Boolean(p)).map(strip),
  };
}

/** A member's own view: profile, invites, and the teams they've joined. */
export async function me(key: string, username: string) {
  const profile = await ownedProfile(key, username);
  const kv = db();
  const invites = Object.values(await kv.hgetall<Invite>(inboxKey(username))).sort((a, b) => b.createdAt - a.createdAt);
  const teams: MyTeam[] = await Promise.all(
    invites
      .filter((i) => i.status === "accepted")
      .map(async (invite) => {
        const all = await kv.hgetall<unknown>(teamKey(invite.teamId));
        const submissions = Object.entries(all)
          .filter(([f, v]) => f.startsWith("sub:") && (v as RemoteSubmission).username === username)
          .map(([, v]) => v as RemoteSubmission);
        const reactions: MyTeam["reactions"] = {};
        const stuck: MyTeam["stuck"] = {};
        for (const [f, v] of Object.entries(all)) {
          if (f.startsWith("react:")) reactions[f.slice(6)] = v as Record<string, string>;
          if (f.startsWith("stuck:") && (v as { username: string }).username === username) stuck[f.slice(6)] = v as MyTeam["stuck"][string];
        }
        const swaps = swapsIn(all)
          .filter((w) => w.fromUsername === username || w.toUsername === username)
          .sort((a, b) => b.createdAt - a.createdAt);
        return { invite, snapshot: (all.snapshot as TeamSnapshot) ?? null, submissions, reactions, stuck, swaps };
      }),
  );
  return { profile: strip(profile), account: accountOf(profile), invites, teams };
}

export async function submitRemote(key: string, username: string, teamId: string, sub: Omit<RemoteSubmission, "id" | "createdAt" | "username">) {
  await ownedProfile(key, username);
  const kv = db();
  const inbox = Object.values(await kv.hgetall<Invite>(inboxKey(username)));
  if (!inbox.some((i) => i.teamId === teamId && i.status === "accepted")) throw new SocialError("you're not on that team", 403);
  const snapshot = await kv.hget<TeamSnapshot>(teamKey(teamId), "snapshot");
  const task = snapshot?.tasks.find((t) => t.id === sub.taskId);
  if (!task || task.assigneeId !== memberIdFor(username)) throw new SocialError("that task isn't assigned to you", 403);
  if (!sub.content && !sub.link) throw new SocialError("add a note or a link about what you did");
  const saved: RemoteSubmission = { ...sub, username, id: randomUUID().slice(0, 12), createdAt: Date.now() };
  await kv.hset(teamKey(teamId), `sub:${sub.taskId}`, saved);
  await kv.hdel(teamKey(teamId), `stuck:${sub.taskId}`); // handing it in clears an "I'm stuck" flag
  return saved;
}

/** Teammates react to each other's shipped work (tap again to take it back). */
export async function reactTo(key: string, username: string, teamId: string, taskId: string, emoji: string) {
  await ownedProfile(key, username);
  const kv = db();
  const inbox = Object.values(await kv.hgetall<Invite>(inboxKey(username)));
  if (!inbox.some((i) => i.teamId === teamId && i.status === "accepted")) throw new SocialError("you're not on that team", 403);
  const snapshot = await kv.hget<TeamSnapshot>(teamKey(teamId), "snapshot");
  if (!snapshot?.tasks.some((t) => t.id === taskId && t.status === "approved")) throw new SocialError("you can only react to shipped work", 400);
  const current = (await kv.hget<Record<string, string>>(teamKey(teamId), `react:${taskId}`)) ?? {};
  const next = { ...current };
  if (next[username] === emoji) delete next[username];
  else next[username] = emoji;
  await kv.hset(teamKey(teamId), `react:${taskId}`, next);
  return { reactions: next };
}

type StuckRecord = NonNullable<MyTeam["stuck"][string]>;
const MAX_THREAD = 30;

/** "I'm stuck" on one of your tasks (no reason = unstuck). The lead sees it on their next sync. A `message` goes to the lead in the help chat. */
export async function setStuck(key: string, username: string, teamId: string, taskId: string, reason?: string, message?: string) {
  await ownedProfile(key, username);
  const kv = db();
  const inbox = Object.values(await kv.hgetall<Invite>(inboxKey(username)));
  if (!inbox.some((i) => i.teamId === teamId && i.status === "accepted")) throw new SocialError("you're not on that team", 403);
  const snapshot = await kv.hget<TeamSnapshot>(teamKey(teamId), "snapshot");
  if (!snapshot?.tasks.some((t) => t.id === taskId && t.assigneeId === memberIdFor(username))) throw new SocialError("that task isn't assigned to you", 403);
  if (reason) {
    const old = await kv.hget<StuckRecord>(teamKey(teamId), `stuck:${taskId}`);
    const thread = [...(old?.thread ?? [])];
    if (message) thread.push({ from: "member", text: message, at: Date.now() });
    const entry: StuckRecord = { taskId, username, reason, at: old && old.reason === reason ? old.at : Date.now(), ...(thread.length ? { thread: thread.slice(-MAX_THREAD) } : {}) };
    await kv.hset(teamKey(teamId), `stuck:${taskId}`, entry);
  } else await kv.hdel(teamKey(teamId), `stuck:${taskId}`);
  return {};
}

/** The lead's reply to a teammate who is stuck; the member sees it on their next refresh. */
export async function replyStuck(key: string, teamId: string, taskId: string, text: string) {
  await ownedTeam(key, teamId);
  const kv = db();
  const old = await kv.hget<StuckRecord>(teamKey(teamId), `stuck:${taskId}`);
  if (!old) throw new SocialError("they've already marked this as unstuck", 404);
  const thread = [...(old.thread ?? []), { from: "lead" as const, text, at: Date.now() }].slice(-MAX_THREAD);
  await kv.hset(teamKey(teamId), `stuck:${taskId}`, { ...old, thread });
  return {};
}

/* ───── swaps between teammates: they sort it out, the lead is only told ───── */

const swapsIn = (all: Record<string, unknown>) =>
  Object.entries(all).filter(([f]) => f.startsWith("swap:")).map(([, v]) => v as PeerSwap);

/** Moves the task(s) of an accepted swap in a snapshot (pure). */
function applySwap(snap: TeamSnapshot, w: PeerSwap): TeamSnapshot {
  const from = memberIdFor(w.fromUsername);
  const to = memberIdFor(w.toUsername);
  return {
    ...snap,
    tasks: snap.tasks.map((t) =>
      t.id === w.taskId && t.assigneeId === from ? { ...t, assigneeId: to } : w.backTaskId && t.id === w.backTaskId && t.assigneeId === to ? { ...t, assigneeId: from } : t,
    ),
  };
}

/** Swappable = still yours and not handed in or finished. */
function swappable(all: Record<string, unknown>, snap: TeamSnapshot, taskId: string, username: string) {
  const t = snap.tasks.find((x) => x.id === taskId);
  if (!t || t.assigneeId !== memberIdFor(username)) return null;
  if (t.status !== "todo" && t.status !== "doing") return null;
  if (all[`sub:${taskId}`]) return null; // handed in, waiting for the lead
  return t;
}

async function teamFor(username: string, teamId: string) {
  const kv = db();
  const inbox = Object.values(await kv.hgetall<Invite>(inboxKey(username)));
  const all = await kv.hgetall<unknown>(teamKey(teamId));
  const snap = all.snapshot as TeamSnapshot | undefined;
  const isLead = snap?.leadUsername === username; // the lead has no invite to their own team
  if (!isLead && !inbox.some((i) => i.teamId === teamId && i.status === "accepted")) throw new SocialError("you're not on that team", 403);
  if (!snap) throw new SocialError("your lead hasn't shared any tasks yet", 400);
  return { kv, all, snap };
}

export async function requestSwap(
  key: string,
  username: string,
  input: { teamId: string; toUsername: string; taskId: string; backTaskId?: string; reason: string; overload?: string },
) {
  const me = await ownedProfile(key, username);
  const { kv, all, snap } = await teamFor(username, input.teamId);
  if (input.toUsername === username) throw new SocialError("pick a teammate, not yourself");
  const toMember = snap.members.find((m) => m.username === input.toUsername);
  const to = await kv.hget<StoredProfile>(PROFILES, input.toUsername);
  if (!toMember || !to) throw new SocialError(`@${input.toUsername} isn't on this team`, 404);
  const task = swappable(all, snap, input.taskId, username);
  if (!task) throw new SocialError("only tasks you haven't handed in yet can be swapped");
  const back = input.backTaskId ? swappable(all, snap, input.backTaskId, input.toUsername) : null;
  if (input.backTaskId && !back) throw new SocialError(`that task isn't @${input.toUsername}'s to trade any more`);
  const busy = swapsIn(all).find((w) => w.status === "pending" && [w.taskId, w.backTaskId].some((id) => id && (id === task.id || id === back?.id)));
  if (busy) throw new SocialError("there's already a swap request waiting for that task");
  const swap: PeerSwap = {
    id: randomUUID().slice(0, 12),
    teamId: input.teamId,
    teamName: (all.snapshot as TeamSnapshot).name,
    fromUsername: username,
    fromName: me.displayName,
    fromEmoji: me.emoji,
    toUsername: input.toUsername,
    toName: to.displayName,
    toEmoji: to.emoji,
    taskId: task.id,
    taskTitle: task.title,
    ...(back ? { backTaskId: back.id, backTitle: back.title } : {}),
    reason: input.reason,
    ...(input.overload ? { overload: input.overload } : {}),
    status: "pending",
    createdAt: Date.now(),
  };
  await kv.hset(teamKey(input.teamId), `swap:${swap.id}`, swap);
  // sample profiles have nobody behind them, so they say yes straight away (like invites)
  if (to.demo) return { swap: await settleSwap(input.teamId, swap, true) };
  return { swap };
}

async function settleSwap(teamId: string, swap: PeerSwap, accept: boolean) {
  const kv = db();
  const all = await kv.hgetall<unknown>(teamKey(teamId));
  const snap = all.snapshot as TeamSnapshot;
  if (accept) {
    // re-check: the lead may have moved things since the request went out
    if (!swappable(all, snap, swap.taskId, swap.fromUsername) || (swap.backTaskId && !swappable(all, snap, swap.backTaskId, swap.toUsername)))
      throw new SocialError("those tasks changed since the request was sent, so this swap can't go through");
  }
  const done: PeerSwap = { ...swap, status: accept ? "accepted" : "declined", respondedAt: Date.now() };
  await Promise.all([
    kv.hset(teamKey(teamId), `swap:${swap.id}`, done),
    accept ? kv.hset(teamKey(teamId), "snapshot", applySwap(snap, done)) : null,
  ]);
  return done;
}

export async function answerSwap(key: string, username: string, teamId: string, swapId: string, action: "accept" | "decline" | "cancel") {
  await ownedProfile(key, username);
  const { kv } = await teamFor(username, teamId);
  const swap = await kv.hget<PeerSwap>(teamKey(teamId), `swap:${swapId}`);
  if (!swap) throw new SocialError("swap request not found", 404);
  if (swap.status !== "pending") throw new SocialError("that swap was already answered");
  if (action === "cancel") {
    if (swap.fromUsername !== username) throw new SocialError("only the person who asked can cancel it", 403);
    const cancelled: PeerSwap = { ...swap, status: "cancelled", respondedAt: Date.now() };
    await kv.hset(teamKey(teamId), `swap:${swapId}`, cancelled);
    return { swap: cancelled };
  }
  if (swap.toUsername !== username) throw new SocialError("this swap request isn't for you", 403);
  return { swap: await settleSwap(teamId, swap, action === "accept") };
}
