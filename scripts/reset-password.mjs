// Owner-only password reset for one account, run on your own computer.
//   1. Vercel → loadout → Storage → your Upstash Redis → copy KV_REST_API_URL and KV_REST_API_TOKEN
//      into a new file `.env.admin` in this folder (it's gitignored and never deployed)
//   2. node --env-file=.env.admin scripts/reset-password.mjs <username>
//   3. delete .env.admin
// Prints a one-time password (24h; they must pick a new one on login) + a new recovery code, and logs out all its devices.
import { randomBytes, scryptSync } from "node:crypto";
import { Redis } from "@upstash/redis";

const username = (process.argv[2] || "").replace(/^@/, "").toLowerCase();
const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
if (!username || !url || !token) {
  console.error("usage: node --env-file=.env.admin scripts/reset-password.mjs <username>");
  process.exit(1);
}

const r = new Redis({ url, token });
const hash = (v) => {
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: scryptSync(v, salt, 32).toString("hex") };
};
const CH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const pick = (n) => Array.from(randomBytes(n), (b) => CH[b % CH.length]).join("");

const p = await r.hget("lo:profiles", username);
if (!p || p.demo) {
  console.error(`no account called @${username}`);
  process.exit(1);
}
const temporaryPassword = `${pick(4)}-${pick(4)}-${pick(2)}`.toLowerCase();
const recoveryCode = pick(16).match(/.{4}/g).join("-");
const { reset: _unused, ...rest } = p;
await r.hset("lo:profiles", {
  [username]: { ...rest, password: hash(temporaryPassword), recovery: hash(recoveryCode.replace(/-/g, "")), ownerHashes: [], mustChange: { exp: Date.now() + 24 * 3600_000 } },
});
console.log(`\n@${username} reset ✓\n  one-time password: ${temporaryPassword}   (works for 24 hours)\n  recovery code:     ${recoveryCode}\n`);
console.log(p.email ? "they have an email saved, so 'forgot password?' works for them from now on." : "they'll be asked to add an email when they log in.");
console.log("when they log in, the site makes them pick their own password first.\n");
