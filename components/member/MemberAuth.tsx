"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Auth } from "@/components/member/AuthForm";
import { social, SocialFail, useSession, useSocialStatus } from "@/lib/social/client";
import { useStore } from "@/lib/store";
import type { Workspace } from "@/lib/types";

type SavedTeam = { id: string; name: string; mode: "student" | "firm" };

// Team leads: the teams saved to this account, with a button that opens the portal (restoring it on a new device).
function LeadTeams({ username }: { username: string }) {
  const router = useRouter();
  const [teams, setTeams] = useState<SavedTeam[]>([]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    social<{ teams: SavedTeam[] }>("lead/list", { username })
      .then((r) => live && setTeams(r.teams))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [username]);

  async function open(t: SavedTeam) {
    setErr("");
    setBusy(t.id);
    try {
      const { workspaces, setActive, addWorkspace } = useStore.getState();
      // a copy already on this device is the newest one (it saves itself), so only fetch when it's missing
      if (workspaces.some((w) => w.id === t.id)) setActive(t.id);
      else {
        const r = await social<{ workspace: Workspace }>("lead/restore", { username, id: t.id });
        addWorkspace({ ...r.workspace, leadAccount: username });
      }
      router.push("/admin");
    } catch (e) {
      setErr(e instanceof SocialFail ? e.message : "couldn't reach the server");
      setBusy("");
    }
  }

  if (!teams.length) return null;
  return (
    <div className="mt-5 border-t border-ink/10 pt-4">
      <p className="text-sm font-bold text-pink">team lead? your team portal</p>
      <div className="mt-2 flex flex-col gap-2">
        {teams.map((t) => (
          <button
            key={t.id}
            disabled={Boolean(busy)}
            onClick={() => open(t)}
            className="rounded-full bg-pink px-5 py-3 text-left text-sm font-black text-cream transition hover:scale-[1.02] disabled:opacity-60"
          >
            {busy === t.id ? "opening…" : `open my team portal: ${t.name} →`}
          </button>
        ))}
      </div>
      {err && <p className="mt-2 text-sm font-bold text-pink">{err}</p>}
    </div>
  );
}

// The employee / student log-in and sign-up card shown on the homepage.
export function MemberAuth() {
  const username = useSession();
  const status = useSocialStatus();
  if (username === undefined || status === null) return <div className="card p-6 text-sm text-ink/50">loading…</div>;
  if (!status.connected)
    return <div className="card p-6 text-sm">the people directory isn&apos;t connected yet. try again in a bit.</div>;
  if (username)
    return (
      <div className="card p-6">
        <p className="text-sm font-bold text-pink">you&apos;re logged in</p>
        <p className="display-soft mt-1 text-2xl break-words text-ink">@{username}</p>
        <Link href="/member" className="mt-4 inline-block rounded-full bg-ink px-5 py-3 text-sm font-black text-cream transition hover:scale-105">
          open my tasks →
        </Link>
        <LeadTeams username={username} />
      </div>
    );
  return <Auth compact />;
}
