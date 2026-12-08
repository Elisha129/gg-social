"use client";

import { useOptimistic, useState, useTransition } from "react";
import { allyAction, type AllyState } from "@/app/actions";
import { popClass, tap } from "@/lib/haptics";

const LABEL: Record<AllyState, string> = { none: "Ally", sent: "Requested", received: "Accept ally", allies: "Allies" };

/** What a press is expected to lead to; the server answer replaces it. */
const NEXT: Record<AllyState, AllyState> = { none: "sent", sent: "none", received: "allies", allies: "none" };

/**
 * ALLY: a two-way bond. Ask, the other player accepts. Pressing again cancels or ends it.
 * Optimistic: the new state shows on tap; if the server disagrees it snaps back.
 */
export function AllyButton({ targetId, state }: { targetId: string; state: AllyState }) {
  const [s, setS] = useState(state);
  const [shown, setShown] = useOptimistic(s);
  const [pops, setPops] = useState(0);
  const [pending, start] = useTransition();
  const tone =
    shown === "none" || shown === "received"
      ? "bg-cyan/15 text-cyan ring-1 ring-inset ring-cyan/50 shadow-[0_0_24px_rgb(25_230_255/.25)] hover:bg-cyan/25"
      : "bg-frost/10 text-frost ring-1 ring-inset ring-frost/20 hover:bg-frost/15";
  const press = () => {
    const next = NEXT[shown];
    if (next === "sent" || next === "allies") {
      setPops((n) => n + 1);
      tap();
    }
    start(async () => {
      setShown(next);
      setS(await allyAction(targetId, shown));
    });
  };
  return (
    <button
      type="button"
      aria-pressed={shown === "allies"}
      aria-busy={pending}
      title={shown === "sent" ? "Cancel request" : shown === "allies" ? "End alliance" : undefined}
      onClick={() => !pending && press()}
      className={`press group inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 font-display text-sm font-black tracking-[0.1em] uppercase transition-colors ${tone} ${popClass(pops)}`}
    >
      <svg viewBox="0 0 24 24" className={`size-4 ${pops && shown !== "none" ? "check-draw" : ""}`} aria-hidden>
        {shown === "allies" || shown === "sent" ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        )}
      </svg>
      {LABEL[shown]}
    </button>
  );
}
