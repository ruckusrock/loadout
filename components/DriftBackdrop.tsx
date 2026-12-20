/**
 * Gently moving background for pages that are not work pages (sign-in, evidence, empty states).
 * Soft pink, mint and cream blobs drift slowly over the cream poster grid. Pure CSS, so it is
 * light on phones, and it holds still for people who turned off motion in their system settings.
 * Work pages (lead and member dashboards) deliberately do not use it.
 */
export function DriftBackdrop({ vivid = false }: { vivid?: boolean }) {
  // `vivid` is for short, airy screens (sign-in); the default is quieter so long text stays easy to read.
  const o = vivid ? 0.55 : 0.28;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-cream">
      <div
        className="drift drift-a -top-[20%] -left-[15%] h-[65vmax] w-[65vmax]"
        style={{ opacity: o, background: "radial-gradient(closest-side, #ff6fb1 0%, transparent 100%)" }}
      />
      <div
        className="drift drift-b -right-[20%] top-[10%] h-[60vmax] w-[60vmax]"
        style={{ opacity: o, background: "radial-gradient(closest-side, #7ff5cf 0%, transparent 100%)" }}
      />
      <div
        className="drift drift-c -bottom-[25%] left-[15%] h-[55vmax] w-[55vmax]"
        style={{ opacity: o * 0.8, background: "radial-gradient(closest-side, #e4137b 0%, transparent 100%)" }}
      />
      <div className="grid-bg-ink absolute inset-0" />
    </div>
  );
}
