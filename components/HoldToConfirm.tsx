"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A danger button you press and hold to confirm. A fill sweeps across while you hold;
 * letting go early cancels. Works with mouse, touch and the keyboard (hold Space or Enter).
 */
export function HoldToConfirm({
  onConfirm,
  children,
  holdingLabel = "keep holding…",
  ms = 1200,
  disabled,
  className = "",
}: {
  onConfirm: () => void;
  children: ReactNode;
  holdingLabel?: string;
  ms?: number;
  disabled?: boolean;
  className?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  const start = () => {
    if (disabled || timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onConfirm();
    }, ms);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => (e.key === " " || e.key === "Enter") && stop()}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={typeof children === "string" ? `${children} (press and hold to confirm)` : undefined}
      className={`relative select-none touch-none overflow-hidden rounded-full border-2 border-pink px-5 py-2.5 text-sm font-black text-pink disabled:opacity-50 ${className}`}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 bg-pink/80"
        style={{ width: holding ? "100%" : "0%", transition: holding ? `width ${ms}ms linear` : "width 200ms ease-out" }}
      />
      <span className={`relative ${holding ? "text-white" : ""}`}>{holding ? holdingLabel : children}</span>
    </button>
  );
}
