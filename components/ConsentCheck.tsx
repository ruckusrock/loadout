"use client";

import Link from "next/link";

/* Required, unticked-by-default consent box shown on team creation and member sign-up. */
export function ConsentCheck({
  checked,
  onChange,
  invalid = false,
  onDark = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  invalid?: boolean;
  onDark?: boolean;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-3 text-sm leading-snug ${
        invalid ? "border-pink" : onDark ? "border-cream/30" : "border-ink/10"
      } ${onDark ? "bg-cream/10 text-cream" : "bg-white text-ink"}`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        required
        aria-required="true"
        name="privacy-consent"
        className="mt-0.5 h-5 w-5 shrink-0 accent-pink"
      />
      <span>
        I agree that Loadout can email me to verify my account and store my data as described in the{" "}
        <Link href="/privacy" target="_blank" className="font-bold underline decoration-2 underline-offset-2">
          privacy policy
        </Link>
        . <span className={onDark ? "text-mint" : "text-pink"}>(required)</span>
      </span>
    </label>
  );
}

export const CONSENT_MSG = "please tick the box to agree to the privacy policy (we need it to send your verification email and save your data)";
