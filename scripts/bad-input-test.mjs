// Sends awkward input to every AI route and checks nothing crashes (no 500, no stack trace).
// Run with the app up:  node scripts/bad-input-test.mjs http://localhost:3000
const base = process.argv[2] || "http://localhost:3000";
const routes = ["breakdown", "review", "setup", "integrate", "standup"];
const bodies = {
  "empty object": {}, "null fields": { title: null, brief: null, team: null },
  "huge text": { title: "x", brief: "y".repeat(50000) },
  "script tag": { title: "<script>alert(1)</script>", brief: "<img src=x onerror=alert(1)>", deadlineDays: 7, mode: "student", team: [] },
  "negative/NaN numbers": { title: "t", brief: "b", deadlineDays: -5, team: [{ name: "a", role: "r", skills: [], hoursPerWeek: -3 }] },
  "emoji + non-English": { title: "🚀 परियोजना", brief: "ऐप बनाओ 🎉", deadlineDays: 14, mode: "student", phases: [], skillLibrary: [], team: [] },
};
let bad = 0, n = 0;
const h = () => ({ "content-type": "application/json", "x-forwarded-for": `10.9.${Math.floor(++n / 250)}.${n % 250}` }); // new IP each call so the rate limit does not hide results
for (const r of routes) {
  for (const [name, body] of Object.entries(bodies)) {
    const res = await fetch(`${base}/api/ai/${r}`, { method: "POST", headers: h(), body: JSON.stringify(body) });
    const text = await res.text();
    const crashed = res.status >= 500 && res.status !== 503 || /at .*\.(ts|js):\d+|TypeError|ReferenceError/.test(text);
    if (crashed) bad++;
    console.log(`${crashed ? "FAIL" : "ok  "} ${r} / ${name}: ${res.status} ${text.slice(0, 80).replace(/\n/g, " ")}`);
  }
  const res = await fetch(`${base}/api/ai/${r}`, { method: "POST", headers: h(), body: "not json{" });
  console.log(`${res.status === 400 ? "ok  " : "FAIL"} ${r} / invalid JSON: ${res.status}`);
  if (res.status !== 400) bad++;
}
console.log(bad ? `\n${bad} problem(s)` : "\nAll awkward inputs handled without a crash.");
process.exit(bad ? 1 : 0);
