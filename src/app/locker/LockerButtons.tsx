"use client";

import { useState, useTransition } from "react";
import type { Slot } from "@/lib/cosmetics";
import { equipCosmetic, unequipSlot } from "./actions";

/** Equip / unequip one item. */
export function EquipButton({ id, slot, equipped, name }: { id: number; slot: Slot; equipped: boolean; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-stretch gap-1">
      <button
        type="button"
        disabled={pending}
        aria-label={equipped ? `Unequip ${name}` : `Equip ${name}`}
        onClick={() =>
          start(async () => {
            const res = equipped ? await unequipSlot(slot) : await equipCosmetic(id);
            setError(res?.error ?? null);
          })
        }
        className={`press h-9 w-full rounded-full font-display text-xs font-black tracking-[0.12em] uppercase disabled:opacity-50 ${
          equipped ? "bg-frost/10 text-frost ring-1 ring-frost/25 hover:bg-frost/15" : "bg-frost text-void hover:bg-white"
        }`}
      >
        {pending ? "..." : equipped ? "Unequip" : "Equip"}
      </button>
      {error && (
        <p role="alert" className="text-center text-[11px] text-pink">
          {error}
        </p>
      )}
    </div>
  );
}
