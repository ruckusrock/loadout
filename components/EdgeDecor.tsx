"use client";

// Soft floating shapes down the left and right edges of the homepage, so wide screens don't feel empty.
// Only shown on large screens (there is no spare edge room on phones). They sit behind the content,
// can't be clicked, and only animate `transform` so they stay cheap. Reduced motion freezes them (see globals.css).
type Shape = { side: "l" | "r"; top: string; edge: string; size: number; kind: "ring" | "dot" | "plus" | "spark"; tone: "pink" | "mint" | "cream"; dur: number; delay: number };

const SHAPES: Shape[] = [
  { side: "l", top: "8%", edge: "2%", size: 54, kind: "ring", tone: "cream", dur: 9, delay: 0 },
  { side: "l", top: "30%", edge: "5%", size: 26, kind: "spark", tone: "mint", dur: 7, delay: 1.2 },
  { side: "l", top: "52%", edge: "1.5%", size: 70, kind: "dot", tone: "pink", dur: 11, delay: 0.6 },
  { side: "l", top: "74%", edge: "4%", size: 34, kind: "plus", tone: "cream", dur: 8, delay: 2 },
  { side: "l", top: "90%", edge: "2%", size: 46, kind: "ring", tone: "mint", dur: 10, delay: 1 },
  { side: "r", top: "6%", edge: "3%", size: 30, kind: "plus", tone: "mint", dur: 8, delay: 0.4 },
  { side: "r", top: "24%", edge: "1.5%", size: 64, kind: "dot", tone: "pink", dur: 12, delay: 1.5 },
  { side: "r", top: "46%", edge: "4.5%", size: 30, kind: "spark", tone: "cream", dur: 7, delay: 0.2 },
  { side: "r", top: "68%", edge: "2%", size: 58, kind: "ring", tone: "pink", dur: 10, delay: 2.2 },
  { side: "r", top: "88%", edge: "5%", size: 28, kind: "spark", tone: "mint", dur: 9, delay: 0.8 },
];

const TONE = { pink: "#ff6fb1", mint: "#7ff5cf", cream: "#ffffff" } as const;

function Glyph({ s, dark }: { s: Shape; dark: boolean }) {
  const c = TONE[s.tone];
  // white shapes would vanish on the light grid, so they turn pink there
  const col = s.tone === "cream" && !dark ? "#e4137b" : c;
  const common = { width: s.size, height: s.size };
  if (s.kind === "ring") return <div style={{ ...common, border: `4px solid ${col}`, borderRadius: 9999 }} />;
  if (s.kind === "dot") return <div style={{ ...common, background: `radial-gradient(circle at 35% 30%, #fff8 0%, ${col} 45%, ${col}aa 100%)`, borderRadius: 9999 }} />;
  if (s.kind === "plus")
    return (
      <svg {...common} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="4" strokeLinecap="round">
        <path d="M12 3v18M3 12h18" />
      </svg>
    );
  return (
    <svg {...common} viewBox="0 0 24 24" fill={col}>
      <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" />
    </svg>
  );
}

export function EdgeDecor({ dark }: { dark: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block">
      {SHAPES.map((s, i) => (
        <div
          key={i}
          className="edge-float absolute opacity-70"
          style={{
            top: s.top,
            [s.side === "l" ? "left" : "right"]: s.edge,
            animationDuration: `${s.dur}s`,
            animationDelay: `-${s.delay * 3}s`,
          }}
        >
          <Glyph s={s} dark={dark} />
        </div>
      ))}
    </div>
  );
}
