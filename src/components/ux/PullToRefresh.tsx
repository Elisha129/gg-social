"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const PULL = 72;
/** Pages with their own full-screen scroller or a form in progress: no pull. */
const SKIP = /^\/(gps|stories|create|setup|onboarding|control|signup|login|$)/;

/**
 * Pull down at the very top of the page to refresh (touch screens only). The list stays where it
 * is while new content streams in, no jump. Desktop and mouse users get nothing extra.
 */
export function PullToRefresh() {
  const path = usePathname();
  return SKIP.test(path) || path === "/" ? null : <Pull />;
}

function Pull() {
  const router = useRouter();
  const [dy, setDy] = useState(0);
  const [pending, start] = useTransition();
  const startY = useRef<number | null>(null);
  const cur = useRef(0);

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      const t = e.target as Element;
      // Not inside a sideways scroller, a dialog or a text field.
      if (window.scrollY > 0 || t.closest("input, textarea, dialog, [role=dialog], .overflow-x-auto")) return;
      startY.current = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (startY.current == null) return;
      const d = e.touches[0].clientY - startY.current;
      if (d <= 0 || window.scrollY > 0) {
        cur.current = 0;
        setDy(0);
        return;
      }
      // Rubber band: harder to pull the further you go.
      cur.current = Math.min(120, d * 0.5);
      setDy(cur.current);
    };
    const onEnd = () => {
      if (startY.current == null) return;
      startY.current = null;
      if (cur.current >= PULL * 0.5 + 10) {
        navigator.vibrate?.(8);
        start(() => router.refresh());
      }
      cur.current = 0;
      setDy(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [router]);

  const ready = dy >= PULL * 0.5 + 10;
  const show = dy > 4 || pending;
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center">
      {show && (
        <span
          className="flex items-center gap-2 rounded-full bg-[#120f22]/95 px-4 py-2 font-mono text-[11px] font-bold tracking-[0.15em] text-frost uppercase ring-1 ring-frost/15 backdrop-blur-xl"
          style={{ transform: `translateY(${pending ? 8 : dy * 0.4}px)`, opacity: pending ? 1 : Math.min(1, dy / 40) }}
        >
          <svg viewBox="0 0 24 24" className={`size-3.5 text-cyan ${pending ? "animate-spin" : ""}`} style={pending ? undefined : { transform: `rotate(${dy * 3}deg)` }} aria-hidden>
            <path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4h-4" fill="none" stroke="currentColor" strokeWidth="2.4" />
          </svg>
          {pending ? "Refreshing" : ready ? "Release to refresh" : "Pull to refresh"}
        </span>
      )}
    </div>
  );
}
