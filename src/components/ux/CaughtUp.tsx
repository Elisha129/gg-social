"use client";

import { useSyncExternalStore } from "react";

/**
 * "You're caught up": the feed remembers when you last opened it. A line marks where the new
 * posts end, and a pill on top says how many are new, with a jump to the line.
 * The previous visit is pinned for the whole browser session, so refreshing doesn't move it.
 */
const SEEN = "gg:feedSeen";
const PREV = "gg:feedPrev";

function prevVisit(): number | null {
  try {
    const pinned = sessionStorage.getItem(PREV);
    if (pinned != null) return pinned === "" ? null : Number(pinned);
    const last = localStorage.getItem(SEEN);
    sessionStorage.setItem(PREV, last ?? "");
    localStorage.setItem(SEEN, String(Date.now()));
    return last ? Number(last) : null;
  } catch {
    return null;
  }
}

const noop = () => () => {};
function usePrev() {
  return useSyncExternalStore(noop, prevVisit, () => null);
}

/** Put between two cards; renders only at the boundary between new and seen posts. */
export function CaughtUpLine({ above, below }: { above: string; below: string }) {
  const prev = usePrev();
  if (prev == null) return null;
  if (!(new Date(above).getTime() > prev && new Date(below).getTime() <= prev)) return null;
  return (
    <div id="caught-up" role="separator" aria-label="You're caught up" className="flex scroll-mt-32 items-center gap-3 py-3">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-cyan/50" />
      <span className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.18em] text-cyan uppercase">
        <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
        </svg>
        You&apos;re caught up
      </span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-cyan/50" />
    </div>
  );
}

/** "8 new since your last visit · Jump to caught up" (only when there is a line to jump to). */
export function NewSincePill({ times }: { times: string[] }) {
  const prev = usePrev();
  if (prev == null) return null;
  const fresh = times.filter((t) => new Date(t).getTime() > prev).length;
  const hasLine = fresh > 0 && fresh < times.length;
  if (!fresh) return null;
  return (
    <div className="mb-3 flex items-center justify-between gap-3 rounded-full bg-cyan/10 py-1.5 pr-1.5 pl-4 ring-1 ring-cyan/30" role="status">
      <span className="text-sm text-frost">
        <span className="num text-cyan">{fresh}</span> new since your last visit
      </span>
      {hasLine && (
        <button
          type="button"
          onClick={() => document.getElementById("caught-up")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" })}
          className="press min-h-9 rounded-full px-4 font-display text-[11px] font-black tracking-[0.1em] text-cyan uppercase hover:bg-cyan/15"
        >
          Jump to seen ↓
        </button>
      )}
    </div>
  );
}
