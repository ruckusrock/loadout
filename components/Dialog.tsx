"use client";

import { HoldToConfirm } from "@/components/HoldToConfirm";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

type Ask = {
  title: string;
  body?: ReactNode;
  confirm: string;
  cancel?: string;
  danger?: boolean;
  /** Make the confirm button "press and hold" so a delete can't happen by accident. */
  hold?: boolean;
  /** When set, the dialog asks for a line of text. */
  input?: { label: string; placeholder?: string };
};

/** Keyboard support for any modal: Escape closes, Tab stays inside, focus starts on the first control. */
export function useModalKeys(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    const box = ref.current;
    box?.querySelector<HTMLElement>("input, textarea, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !box) return;
      const items = [...box.querySelectorAll<HTMLElement>("a, button, input, textarea, select, [tabindex]")].filter((el) => !el.hasAttribute("disabled"));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      back?.focus?.();
    };
  }, [open, onClose]);
  return ref;
}

// One dialog host for the whole app (mounted in app/layout.tsx), so any code can call ask().
type Pending = Ask & { resolve: (v: string | null) => void };
let show: ((p: Pending) => void) | null = null;

/**
 * In-app replacement for window.confirm / window.prompt, styled like the rest of Loadout.
 * Resolves to null when cancelled, "yes" when confirmed, or the typed text when `input` is set.
 */
export function ask(opts: Ask): Promise<string | null> {
  return new Promise((resolve) => {
    if (!show) return resolve(window.confirm(opts.title) ? "yes" : null);
    show({ ...opts, resolve });
  });
}

export function DialogHost() {
  const [state, setState] = useState<Pending | null>(null);
  const [text, setText] = useState("");
  useEffect(() => {
    show = (p) => {
      setText("");
      setState(p);
    };
    return () => {
      show = null;
    };
  }, []);
  const finish = useCallback(
    (v: string | null) => {
      state?.resolve(v);
      setState(null);
    },
    [state],
  );
  const cancel = useCallback(() => finish(null), [finish]);
  const ref = useModalKeys(Boolean(state), cancel);

  const needsText = Boolean(state?.input);
  const ok = () => {
    if (needsText && !text.trim()) return;
    finish(needsText ? text.trim() : "yes");
  };

  if (!state) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overscroll-contain bg-ink/50 p-4 backdrop-blur-sm" onClick={cancel}>
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        className="w-full max-w-md rounded-3xl bg-cream p-6 text-ink shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="dlg-title" className="display text-2xl [text-wrap:balance]">{state.title}</h2>
        {state.body && <div className="mt-2 text-sm text-ink/70">{state.body}</div>}
        {state.input && (
          <label className="mt-4 block">
            <span className="mb-1 ml-1 block text-[12px] font-bold text-ink/60">{state.input.label}</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), ok())}
              rows={3}
              placeholder={state.input.placeholder}
              className="w-full rounded-2xl border border-ink/10 bg-white p-3 text-sm"
            />
          </label>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button onClick={cancel} className="rounded-full px-4 py-2 text-sm font-bold text-ink/70 hover:bg-ink/5">
            {state.cancel ?? "Cancel"}
          </button>
          {state.hold ? (
            <HoldToConfirm onConfirm={ok} className="bg-pink-deep !border-pink-deep !text-cream">{`Hold to ${state.confirm.toLowerCase()}`}</HoldToConfirm>
          ) : (
          <button
            onClick={ok}
            disabled={needsText && !text.trim()}
            className={`rounded-full px-5 py-2 text-sm font-black text-cream transition disabled:opacity-40 ${state.danger ? "bg-pink-deep hover:bg-pink" : "bg-pink hover:bg-pink-deep"}`}
          >
            {state.confirm}
          </button>
          )}
        </div>
      </div>
    </div>
  );
}
