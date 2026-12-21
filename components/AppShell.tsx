"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BarChart3, Bell, BookOpen, FolderKanban, ListChecks, Moon, Repeat, Settings2, Sun, Users } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { useTheme } from "@/lib/theme";
import { useHydrated, useStore } from "@/lib/store";
import { Avatar } from "./bits";
import { DriftBackdrop } from "./DriftBackdrop";
import { MuteButton } from "./MuteButton";
import { HelpGuide } from "./HelpGuide";
import { BellButton, menuBadge, NotificationsPanel, openLeadTab, PhoneMenu, usePendingSwapCount, useUnread, type Note } from "./Inbox";
import type { Workspace } from "@/lib/types";

/** The lead's notifications: what happened in the team, newest first (swaps, joins, hand-ins...). */
function leadNotes(ws: Workspace): Note[] {
  return ws.activity.slice(0, 40).map((a) => {
    const first = [...a.text][0] ?? "";
    const hasEmoji = /\p{Extended_Pictographic}/u.test(first);
    const emoji = hasEmoji ? first : /submitted|handed in/i.test(a.text) ? "📥" : /joined/i.test(a.text) ? "🎉" : /approved/i.test(a.text) ? "✅" : /sent back/i.test(a.text) ? "↩️" : /AI|report/i.test(a.text) ? "✦" : "•";
    const text = hasEmoji ? a.text.slice(first.length).trim() : a.text;
    const tone: Note["tone"] = /🔁|swap/i.test(a.text) ? "info" : /joined|approved/i.test(a.text) ? "good" : /stuck|heads up|over/i.test(a.text) ? "warn" : "info";
    const tab = /🔁|swap/i.test(a.text) ? "swaps" : /submitted|handed in|stuck/i.test(a.text) ? "projects" : /joined/i.test(a.text) ? "team" : null;
    const action = tab ? { label: tab === "swaps" ? "see swaps" : tab === "team" ? "see team" : "open", run: () => openLeadTab(tab) } : undefined;
    return { id: `${ws.id}:${a.id}`, emoji, text: text.charAt(0).toUpperCase() + text.slice(1), at: a.at, tone: /🆘/.test(a.text) ? "warn" : tone, action, ...(/asked for a swap/i.test(a.text) ? { kind: "swap-request" as const } : {}) };
  });
}

export function useAIStatus() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((j) => setOn(Boolean(j.ai)))
      .catch(() => setOn(false));
  }, []);
  return on;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { dark, toggle: toggleTheme } = useTheme();
  const hydrated = useHydrated();
  const ws = useStore((s) => s.workspaces.find((w) => w.id === s.activeId));
  const ai = useAIStatus();
  const [notesOpen, setNotesOpen] = useState(false);
  const notes = useMemo(() => (ws ? leadNotes(ws) : []), [ws]);
  const { unread, seen, markAll } = useUnread(`lead-${ws?.id ?? "none"}`, notes);
  const swapCount = usePendingSwapCount();

  if (!hydrated) return <div className="grid min-h-screen place-items-center text-sm text-ink/50">loading…</div>;
  if (!ws)
    return (
      <div className="relative grid min-h-screen place-items-center p-6 text-center">
        <DriftBackdrop vivid />
        <div>
          <div className="display text-5xl">no team yet</div>
          <p className="mt-3 text-ink/60">set up your team to get started.</p>
          <Link href="/#start" className="mt-6 inline-block rounded-full bg-pink px-5 py-2.5 font-bold text-cream">
            create a team →
          </Link>
        </div>
      </div>
    );

  const admin = ws.members.find((m) => m.isAdmin);

  return (
    <div className="work-page grid-bg-ink min-h-screen">
      <header className="grain relative z-30 overflow-visible bg-pink text-cream">
        <div className="blob-bg absolute inset-0 opacity-70" />
        <div className="ribs absolute inset-0 opacity-50" />
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-1">
            <span className="rounded-full bg-cream px-2.5 py-0.5 text-[12px] font-black text-ink">LOAD</span>
            <span className="rounded-full border-2 border-cream px-2.5 py-0 text-[12px] font-black">OUT</span>
          </Link>
          <div className="ml-1 flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-black">{ws.name}</span>
            <span className="rounded-full bg-cream/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              {ws.mode === "firm" ? "firm" : "student team"}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <PhoneMenu
              badge={menuBadge(unread, swapCount)}
              items={[
                { label: "Notifications", icon: <Bell size={18} />, count: unread.length, strong: true, run: () => setNotesOpen(true) },
                { label: "Swap requests", icon: <Repeat size={18} />, count: swapCount, strong: true, run: () => openLeadTab("swaps") },
                { label: `${ws.config.vocabulary.project.charAt(0).toUpperCase()}${ws.config.vocabulary.project.slice(1)}s`, icon: <FolderKanban size={18} />, run: () => openLeadTab("projects") },
                { label: "My tasks", icon: <ListChecks size={18} />, run: () => openLeadTab("mine") },
                { label: "Team", icon: <Users size={18} />, run: () => openLeadTab("team") },
                { label: "Contribution ledger", icon: <BarChart3 size={18} />, run: () => openLeadTab("ledger") },
                { label: "Workspace setup", icon: <Settings2 size={18} />, run: () => openLeadTab("setup") },
                { label: "How do I use this?", icon: <BookOpen size={18} />, run: () => window.dispatchEvent(new Event("loadout:help")) },
                { label: dark ? "Light mode" : "Dark mode", icon: dark ? <Sun size={18} /> : <Moon size={18} />, run: toggleTheme },
              ]}
            />
            <BellButton count={unread.length} onClick={() => setNotesOpen(true)} />
            <HelpGuide />
            <MuteButton />
            <span
              title={ai ? "Live AI is connected" : "AI not connected: the offline planner is used"}
              className={`hidden rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider sm:inline ${
                ai ? "bg-mint text-ink" : "bg-ink/30 text-cream"
              }`}
            >
              {ai === null ? "…" : ai ? "✦ AI live" : "AI offline mode"}
            </span>
            <span className="flex items-center gap-2 rounded-full bg-cream py-1 pr-3 pl-1 text-sm font-bold text-ink">
              <Avatar emoji={admin?.emoji ?? "🧢"} size={26} ring="transparent" />
              <span className="hidden sm:inline">
                {admin?.name ?? "Lead"} · {ws.config.vocabulary.admin.toLowerCase()}
              </span>
            </span>
            <div className="hidden md:block">
              <ThemeToggle dark={dark} onToggle={toggleTheme} />
            </div>
          </div>
        </div>
      </header>
      <NotificationsPanel open={notesOpen} close={() => setNotesOpen(false)} notes={notes} seen={seen} markAll={markAll} empty="nothing's happened in the team yet." />
      {children}
    </div>
  );
}
