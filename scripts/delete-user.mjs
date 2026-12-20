// Owner-only: permanently delete one account, run on your own computer.
//   node --env-file=.env.admin scripts/delete-user.mjs <username>
// (.env.admin holds KV_REST_API_URL + KV_REST_API_TOKEN from Vercel → Storage → Upstash.)
// Removes the profile, its private email entry and its join requests, and takes it off any team.
import { createInterface } from "node:readline/promises";
import { Redis } from "@upstash/redis";

const username = (process.argv[2] || "").replace(/^@/, "").toLowerCase();
const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
if (!username || !url || !token) {
  console.error("usage: node --env-file=.env.admin scripts/delete-user.mjs <username>");
  process.exit(1);
}
const r = new Redis({ url, token });
const p = await r.hget("lo:profiles", username);
if (!p) {
  console.error(`no account called @${username}`);
  process.exit(1);
}
const inbox = (await r.hgetall(`lo:inbox:${username}`)) ?? {};
const teams = Object.values(inbox).filter((i) => i.status === "accepted");
console.log(`@${username} (${p.displayName}) · ${teams.length} team(s): ${teams.map((t) => t.teamName).join(", ") || "none"}`);

const rl = createInterface({ input: process.stdin, output: process.stdout });
const typed = (await rl.question(`this can't be undone. type ${username} to delete: `)).trim();
rl.close();
if (typed !== username) {
  console.log("cancelled, nothing deleted");
  process.exit(0);
}

for (const inv of teams) await r.hset(`lo:team:${inv.teamId}`, { [`inv:${inv.id}`]: { ...inv, status: "removed", respondedAt: Date.now() } });
await r.del(`lo:inbox:${username}`);
if (p.email) await r.hdel("lo:emails", p.email);
await r.hdel("lo:profiles", username);
console.log(`@${username} deleted ✓`);
