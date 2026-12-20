"use client";

import Link from "next/link";
import { Auth } from "@/components/member/AuthForm";
import { useSession, useSocialStatus } from "@/lib/social/client";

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
      </div>
    );
  return <Auth compact />;
}
