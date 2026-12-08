"use client";

import { useSyncExternalStore } from "react";

const KEY = (id: string) => `gg:tip:${id}`;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
function seen(id: string) {
  try {
    return localStorage.getItem(KEY(id)) === "1";
  } catch {
    return true; // storage blocked: never nag
  }
}

/** All tip ids in one place, so the copy can be reviewed together (ux-writer). */
export type TipId = "gg-follow-ally" | "drop-progress" | "skilled-persistent" | "pro-tag";

/**
 * One-time help tip: a small glass bubble with a 45° tail, shown until "Got it".
 * Remembered per browser in localStorage (gg:tip:<id>). Renders nothing on the server,
 * so there is no hydration mismatch; it appears right after hydration.
 */
export function HelpTip({ id, title, children, className = "" }: { id: TipId; title: string; children: React.ReactNode; className?: string }) {
  const hidden = useSyncExternalStore(
    subscribe,
    () => seen(id),
    () => true,
  );
  if (hidden) return null;
  const dismiss = () => {
    try {
      localStorage.setItem(KEY(id), "1");
    } catch {}
    listeners.forEach((fn) => fn());
  };
  return (
    <aside
      role="note"
      aria-label={title}
      className={`relative mt-3 max-w-sm ${className}`}
      style={{ animation: "tip-in 260ms var(--ease-out) both" }}
    >
      {/* 45° tail */}
      <span aria-hidden className="absolute -top-[7px] left-6 size-3.5 rotate-45 border-t border-l border-cyan/40 bg-[#1b1636]" />
      <div className="relative rounded-[18px] bg-[#1b1636]/95 p-3.5 pr-3 shadow-[0_18px_40px_-14px_rgb(8_7_15/.9),0_0_30px_-12px_rgb(25_230_255/.45)] ring-1 ring-cyan/40 backdrop-blur-xl">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-full bg-cyan/15 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.2em] text-cyan ring-1 ring-cyan/40">TIP</span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-black tracking-[0.06em] text-frost uppercase">{title}</p>
            <div className="mt-1 text-[13px] leading-snug text-frost/75">{children}</div>
          </div>
        </div>
        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={dismiss}
            className="press h-8 rounded-full bg-frost px-3.5 font-display text-[11px] font-black tracking-[0.1em] text-void uppercase hover:bg-white"
          >
            Got it
          </button>
        </div>
      </div>
    </aside>
  );
}
