"use client";

import { useState, useTransition } from "react";
import { setReady } from "@/app/ux/actions";
import { toast } from "@/lib/toast";

/**
 * "Ready now": tell matches you're up for a game right now. Ends by itself, so nobody is left
 * showing "ready" overnight.
 */
export function ReadyToggle({ until }: { until: string | null }) {
  const [now] = useState(() => Date.now());
  const [end, setEnd] = useState<string | null>(until && new Date(until).getTime() > now ? until : null);
  const [pending, start] = useTransition();
  const set = (m: number) =>
    start(async () => {
      const r = await setReady(m);
      if (r.error) return toast({ text: r.error, tone: "error" });
      setEnd(r.until ?? null);
      toast({ text: m ? `You're ready for ${m >= 60 ? `${m / 60} h` : `${m} min`}. Matches see you first.` : "Not ready anymore." });
    });
  const left = end ? Math.max(1, Math.round((new Date(end).getTime() - now) / 60_000)) : 0;
  return (
    <div className="glass mt-5 flex flex-wrap items-center gap-3 rounded-[22px] px-5 py-4">
      <span className="flex items-center gap-2">
        <span className={`size-2 rounded-full ${end ? "live-dot bg-cyan shadow-[0_0_10px_rgb(25_230_255/.9)]" : "bg-muted/50"}`} />
        <span className="font-display text-sm font-black tracking-[0.1em] uppercase">{end ? "Ready now" : "Up for a game?"}</span>
      </span>
      {end ? (
        <>
          <span suppressHydrationWarning className="font-mono text-xs text-muted">about {left >= 60 ? `${Math.round(left / 60)} h` : `${left} min`} left</span>
          <button type="button" disabled={pending} onClick={() => set(0)} className="ms-auto font-mono text-xs text-muted uppercase hover:text-frost">
            Stop
          </button>
        </>
      ) : (
        <span className="ms-auto flex gap-2">
          {[30, 60, 120].map((m) => (
            <button key={m} type="button" disabled={pending} onClick={() => set(m)} className="press rounded-full px-3 py-1.5 font-mono text-xs text-frost ring-1 ring-frost/15 hover:bg-raised disabled:opacity-50">
              {m >= 60 ? `${m / 60} h` : `${m} min`}
            </button>
          ))}
        </span>
      )}
    </div>
  );
}
