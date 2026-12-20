"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Confetti } from "@/components/Confetti";
import { Avatar } from "@/components/bits";
import { sfx } from "@/lib/sfx";
import { awards, bossOf, squadStats } from "@/lib/teamfun";
import type { Project, Workspace } from "@/lib/types";

/** Level chip in the lead's greeting. */
export function SquadLevel({ ws }: { ws: Workspace }) {
  const s = squadStats(ws);
  const prev = useRef(s.level);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (s.level > prev.current) {
      setBurst((b) => b + 1);
      sfx("levelup");
    }
    prev.current = s.level;
  }, [s.level]);
  return (
    <motion.div whileHover={{ rotate: -2, scale: 1.03 }} className="inline-flex items-center gap-3 rounded-full bg-ink py-1.5 pr-4 pl-1.5 text-cream">
      <Confetti burst={burst} />
      <span className="grid h-9 w-9 place-items-center rounded-full bg-mint font-black text-ink">{s.level}</span>
      <div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-mint">squad lvl · {s.name}</div>
        <div className="mt-0.5 flex items-center gap-2">
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-cream/20">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-pink to-mint" initial={{ width: 0 }} animate={{ width: `${s.progress}%` }} />
          </div>
          <span className="text-[11px] font-bold">{s.xp} XP</span>
        </div>
      </div>
    </motion.div>
  );
}

/** Hall of fame: auto awards from real work. */
export function HallOfFame({ ws }: { ws: Workspace }) {
  const list = awards(ws);
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="display-soft text-xl">hall of fame 🏆</span>
        <span className="text-[11px] text-ink/45">earned from real work, updates live</span>
      </div>
      {list.length === 0 ? (
        <p className="mt-3 text-sm text-ink/55">no awards yet. approve some work and the trophies start rolling in.</p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((a, i) => (
            <motion.div
              key={a.id}
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.06 }}
              whileHover={{ rotate: i % 2 ? 1.5 : -1.5, y: -3 }}
              className="flex items-center gap-3 rounded-[22px] bg-gradient-to-br from-pink/10 to-mint/30 p-3"
            >
              <span className="text-3xl">{a.emoji}</span>
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wider text-pink">{a.title}</div>
                <div className="flex items-center gap-1.5 font-black">
                  <Avatar emoji={a.member.emoji} size={20} ring="transparent" /> <span className="truncate">{a.member.name}</span>
                </div>
                <div className="text-[11px] text-ink/55">{a.why}</div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The project as a boss fight: finished work deals damage. */
export function BossBattle({ ws, project }: { ws: Workspace; project: Project }) {
  const b = bossOf(ws, project);
  const pct = (b.hp / b.max) * 100;
  const prev = useRef(b.hp);
  const [hitKey, setHitKey] = useState(0);
  const [burst, setBurst] = useState(0);
  const [dmg, setDmg] = useState<number | null>(null);
  useEffect(() => {
    if (b.hp < prev.current) {
      setDmg(prev.current - b.hp);
      setHitKey((k) => k + 1);
      if (b.hp === 0) {
        setBurst((x) => x + 1);
        sfx("win");
      } else sfx("hit");
    }
    prev.current = b.hp;
  }, [b.hp]);

  return (
    <div className={`grain relative mt-5 overflow-hidden rounded-[28px] p-5 ${b.defeated ? "bg-mint text-ink" : "bg-ink text-cream"}`}>
      <Confetti burst={burst} />
      <div className="ribs absolute inset-0 opacity-25" />
      <div className="relative flex flex-wrap items-center gap-4">
        <motion.div
          key={hitKey}
          animate={b.defeated ? { rotate: 180, scale: 0.8, opacity: 0.6 } : hitKey ? { x: [0, -10, 10, -6, 6, 0], rotate: [0, -8, 8, 0] } : { y: [0, -4, 0] }}
          transition={b.defeated ? { duration: 0.6 } : hitKey ? { duration: 0.5 } : { repeat: Infinity, duration: 2 }}
          className="relative text-6xl"
        >
          {b.emoji}
          <AnimatePresence>
            {dmg && (
              <motion.span
                key={hitKey}
                initial={{ y: 0, opacity: 1 }}
                animate={{ y: -40, opacity: 0 }}
                transition={{ duration: 1.2 }}
                onAnimationComplete={() => setDmg(null)}
                className="absolute -top-2 -right-6 text-lg font-black text-pink"
              >
                -{dmg}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
        <div className="min-w-[200px] flex-1">
          <div className="text-[10px] font-bold uppercase tracking-widest opacity-60">{b.defeated ? "boss defeated 🏆" : "boss battle"}</div>
          <div className="display-soft text-2xl">{b.name}</div>
          <div className="mt-2 h-4 overflow-hidden rounded-full bg-cream/15">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-pink to-[#ff6fb1]" animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 70 }} />
          </div>
          <div className="mt-1 text-xs font-bold opacity-70">
            {b.defeated ? `the squad dealt all ${b.max} damage. GG.` : `${b.hp} / ${b.max} HP · every approved task hits for its hours`}
          </div>
        </div>
        {b.top.length > 0 && (
          <div className="text-xs">
            <div className="font-bold uppercase tracking-widest opacity-60">top damage</div>
            {b.top.map((t, i) => (
              <div key={t.m.id} className="mt-1 flex items-center gap-1.5 font-bold">
                {["🥇", "🥈", "🥉"][i]} {t.m.emoji} {t.m.name} <span className="opacity-60">{t.d}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const KUDOS = ["🔥", "👏", "💯", "🐐"];

/** Lead sends kudos on finished work. */
export function KudosBar({ kudos, onSend }: { kudos?: string[]; onSend: (e: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-bold text-ink/50">send kudos:</span>
      {KUDOS.map((e) => (
        <motion.button key={e} whileTap={{ scale: 1.5, rotate: 15 }} onClick={() => onSend(e)} className="rounded-full bg-ink/5 px-2 py-0.5 text-base hover:bg-pink/15">
          {e}
        </motion.button>
      ))}
      {kudos && kudos.length > 0 && <span className="ml-1 text-sm">{kudos.join("")}</span>}
    </div>
  );
}
