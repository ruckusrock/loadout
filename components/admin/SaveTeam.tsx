"use client";

import { useEffect, useRef, useState } from "react";
import { Cloud, X } from "lucide-react";
import { Auth } from "@/components/member/AuthForm";
import { useModalKeys } from "@/components/Dialog";
import { social, SocialFail, useSession, useSocialStatus } from "@/lib/social/client";
import { useStore } from "@/lib/store";
import type { Workspace } from "@/lib/types";

/** Saves the whole team to the lead's account, so they can log back in from any browser or device. */
export function SaveTeam({ ws, toast }: { ws: Workspace; toast: (s: string) => void }) {
  const username = useSession();
  const status = useSocialStatus();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const last = useRef("");
  const linked = Boolean(username && ws.leadAccount === username);
  useModalKeys(open, () => setOpen(false));

  async function save(user: string, quiet = false) {
    // leadAccount is set first so the saved copy already says where it lives
    const snap = { ...useStore.getState().ws()!, leadAccount: user };
    try {
      const r = await social<{ savedAt: number }>("lead/save", { username: user, workspace: snap });
      last.current = JSON.stringify({ ...snap, shareId: 0 });
      setSavedAt(r.savedAt);
      setError("");
      return true;
    } catch (e) {
      const msg = e instanceof SocialFail ? e.message : "couldn't reach the server";
      setError(msg);
      if (!quiet) toast(`couldn't save the team: ${msg}`);
      return false;
    }
  }

  async function link(user: string) {
    if (await save(user)) {
      useStore.getState().update((w) => ({ ...w, leadAccount: user }));
      toast(`team saved to @${user} ☁️ log in any time to get back`);
      setOpen(false);
    }
  }

  // signed in while the box is open: save straight away
  useEffect(() => {
    if (!open || !username) return;
    const t = setTimeout(() => void link(username), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, username]);

  // once linked, keep the saved copy up to date a few seconds after each change
  useEffect(() => {
    if (!linked || !username) return;
    const body = JSON.stringify({ ...ws, shareId: 0 });
    if (body === last.current) return;
    const t = setTimeout(() => void save(username, true), 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws, linked, username]);

  if (status && !status.connected) return null;

  if (linked)
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold text-ink/60">
        <Cloud size={14} aria-hidden className="text-mint" />
        <span>
          {error ? `couldn't save just now (${error})` : `saved to @${username}${savedAt ? " just now" : ""}. log in on the homepage to open this portal anywhere.`}
        </span>
      </div>
    );

  if (hidden) return null;

  return (
    <>
      <div className="card mt-5 flex flex-wrap items-center gap-3 p-4">
        <Cloud size={22} aria-hidden className="text-pink" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-black">{ws.leadAccount ? `log in as @${ws.leadAccount} to keep this team saved` : "save your team so you can log back in"}</div>
          <p className="text-ink/60">your team only lives in this browser right now. save it to an account to open it again from any device.</p>
        </div>
        <button onClick={() => setOpen(true)} className="rounded-full bg-pink px-4 py-2 text-sm font-black text-cream transition hover:scale-105">
          {username ? `save to @${username}` : "save with a login"}
        </button>
        <button onClick={() => setHidden(true)} aria-label="Hide this for now" className="rounded-full p-1.5 text-ink/40 hover:bg-ink/5">
          <X size={16} aria-hidden />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/60 p-4 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Save your team" className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-3 rounded-3xl bg-cream p-4 text-sm text-ink">
              <p>
                <b>Log in or sign up</b>, and this team is saved to your account right away. next time, log in on the homepage and tap <b>open my team portal</b>.
              </p>
              <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-1 hover:bg-ink/5">
                <X size={16} aria-hidden />
              </button>
            </div>
            {error && <p className="mb-3 rounded-2xl bg-cream p-3 text-sm font-bold text-pink">{error}</p>}
            <Auth compact />
          </div>
        </div>
      )}
    </>
  );
}
