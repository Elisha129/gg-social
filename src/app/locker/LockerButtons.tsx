"use client";

import { useOptimistic, useState, useTransition } from "react";
import type { Slot } from "@/lib/cosmetics";
import { popClass, tap } from "@/lib/haptics";
import { equipCosmetic, unequipSlot } from "./actions";

/** Equip / unequip one item. Optimistic: flips on tap, snaps back with a message on error. */
export function EquipButton({ id, slot, equipped, name }: { id: number; slot: Slot; equipped: boolean; name: string }) {
  const [on, setOn] = useOptimistic(equipped);
  const [pops, setPops] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-stretch gap-1">
      <button
        type="button"
        aria-busy={pending}
        aria-label={on ? `Unequip ${name}` : `Equip ${name}`}
        onClick={() => {
          if (pending) return;
          if (!on) {
            setPops((n) => n + 1);
            tap();
          }
          start(async () => {
            setOn(!on);
            const res = on ? await unequipSlot(slot) : await equipCosmetic(id);
            setError(res?.error ?? null);
          });
        }}
        className={`press inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full font-display text-xs font-black tracking-[0.12em] uppercase transition-colors ${
          on ? "bg-frost/10 text-frost ring-1 ring-frost/25 hover:bg-frost/15" : "bg-frost text-void hover:bg-white"
        } ${popClass(pops)}`}
      >
        {on && pops > 0 && (
          <svg viewBox="0 0 24 24" className="check-draw size-3.5" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {on ? (pops > 0 && pending ? "Equipped" : "Unequip") : "Equip"}
      </button>
      {error && (
        <p role="alert" className="text-center text-[11px] text-pink">
          {error}
        </p>
      )}
    </div>
  );
}
