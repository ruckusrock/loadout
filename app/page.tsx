"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, ArrowUpRight, Menu, X, Building2, GraduationCap, Sparkles, Sun, Moon } from "lucide-react";
import { FadingBackdrop } from "@/components/FadingBackdrop";
import { HowItWorks } from "@/components/HowItWorks";
import { MemberAuth } from "@/components/member/MemberAuth";
import { Avatar, SpinBadge, Squiggle, Sticker } from "@/components/bits";

const NAV = [
  ["How it works", "#how"],
  ["Features", "#features"],
  ["Start a team", "#start"],
  ["Why it works", "/evidence"],
  ["Log in / sign up", "#login"],
] as const;

const THEME_KEY = "loadout-home-theme";
const themeListeners = new Set<() => void>();
const subscribeTheme = (cb: () => void) => {
  themeListeners.add(cb);
  return () => void themeListeners.delete(cb);
};
const readTheme = () => {
  try {
    return localStorage.getItem(THEME_KEY) === "dark";
  } catch {
    return false;
  }
};

const line = {
  hidden: { y: "110%" },
  show: (i: number) => ({ y: "0%", transition: { delay: 0.15 + i * 0.12, type: "spring" as const, stiffness: 90, damping: 16 } }),
};

export default function Home() {
  const hero = useRef<HTMLElement>(null);
  const [menu, setMenu] = useState(false);
  // Light mode: pink fades to the white grid. Dark mode: pink fades to carbon black. Remembered between visits.
  const dark = useSyncExternalStore(subscribeTheme, readTheme, () => false);
  const toggleTheme = () => {
    try {
      localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
    } catch {}
    themeListeners.forEach((l) => l());
  };
  const fg = dark ? "text-cream" : "text-ink";
  // As the background turns white, the white hero text fades out with it, so it never sits unreadable on white.
  const { scrollYProgress: heroProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const heroFade = useTransform(heroProgress, [0.25, 0.7], [1, 0]);
  const toStart = () => document.getElementById("start")?.scrollIntoView({ behavior: "smooth" });

  return (
    <main className="overflow-x-clip">
      {/* ───────── HERO ───────── */}
      <FadingBackdrop hero={hero} dark={dark} />
      <motion.section ref={hero} style={{ opacity: heroFade }} className="grain relative min-h-[100svh] overflow-hidden pb-[45svh] text-cream">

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
            {NAV.map(([t, h]) => (
              <a key={t} href={h} className="rounded-full border border-cream/40 px-3.5 py-1.5 text-[12px] font-semibold backdrop-blur-sm transition hover:bg-cream hover:text-pink">
                {t}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              aria-pressed={dark}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-9 items-center gap-1.5 rounded-full border-2 border-cream px-2.5 text-[12px] font-bold transition hover:bg-cream hover:text-pink sm:px-3"
            >
              {dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}
              <span className="hidden sm:inline">{dark ? "Light" : "Dark"}</span>
            </button>
            <button onClick={toStart} className="rounded-full border-2 border-cream px-4 py-1.5 text-[12px] font-bold transition hover:bg-cream hover:text-pink">
              Create a team
            </button>
            {/* phones: the links above are hidden, so offer them in a menu */}
            <button
              onClick={() => setMenu((v) => !v)}
              aria-expanded={menu}
              aria-controls="phone-menu"
              aria-label={menu ? "Close menu" : "Open menu"}
              className="grid h-9 w-9 place-items-center rounded-full border-2 border-cream transition hover:bg-cream hover:text-pink md:hidden"
            >
              {menu ? <X size={16} aria-hidden /> : <Menu size={16} aria-hidden />}
            </button>
          </div>
        </nav>
        {menu && (
          <div id="phone-menu" className="relative z-30 mx-5 mt-3 rounded-3xl bg-cream p-2 text-ink shadow-2xl md:hidden">
            {NAV.map(([t, h]) => (
              <a key={t} href={h} onClick={() => setMenu(false)} className="block rounded-2xl px-4 py-3 text-[15px] font-bold hover:bg-pink/10">
                {t}
              </a>
            ))}
          </div>
        )}

        {/* headline */}
        <div className="relative z-10 mx-auto max-w-7xl px-5 pt-[9vh] pb-24 sm:px-8">
          <h1 className="display max-w-[68vw] text-[clamp(34px,11.5vw,150px)] sm:text-[clamp(52px,9vw,150px)] drop-shadow-[0_4px_24px_rgba(120,0,60,.55)] max-sm:max-w-none">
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
            <button onClick={toStart} className="group flex items-center gap-2 rounded-full bg-cream py-2 pr-2 pl-5 text-sm font-bold text-pink shadow-xl transition hover:scale-[1.03]">
              Create a team
              <span className="grid h-7 w-7 place-items-center rounded-full bg-pink text-cream transition group-hover:translate-x-0.5">
                <ArrowRight size={15} />
              </span>
            </button>
            <a href="#login" className="flex items-center gap-1 rounded-full border-2 border-cream/70 px-5 py-2.5 text-sm font-bold backdrop-blur-sm transition hover:bg-cream/15">
              Log in / sign up <ArrowUpRight size={16} />
            </a>
          </motion.div>
        </div>

        {/* stickers + squiggles */}
        <div className="pointer-events-none absolute inset-0 z-10 mx-auto max-w-7xl">
                    <Squiggle className="absolute top-[30%] right-[3%] hidden w-[11vw] max-w-[150px] rotate-12 lg:block" variant={2} delay={1.1} />

          <div className="pointer-events-auto absolute top-[12%] right-[4%] hidden lg:block">
            <Sticker rotate={-9} delay={0.8} className="glass-pink w-44 p-4 text-center sm:w-52">
              <div className="mx-auto mb-2 w-fit">
                <Avatar emoji="🛹" size={58} />
              </div>
              <div className="text-sm font-black text-cream">arjun · backend</div>
              <div className="text-[11px] text-cream/85">exam week · 4h free</div>
              <div className="mt-2 rounded-full bg-pink/80 px-2 py-1 text-[11px] font-black text-cream">⚠ 132% load</div>
            </Sticker>
          </div>
          <div className="pointer-events-auto absolute top-[46%] right-[11%] hidden lg:block">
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
          <SpinBadge text="create a team · free" onClick={toStart} />
        </div>
      </motion.section>

      {/* ───────── START: create a team, or log in ───────── */}
      <section id="start" className="relative px-5 py-40 sm:px-8">
        <div className="relative mx-auto max-w-6xl">
          <p className="text-sm font-bold text-pink">two ways in. pick the one that fits you.</p>
          <h2 className={`display mt-3 text-[clamp(36px,7vw,96px)] ${fg}`}>
            start your <span className="text-pink">team</span>
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {[
              {
                mode: "student",
                icon: <GraduationCap />,
                tag: "student project team",
                name: "Student team",
                text: "a quick 2-minute setup. exam-aware hours, simple words, and a ledger for grading.",
                tilt: -1.5,
              },
              {
                mode: "firm",
                icon: <Building2 />,
                tag: "firm / organisation",
                name: "Firm or office",
                text: "set up your firm once. the app tunes phases, skills, words and overload rules to you.",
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
                className={`grain relative overflow-hidden rounded-[34px] p-7 ${i === 0 ? "bg-pink text-cream" : `bg-ink text-cream ${dark ? "border border-white/15" : ""}`}`}
              >
                <div className="ribs absolute inset-0 opacity-40" />
                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 rounded-full border border-cream/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                      {d.icon} {d.tag}
                    </span>
                    <Sparkles className="shrink-0 text-mint" />
                  </div>
                  <h3 className="display mt-10 text-[clamp(34px,10vw,60px)] break-words">{d.name}</h3>
                  <p className="mt-4 max-w-sm text-cream/85">{d.text}</p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link href={`/onboarding?type=${d.mode}`} className="rounded-full bg-mint px-5 py-2.5 text-sm font-black text-ink transition hover:scale-105">
                      create this team →
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div
            id="login"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mt-10 grid items-start gap-6 md:grid-cols-[1fr_440px]"
          >
            <div className="pt-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-pink">employee or student?</div>
              <h3 className={`display-soft mt-1 text-3xl sm:text-4xl ${fg}`}>log in or sign up here.</h3>
              <p className={`mt-3 max-w-md ${dark ? "text-cream/70" : "text-ink/65"}`}>
                get your @username, accept join requests from your team, and do your tasks. your lead finds you by your @username.
              </p>
            </div>
            <MemberAuth />
          </motion.div>
        </div>
      </section>

      {/* ───────── HOW IT WORKS ───────── */}
      <HowItWorks dark={dark} />

      {/* ───────── FEATURES ───────── */}
      <section id="features" className={`relative px-5 pt-[40svh] pb-40 sm:px-8 ${fg}`}>
        <div className="relative mx-auto max-w-6xl">
          <h2 className="display text-[clamp(40px,7vw,96px)]">
            the <span className="text-pink">extras</span>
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
                className={`rounded-[26px] border p-5 backdrop-blur-md ${dark ? "border-white/15 bg-white/[0.07] shadow-[0_10px_40px_rgba(0,0,0,.35)]" : "border-white/70 bg-white/45 shadow-[0_10px_40px_rgba(0,90,70,.12)]"}`}
              >
                <div className="text-3xl">{e}</div>
                <div className="mt-4 text-base font-black">{t}</div>
                <p className={`mt-1 text-sm ${dark ? "text-cream/75" : "text-ink/75"}`}>{d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className={`relative px-5 py-24 text-center sm:px-8 ${fg}`}>
        <p className="mx-auto max-w-2xl text-lg font-bold">
          In one study of 677 engineering students, 85% had hit a team problem in the past year, most often a “slacker teammate”.
        </p>
        <Link href="/evidence" className="mt-3 inline-block text-sm font-bold text-pink underline decoration-2 underline-offset-4">
          see the research, sources and test results →
        </Link>
      </section>

            <footer className={`relative px-5 pt-6 pb-12 text-center text-xs sm:px-8 ${dark ? "text-cream/60" : "text-ink/60"}`}>
        loadout · built for the ATLAS Hackathon 2026 (MG4 · team workload balancer) · <Link href="/evidence" className="underline">evidence &amp; sources</Link>
      </footer>
    </main>
  );
}
