"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Menu, X } from "lucide-react";
import { useModalKeys } from "./Dialog";

// Notifications and the in-app phone menu, shared by the lead portal and the member portal.

export type Note = {
  id: string; // stable, so "seen" survives reloads
  emoji: string;
  text: string;
  at?: number;
  tone?: "action" | "info" | "good" | "warn";
  /** A note that just repeats a pending swap request, which already has its own count. */
  kind?: "swap-request";
  action?: { label: string; run: () => void };
};

const seenKey = (scope: string) => `loadout-seen-notes-${scope}`;
const listeners = new Set<() => void>();
const readSeen = (scope: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(seenKey(scope)) ?? "[]");
  } catch {
    return [];
  }
};

/** Which notifications this browser has already opened (kept per scope in localStorage). */
export function useUnread(scope: string, notes: Note[]) {
  const raw = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => localStorage.getItem(seenKey(scope)) ?? "[]",
    () => "[]",
  );
  const seen = new Set<string>(JSON.parse(raw) as string[]);
  const unread = notes.filter((n) => !seen.has(n.id));
  const markAll = useCallback(() => {
    const all = [...new Set([...readSeen(scope), ...notes.map((n) => n.id)])].slice(-400);
    localStorage.setItem(seenKey(scope), JSON.stringify(all));
    listeners.forEach((l) => l());
  }, [scope, notes]);
  return { unread, seen, markAll };
}

const Badge = ({ n, light }: { n: number; light?: boolean }) =>
  n > 0 ? (
    <span
      className={`grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-black leading-none ${light ? "bg-cream text-pink" : "bg-pink text-cream"}`}
      aria-hidden
    >
      {n > 9 ? "9+" : n}
    </span>
  ) : null;

/** The number on the phone Menu button: new notifications plus open swap requests, without counting a swap twice. */
export const menuBadge = (unread: Note[], swapCount: number) => unread.filter((n) => n.kind !== "swap-request").length + swapCount;

export function BellButton({ count, onClick, className = "" }: { count: number; onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={count ? `Notifications, ${count} new` : "Notifications"}
      title={count ? `${count} new update${count === 1 ? "" : "s"} you haven't opened yet` : "No new updates"}
      className={`relative flex items-center gap-1.5 rounded-full border border-cream/50 px-2.5 py-1 text-xs font-bold hover:bg-cream/20 ${className}`}
    >
      <Bell size={15} aria-hidden />
      <span className="hidden md:inline">notifications</span>
      <Badge n={count} light />
    </button>
  );
}

const TONE: Record<NonNullable<Note["tone"]>, string> = {
  action: "bg-pink/10",
  info: "bg-ink/4",
  good: "bg-mint/40",
  warn: "bg-amber-100",
};

const ago = (t?: number) => {
  if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

/** Slide-in list of notifications. Opening it marks everything as read. */
export function NotificationsPanel({
  open,
  close,
  notes,
  seen,
  markAll,
  empty = "nothing new. you're all caught up 😌",
}: {
  open: boolean;
  close: () => void;
  notes: Note[];
  seen: Set<string>;
  markAll: () => void;
  empty?: string;
}) {
  const ref = useModalKeys(open, close);
  // remember what was unread when the panel opened, so the dots stay visible while it's open
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setFresh(new Set(notes.filter((n) => !seen.has(n.id)).map((n) => n.id)));
      markAll();
    }, 0);
    return () => clearTimeout(t);
    // only when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm" onClick={close}>
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-0 right-0 flex h-full w-full max-w-md flex-col overscroll-contain bg-cream text-ink shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
              <div className="display text-3xl">notifications</div>
              <button onClick={close} aria-label="Close notifications" className="rounded-full bg-ink/6 p-2 hover:bg-ink/10">
                <X size={16} aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {notes.length === 0 ? (
                <p className="p-6 text-center text-sm text-ink/55">{empty}</p>
              ) : (
                <ul className="space-y-2.5">
                  {notes.map((n) => (
                    <li key={n.id} className={`rounded-2xl p-3.5 text-sm ${TONE[n.tone ?? "info"]}`}>
                      <div className="flex items-start gap-2.5">
                        <span className="text-lg leading-none">{n.emoji}</span>
                        <div className="min-w-0 flex-1">
                          <div className="break-words">{n.text}</div>
                          {(n.at || fresh.has(n.id)) && (
                            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink/45">
                              {fresh.has(n.id) && <span className="rounded-full bg-pink px-1.5 text-[9px] font-black uppercase text-cream">new</span>}
                              {ago(n.at)}
                            </div>
                          )}
                          {n.action && (
                            <button
                              onClick={() => {
                                close();
                                n.action!.run();
                              }}
                              className="mt-2 rounded-full bg-ink px-3 py-1 text-xs font-black text-cream"
                            >
                              {n.action.label} →
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export type MenuItem = { label: string; icon: ReactNode; count?: number; run: () => void; strong?: boolean };

/** The in-app menu on phones: Notifications and Swap requests first, each with its own count. */
export function PhoneMenu({ items, badge }: { items: MenuItem[]; badge?: number }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useModalKeys(open, close);
  const total = badge ?? items.reduce((s, i) => s + (i.strong ? (i.count ?? 0) : 0), 0);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={total ? `Menu, ${total} new` : "Menu"}
        className="flex items-center gap-1.5 rounded-full border border-cream/50 px-2.5 py-1 text-xs font-bold hover:bg-cream/20 sm:hidden"
      >
        <Menu size={14} aria-hidden /> menu
        <Badge n={total} light />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 sm:hidden" onClick={close}>
            <div aria-hidden className="glass-scrim absolute inset-0" />
            <motion.nav
              ref={ref}
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass glass-menu glass-refract absolute inset-x-3 top-3 overscroll-contain rounded-[32px] p-3 text-ink"
            >
              <div className="flex items-center justify-between px-2 pb-2">
                <span className="display text-2xl">menu</span>
                <button onClick={close} aria-label="Close menu" className="rounded-full bg-white/50 p-2 ring-1 ring-white/60">
                  <X size={16} aria-hidden />
                </button>
              </div>
              <ul className="space-y-1.5">
                {items.map((i) => (
                  <li key={i.label}>
                    <button
                      onClick={() => {
                        close();
                        setTimeout(i.run, 60);
                      }}
                      className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left font-black ${i.strong ? "menu-fog menu-fog-pink" : "menu-fog"}`}
                    >
                      <span className="text-pink" aria-hidden>
                        {i.icon}
                      </span>
                      <span className="flex-1">{i.label}</span>
                      <Badge n={i.count ?? 0} />
                    </button>
                  </li>
                ))}
              </ul>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* Tiny bridge between the lead's header (AppShell) and the page under it. */
let pendingSwapCount = 0;
const countListeners = new Set<() => void>();
export function setPendingSwapCount(n: number) {
  if (n === pendingSwapCount) return;
  pendingSwapCount = n;
  countListeners.forEach((l) => l());
}
export const usePendingSwapCount = () =>
  useSyncExternalStore(
    (cb) => {
      countListeners.add(cb);
      return () => countListeners.delete(cb);
    },
    () => pendingSwapCount,
    () => 0,
  );
/** Ask the lead portal to open a tab (from the header menu). */
export const openLeadTab = (tab: string) => window.dispatchEvent(new CustomEvent("loadout:tab", { detail: tab }));
