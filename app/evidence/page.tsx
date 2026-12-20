import Link from "next/link";
import { compare, sources, userTests } from "@/lib/evidence";
import { DriftBackdrop } from "@/components/DriftBackdrop";

export const metadata = { title: "Why Loadout: the problem, the evidence, the tests" };

// Numbers below come from `npx tsx scripts/sample-cases.ts` (made-up teams only).
const cases = [
  {
    title: "Sample student team: 5 students, 8 tasks",
    rows: [["Split evenly", "67%", "0", "7", "88"], ["Most skilled gets it", "67%", "0", "1", "83"], ["Loadout", "87%", "0", "1", "75"]],
    note: "Loadout's “stretch mode” was on, so it gave some tasks to people who want to learn. That costs a little fairness on purpose.",
  },
  {
    title: "Sample firm: 6 people, 8 tasks",
    rows: [["Split evenly", "65%", "0", "5", "63"], ["Most skilled gets it", "32%", "0", "0", "75"], ["Loadout", "32%", "0", "0", "75"]],
    note: "Here the skilled-first rule and Loadout agree, because nobody is short of time.",
  },
  {
    title: "Sample student team when one person has only 1 hour a week",
    rows: [["Split evenly", "267%", "1", "7", "58"], ["Most skilled gets it", "267%", "1", "1", "55"], ["Loadout", "87%", "0", "2", "61"]],
    note: "The case the problem is about. Both simple rules bury the busy student; Loadout does not.",
  },
];

const h2 = "display text-3xl sm:text-4xl";

export default function Evidence() {
  return (
    <main className="relative min-h-screen text-ink">
      <DriftBackdrop />
      <header className="bg-pink px-5 py-4 text-cream sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/" className="text-sm font-black underline underline-offset-4">← back to Loadout</Link>
          <span className="text-xs font-bold uppercase tracking-wider">MG4 · Team Workload Balancer</span>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-14 px-5 py-12 sm:px-8">
        <section>
          <h1 className="display text-5xl sm:text-6xl">Why Loadout exists</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed">
            <b>Who it is for:</b> a team of 3 to 6 students (or a small firm) with one project, one deadline, and different skills and free hours.
            <br />
            <b>What goes wrong:</b> the work is split by who speaks up first, not by skill or free time. Someone ends up carrying it, others coast, and nobody notices until the deadline.
          </p>
        </section>

        <section>
          <h2 className={h2}>How big is the problem?</h2>
          <p className="mt-3 max-w-2xl">Published research, not our opinion. Each link opens the original.</p>
          <ul className="mt-5 space-y-4">
            {sources.map((s) => (
              <li key={s.id} className="rounded-2xl border-2 border-ink/10 bg-white p-5">
                <p className="font-bold">{s.finding}</p>
                <p className="mt-2 text-sm text-ink/70">{s.cite}</p>
                <a href={s.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-bold text-pink underline underline-offset-4">
                  open source ↗
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink/60">The first study is about engineering undergraduates, not school students, so treat it as the closest public evidence rather than an exact match.</p>
        </section>

        <section>
          <h2 className={h2}>Why not a chat group or a task board?</h2>
          <p className="mt-3 max-w-2xl text-sm text-ink/60">Our reading of how these tools work by default. It is a comparison of features, not a lab test.</p>
          <div className="mt-5 overflow-x-auto rounded-2xl border-2 border-ink/10 bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-ink text-cream">
                <tr><th className="p-3">You need to…</th><th className="p-3">Group chat</th><th className="p-3">Task board</th><th className="p-3 text-mint">Loadout</th></tr>
              </thead>
              <tbody>
                {compare.map((r) => (
                  <tr key={r.need} className="border-t border-ink/10 align-top">
                    <td className="p-3 font-bold">{r.need}</td><td className="p-3">{r.chat}</td><td className="p-3">{r.board}</td><td className="p-3 font-semibold">{r.loadout}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className={h2}>Sample-case results</h2>
          <p className="mt-3 max-w-2xl">
            We ran the same made-up teams through two simple ways of splitting work and through Loadout&apos;s engine. “Skill gaps” counts tasks given to someone
            more than one level below what the task needs. “Fairness” is 100 when load is perfectly even. Repeat it yourself with <code className="rounded bg-ink/5 px-1">npx tsx scripts/sample-cases.ts</code>.
          </p>
          {cases.map((c) => (
            <div key={c.title} className="mt-6">
              <h3 className="font-black">{c.title}</h3>
              <div className="mt-2 overflow-x-auto rounded-2xl border-2 border-ink/10 bg-white">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="bg-ink/5"><tr><th className="p-3">Method</th><th className="p-3">Busiest person&apos;s load</th><th className="p-3">People overloaded</th><th className="p-3">Skill gaps</th><th className="p-3">Fairness</th></tr></thead>
                  <tbody>
                    {c.rows.map((r) => (
                      <tr key={r[0]} className={`border-t border-ink/10 ${r[0] === "Loadout" ? "bg-mint/30 font-bold" : ""}`}>{r.map((v, i) => <td key={i} className="p-3">{v}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-sm text-ink/70">{c.note}</p>
            </div>
          ))}
          <p className="mt-4 text-sm text-ink/60">Honest reading: Loadout matters most when someone is short of time. When everyone has room, a simple rule does about as well.</p>
        </section>

        <section>
          <h2 className={h2}>Tested with real people</h2>
          {userTests.length === 0 ? (
            <div className="mt-4 rounded-2xl border-2 border-dashed border-pink/50 bg-pink/5 p-5">
              <p className="font-bold">Testing is in progress. No results are claimed yet.</p>
              <p className="mt-1 text-sm">
                The test is one minute: create a team, add a project, then find who is overloaded and approve one task. We record the time, where they got stuck, and what we changed.
              </p>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto rounded-2xl border-2 border-ink/10 bg-white">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-ink/5"><tr><th className="p-3">Tester</th><th className="p-3">Task</th><th className="p-3">Seconds</th><th className="p-3">Where stuck</th><th className="p-3">What we changed</th></tr></thead>
                <tbody>
                  {userTests.map((t, i) => (
                    <tr key={i} className="border-t border-ink/10"><td className="p-3">{t.who}</td><td className="p-3">{t.task}</td><td className="p-3">{t.seconds}</td><td className="p-3">{t.stuck}</td><td className="p-3">{t.change}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-ink p-8 text-cream">
          <h2 className="display text-3xl">Try it in a minute</h2>
          <p className="mt-2 text-cream/80">Create a student team, add a project and look for the red “overloaded” warning.</p>
          <Link href="/#start" className="mt-5 inline-block rounded-full bg-mint px-6 py-3 font-black text-ink">Create a team →</Link>
        </section>
      </div>
    </main>
  );
}
