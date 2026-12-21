"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Trash2, X } from "lucide-react";
import { HoldToConfirm } from "@/components/HoldToConfirm";

/**
 * Two-step delete. Step 1 is a plain, quiet delete button. Tapping it morphs into a
 * "hold to delete" button (with a cancel and a line saying what will go). Holding finishes it.
 * It falls back to the plain button on its own if nobody follows through.
 */
export default function ConfirmDelete({
  label,
  holdLabel,
  warning,
  onConfirm,
  className = "",
}: {
  label: string;
  holdLabel: string;
  warning?: ReactNode;
  onConfirm: () => void;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 8000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <div className={className}>
      <AnimatePresence mode="popLayout" initial={false}>
        {armed ? (
          <motion.div key="hold" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ type: "spring", stiffness: 420, damping: 26 }}>
            <div className="flex flex-wrap items-center gap-2">
              <HoldToConfirm onConfirm={onConfirm} className="!py-2">
                {holdLabel}
              </HoldToConfirm>
              <button type="button" onClick={() => setArmed(false)} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-bold text-ink/60 hover:bg-ink/5">
                <X size={14} /> cancel
              </button>
            </div>
            {warning && <p className="mt-2 text-xs text-ink/60">{warning}</p>}
          </motion.div>
        ) : (
          <motion.button
            key="plain"
            type="button"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            onClick={() => setArmed(true)}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold text-ink/50 transition hover:bg-pink/10 hover:text-pink"
          >
            <Trash2 size={14} /> {label}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
