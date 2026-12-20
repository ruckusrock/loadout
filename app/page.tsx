"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, Building2, GraduationCap, Sparkles } from "lucide-react";
import ShaderBg from "@/components/ShaderBg";
import { Avatar, SpinBadge, Squiggle, Sticker } from "@/components/bits";
import { useStore } from "@/lib/store";

const line = {
  hidden: { y: "110%" },
  show: (i: number) => ({ y: "0%", transition: { delay: 0.15 + i * 0.12, type: "spring" as const, stiffness: 90, damping: 16 } }),
};

export default function Home() {
  const router = useRouter();
  const loadDemo = useStore((s) => s.loadDemo);
  const enter = (mode: "student" | "firm") => {
    loadDemo(mode, "admin");
    router.push("/admin");
  };
  const toDemo = () => document.getElementById("demo")?.scrollIntoView({ behavior: "smooth" });

  return (
    <main className="overflow-x-hidden">
      {/* ───────── HERO ───────── */}
      <section className="grain relative min-h-[100svh] overflow-hidden text-cream">
        <ShaderBg />
        <div className="grid-bg absolute inset-0" />
        <div className="ribs absolute inset-0 opacity-60" />

        {/* nav */}
        <nav className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-5 pt-5 sm:px-8">
          <Link href="/" className="flex items-center gap-1">
            <span className="rounded-full bg-cream px-3 py-1 text-[13px] font-black tracking-tight text-ink">LOAD</span>
            <span className="relative rounded-full border-2 border-cream px-3 py-0.5 text-[13px] font-black tracking-tight">
              OUT
              <span className="absolute -top-2 -right-1 h-3 w-3 rotate-45 rounded-sm bg-mint" />
            </span>
          </Link>
          <div className="hidden items-center gap-2 md:flex">
            {[
              ["How it works", "#how"],
              ["Features", "#features"],
              ["Firms & teams", "#demo"],
              ["Why it works", "/evidence"],
              ["Employees", "/member"],
            ].map(([t, h]) => (
              <a key={t} href={h} className="rounded-full border border-cream/40 px-3.5 py-1.5 text-[12px] font-semibold backdrop-blur-sm transition hover:bg-cream hover:text-pink">
                {t}
              </a>
            ))}
          </div>
          <button onClick={toDemo} className="rounded-full border-2 border-cream px-4 py-1.5 text-[12px] font-bold transition hover:bg-cream hover:text-pink">
            Try the demo
          </button>
        </nav>

        {/* headline */}
        <div className="relative z-10 mx-auto max-w-7xl px-5 pt-[9vh] pb-16 sm:px-8">
          <h1 className="display text-[clamp(54px,13.4vw,212px)] drop-shadow-[0_6px_30px_rgba(120,0,60,.35)]">
            {[
              <>
                <span className="text-mint">#</span>NOBODY
              </>,
              <>CARRIES</>,
              <>THE TEAM.</>,
            ].map((content, i) => (
              <span key={i} className="block overflow-hidden pb-[0.04em]">
                <motion.span className="block" variants={line} initial="hidden" animate="show" custom={i}>
                  {content}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9 }}
            className="mt-7 max-w-md text-[15px] leading-relaxed text-cream/90 sm:text-base"
          >
            drop in a project. the AI splits it into tasks, matches each one to whoever&apos;s actually got the skills and the free time,
            and taps you on the shoulder before anyone drowns. that&apos;s it. 😌
          </motion.p>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-6 flex flex-wrap gap-3">
            <button onClick={toDemo} className="group flex items-center gap-2 rounded-full bg-cream py-2 pr-2 pl-5 text-sm font-bold text-pink shadow-xl transition hover:scale-[1.03]">
              Try the demo
              <span className="grid h-7 w-7 place-items-center rounded-full bg-pink text-cream transition group-hover:translate-x-0.5">
                <ArrowRight size={15} />
              </span>
            </button>
            <Link href="/onboarding" className="flex items-center gap-1 rounded-full border-2 border-cream/70 px-5 py-2.5 text-sm font-bold backdrop-blur-sm transition hover:bg-cream/15">
              Set up my team <ArrowUpRight size={16} />
            </Link>
          </motion.div>
        </div>

        {/* stickers + squiggles */}
        <div className="pointer-events-none absolute inset-0 z-10 mx-auto max-w-7xl">
          <Squiggle className="absolute top-[13%] right-[6%] w-[22vw] max-w-[260px] min-w-[120px]" variant={0} delay={0.7} />
          <Squiggle className="absolute bottom-[14%] left-[38%] hidden w-[16vw] max-w-[200px] -rotate-12 md:block" variant={2} delay={1.1} />

          <div className="pointer-events-auto absolute top-[36%] right-[9%] sm:right-[16%]">
            <Sticker rotate={-9} delay={0.8} className="glass-pink w-44 p-4 text-center sm:w-52">
              <div className="mx-auto mb-2 w-fit">
                <Avatar emoji="🛹" size={58} />
              </div>
              <div className="text-sm font-black text-cream">arjun · backend</div>
              <div className="text-[11px] text-cream/85">exam week · 4h free</div>
              <div className="mt-2 rounded-full bg-pink/80 px-2 py-1 text-[11px] font-black text-cream">⚠ 132% load</div>
            </Sticker>
          </div>
          <div className="pointer-events-auto absolute right-[30%] bottom-[9%] hidden sm:block">
            <Sticker rotate={8} delay={1.05} className="glass-pink w-52 p-4 text-center">
              <div className="mx-auto mb-2 w-fit">
                <Avatar emoji="🎨" size={58} />
              </div>
              <div className="text-sm font-black text-cream">meera · design</div>
              <div className="text-[11px] text-cream/85">Figma 5/5 · 6h free</div>
              <div className="mt-2 rounded-full bg-mint px-2 py-1 text-[11px] font-black text-ink">✓ takes the staff screen</div>
            </Sticker>
          </div>
        </div>

        <div className="absolute right-5 bottom-6 z-20 sm:right-10 sm:bottom-10">
          <SpinBadge text="try the demo · no sign-up" onClick={toDemo} />
        </div>
      </section>

      {/* ───────── DEMO PICKER ───────── */}
      <section id="demo" className="grid-bg-ink relative px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-bold text-pink">school teams and office teams: no login, just poke around.</p>
          <h2 className="display mt-3 text-[clamp(40px,7vw,96px)] text-ink">
            pick your <span className="text-pink">vibe</span>
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {[
              {
                mode: "student" as const,
                icon: <GraduationCap />,
                tag: "student project team",
                name: "Byte Squad",
                text: "5 students, a canteen pre-order app, a physics exam in the way. watch the AI keep it fair.",
                lead: "enter as team lead",
                tilt: -1.5,
              },
              {
                mode: "firm" as const,
                icon: <Building2 />,
                tag: "firm / organisation",
                name: "Nimbus Labs",
                text: "a 12-person IT studio building a clinic booking app. sprints, code review, client sign-off.",
                lead: "enter as delivery lead",
                tilt: 1.5,
              },
            ].map((d, i) => (
              <motion.div
                key={d.mode}
                initial={{ opacity: 0, y: 30, rotate: 0 }}
                whileInView={{ opacity: 1, y: 0, rotate: d.tilt }}
                whileHover={{ rotate: 0, y: -6 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ delay: i * 0.1, type: "spring", stiffness: 100, damping: 15 }}
                className={`grain relative overflow-hidden rounded-[34px] p-7 ${i === 0 ? "bg-pink text-cream" : "bg-ink text-cream"}`}
              >
                <div className="ribs absolute inset-0 opacity-40" />
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 rounded-full border border-cream/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                      {d.icon} {d.tag}
                    </span>
                    <Sparkles className="text-mint" />
                  </div>
                  <h3 className="display mt-10 text-6xl">{d.name}</h3>
                  <p className="mt-4 max-w-sm text-cream/85">{d.text}</p>
                  <p className="mt-5 max-w-sm rounded-2xl bg-cream/15 px-4 py-2 text-[13px] font-semibold">
                    👉 first thing to try: {d.mode === "student" ? "find who is overloaded (red bar), then open the swap request." : "open a project and read why the AI picked each person."}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button onClick={() => enter(d.mode)} className="rounded-full bg-mint px-5 py-2.5 text-sm font-black text-ink transition hover:scale-105">
                      {d.lead} →
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-6"
          >
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-pink">employee or teammate?</div>
              <div className="display-soft mt-1 text-2xl text-ink">get your @username, accept join requests, do your tasks.</div>
            </div>
            <Link href="/member" className="rounded-full bg-ink px-5 py-3 text-sm font-black text-cream transition hover:scale-105">
              employee portal: log in / sign up →
            </Link>
          </motion.div>
          <div className="mt-8 text-center">
            <Link href="/onboarding" className="inline-flex items-center gap-2 text-sm font-bold text-ink underline decoration-pink decoration-2 underline-offset-4 hover:text-pink">
              or set up your own firm / team in 2 minutes <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* ───────── HOW IT WORKS ───────── */}
      <section id="how" className="relative bg-cream px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="display text-[clamp(40px,7vw,96px)]">
            how it <span className="text-pink">works</span>
          </h2>
          <div className="no-scrollbar mt-12 flex snap-x gap-5 overflow-x-auto pb-6">
            {[
              ["01", "tell it who you are", "student team or firm. firms fill a full profile and the app tunes itself: phases, skills, words, rules."],
              ["02", "find your people", "search anyone's @username, skill or role and send a join request. they accept from their own employee portal."],
              ["03", "drop the project", "one brief. the AI splits it into tasks with skills, hours, order and a clear 'done means…' list."],
              ["04", "approve the picks", "every pick shows why: skill match, free hours, load after. swap anyone in one tap."],
              ["05", "everyone just does their bit", "employees log in and see their tasks. before they submit, the AI checks it against 'done means…'."],
              ["06", "it all comes together", "the AI stitches every submission into one preview, spots clashes and gaps, and scores readiness."],
            ].map(([n, t, d], i) => (
              <motion.div
                key={n}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.07 }}
                className="card w-72 shrink-0 snap-start p-6"
                style={{ rotate: `${i % 2 ? 1.2 : -1.2}deg` }}
              >
                <div className="display text-5xl text-pink">{n}</div>
                <div className="mt-6 text-lg font-black leading-tight">{t}</div>
                <p className="mt-2 text-sm text-ink/65">{d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── FEATURES ───────── */}
      <section id="features" className="grain relative overflow-hidden bg-pink px-5 py-24 text-cream sm:px-8">
        <div className="grid-bg absolute inset-0" />
        <div className="relative mx-auto max-w-6xl">
          <h2 className="display text-[clamp(40px,7vw,96px)]">
            the <span className="text-mint">extras</span>
          </h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["🔥", "overload radar", "live load bar for everyone. warns before you confirm a pick that tips someone over."],
              ["⚖️", "fairness score", "one number for how evenly work is spread, relative to everyone's free time."],
              ["🎯", "explainable picks", "never 'because the AI said so'. every pick lists its reasons."],
              ["✅", "AI pre-review", "checks work against 'done means…' before the lead even sees it."],
              ["🧩", "integration report", "all submissions, one preview: clashes, gaps, readiness %."],
              ["🧾", "contribution ledger", "who did what, in hours and %. receipts for grading and reviews."],
              ["🌱", "stretch mode", "sometimes gives a task to someone who wants to learn it, instead of always the expert."],
              ["🔁", "swap requests", "'i'm drowning' → AI finds the fairest swap → lead approves in a tap."],
            ].map(([e, t, d], i) => (
              <motion.div
                key={t}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                whileHover={{ rotate: i % 2 ? 2 : -2, y: -4 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="glass rounded-[26px] p-5"
              >
                <div className="text-3xl">{e}</div>
                <div className="mt-4 text-base font-black">{t}</div>
                <p className="mt-1 text-sm text-cream/85">{d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-cream px-5 py-12 text-center sm:px-8">
        <p className="mx-auto max-w-2xl text-lg font-bold text-ink">
          In one study of 677 engineering students, 85% had hit a team problem in the past year, most often a “slacker teammate”.
        </p>
        <Link href="/evidence" className="mt-3 inline-block text-sm font-bold text-pink underline decoration-2 underline-offset-4">
          see the research, sources and test results →
        </Link>
      </section>

      <footer className="bg-ink px-5 py-10 text-center text-xs text-cream/60 sm:px-8">
        loadout · built for the ATLAS Hackathon 2026 (MG4 · team workload balancer) · every person, team and firm in the demo is made up · <Link href="/evidence" className="underline">evidence &amp; sources</Link>
      </footer>
    </main>
  );
}
