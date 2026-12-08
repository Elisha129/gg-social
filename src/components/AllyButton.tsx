"use client";

import { useState, useTransition } from "react";
import { allyAction, type AllyState } from "@/app/actions";

const LABEL: Record<AllyState, string> = { none: "Ally", sent: "Requested", received: "Accept ally", allies: "Allies" };

/** ALLY: a two-way bond. Ask, the other player accepts. Pressing again cancels or ends it. */
export function AllyButton({ targetId, state }: { targetId: string; state: AllyState }) {
  const [s, setS] = useState(state);
  const [pending, start] = useTransition();
  const tone =
    s === "none" || s === "received"
      ? "bg-cyan/15 text-cyan ring-1 ring-inset ring-cyan/50 shadow-[0_0_24px_rgb(25_230_255/.25)] hover:bg-cyan/25"
      : "bg-frost/10 text-frost ring-1 ring-inset ring-frost/20 hover:bg-frost/15";
  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={s === "allies"}
      title={s === "sent" ? "Cancel request" : s === "allies" ? "End alliance" : undefined}
      onClick={() => start(async () => setS(await allyAction(targetId, s)))}
      className={`press group inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 font-display text-sm font-black tracking-[0.1em] uppercase ${tone}`}
    >
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
        {s === "allies" ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        )}
      </svg>
      {LABEL[s]}
    </button>
  );
}
