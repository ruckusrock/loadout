import Link from "next/link";
import { DriftBackdrop } from "@/components/DriftBackdrop";

export const metadata = { title: "Privacy policy · Loadout" };

const h2 = "display-soft mt-10 text-2xl sm:text-3xl";

export default function Privacy() {
  return (
    <main className="relative min-h-screen text-ink">
      <DriftBackdrop />
      <div className="relative mx-auto max-w-2xl px-5 py-10 sm:py-16">
        <Link href="/" className="text-sm font-bold text-pink underline decoration-2 underline-offset-4">
          ← back to Loadout
        </Link>
        <h1 className="display mt-6 text-[clamp(40px,8vw,72px)]">
          privacy, <span className="text-pink">plainly.</span>
        </h1>
        <p className="mt-4 text-lg text-ink/75">
          No legal fog. Here is what Loadout stores, why, and what we do not do.
        </p>

        <h2 className={h2}>What we store</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-ink/85">
          <li><b>Your account:</b> username, a password (stored scrambled, never readable) and your email.</li>
          <li><b>Your profile and team data:</b> display name, emoji, role, skills, free hours, and the teams, tasks and progress you create or join. Your profile (but not your email) is visible in the people directory so teams can find and invite you.</li>
          <li><b>In your browser (local storage):</b> your login session, your light or dark mode choice, sound settings and your answer to the privacy notice at the bottom of the page. Loadout does not use cookies, and there is no advertising or tracking.</li>
        </ul>

        <h2 className={h2}>Why we store it</h2>
        <p className="mt-3 text-ink/85">
          Only to make Loadout work: to log you in, split work fairly across your team, and let teammates find each other.
        </p>

        <h2 className={h2}>What we use your email for</h2>
        <p className="mt-3 text-ink/85">
          Your email is used <b>only</b> for account verification and password recovery. We do not send marketing, and we do not sell or share it. It is never shown to other people.
        </p>

        <h2 className={h2}>Your choices</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-ink/85">
          <li>Use a nickname and avoid sharing sensitive personal details in tasks or profiles.</li>
          <li>Clear your browser&apos;s site data any time to remove what Loadout saved on your device.</li>
          <li>Want your account and data deleted, or a copy of it? Contact the Loadout team and we will do it.</li>
        </ul>

        <p className="mt-10 text-sm text-ink/60">Loadout is a hackathon project. This page is a plain-language summary of how it handles data.</p>
      </div>
    </main>
  );
}
