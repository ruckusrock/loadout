"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";

const KEY = "loadout-privacy-notice";

/* A friendly bar at the bottom of the screen until the visitor accepts. The choice is
   remembered in this browser's local storage, so it never comes back after Accept. */
export function PrivacyBar() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let seen = false;
    try {
      seen = !!localStorage.getItem(KEY);
    } catch {}
    const t = setTimeout(() => setShow(!seen), 0);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  function accept() {
    try {
      localStorage.setItem(KEY, "accepted");
    } catch {}
    setShow(false);
  }
  return (
    <div
      role="region"
      aria-label="Privacy notice"
      className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-3xl rounded-3xl border-2 border-pink bg-white p-4 text-ink shadow-[0_20px_50px_-12px_rgb(228_19_123/0.5)] sm:flex sm:items-center sm:gap-4 sm:p-5"
    >
      <div className="flex items-start gap-3 sm:flex-1">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mint text-ink">
          <ShieldCheck size={20} />
        </span>
        <p className="text-sm leading-snug">
          <b>We keep it simple.</b> Loadout saves your account and team info, and remembers your choices in this browser. Emails are only for verification and password recovery.{" "}
          <Link href="/privacy" className="font-bold text-pink underline decoration-2 underline-offset-2">
            Read our privacy policy
          </Link>
        </p>
      </div>
      <button
        onClick={accept}
        className="mt-3 w-full shrink-0 rounded-full bg-pink px-6 py-3 text-sm font-black text-white transition hover:scale-[1.03] sm:mt-0 sm:w-auto"
      >
        Accept
      </button>
    </div>
  );
}
