"use client";

import { useEffect, useState, useTransition } from "react";
import { CosmeticSwatch, RarityTag } from "@/components/Cosmetics";
import { RARITY_COLOR, SLOTS, type Cosmetic } from "@/lib/cosmetics";
import { equipCosmetic, markDropsSeen } from "./actions";

/**
 * The drop reveal moment: a sealed bottle cap shakes, pops, and the item lands
 * with rays in its rarity colour. One drop at a time; closing marks all as seen.
 */
export function DropReveal({ drops }: { drops: Cosmetic[] }) {
  const [open, setOpen] = useState(drops.length > 0);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<"sealed" | "opening" | "open">("sealed");
  const [equipped, setEquipped] = useState<number[]>([]);
  const [pending, start] = useTransition();

  const item = drops[i];
  const last = i >= drops.length - 1;

  const finish = () => {
    setOpen(false);
    start(() => markDropsSeen());
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open || !item) return null;
  const color = item.rarity_id === "legendary" ? "#ffd1e6" : RARITY_COLOR[item.rarity_id];
  const slotLabel = SLOTS.find((s) => s.id === item.slot)?.label ?? item.slot;

  const crack = () => {
    setPhase("opening");
    window.setTimeout(() => setPhase("open"), 650);
  };

  return (
    <div data-fullscreen className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="New drop">
      <button type="button" aria-label="Close" onClick={finish} className="absolute inset-0 bg-void/85 backdrop-blur-md" />
      <div className="relative w-full max-w-sm text-center">
        <p className="eyebrow">
          New drop{drops.length > 1 ? ` · ${i + 1} of ${drops.length}` : ""}
        </p>

        <div className="relative mx-auto mt-6 grid size-64 place-items-center">
          {phase === "open" && <div aria-hidden className="gc-rays absolute inset-[-30%] opacity-40" style={{ ["--gc-c" as string]: color }} />}
          {phase !== "open" ? (
            <button
              type="button"
              onClick={crack}
              disabled={phase === "opening"}
              aria-label="Open your drop"
              className={`cap-patch cap-metal-pink relative grid size-44 place-items-center ${phase === "sealed" ? "gc-shake" : ""}`}
              style={{ filter: "drop-shadow(0 20px 30px rgb(255 46 136 / .45))" }}
            >
              <span className="grid size-32 place-items-center rounded-full bg-void" style={{ boxShadow: "inset 0 4px 12px rgb(0 0 0 / .8), 0 0 0 3px rgb(255 255 255 / .25)" }}>
                <span className="font-pixel text-4xl text-pink glow-pink">?</span>
              </span>
              {phase === "opening" && <span aria-hidden className="gc-burst absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, #fff, ${color} 40%, transparent 70%)` }} />}
            </button>
          ) : (
            <div className="gc-pop relative w-48" style={{ filter: `drop-shadow(0 0 30px ${color}88)` }}>
              <CosmeticSwatch item={item} className="ring-1 ring-frost/20" />
            </div>
          )}
        </div>

        <div className="mt-6 min-h-24" aria-live="polite">
          {phase === "open" ? (
            <div className="rise">
              <RarityTag rarity={item.rarity_id} />
              <p className="type-poster mt-2 text-5xl">{item.name}</p>
              <p className="mt-1 font-mono text-xs text-muted uppercase">{slotLabel}</p>
            </div>
          ) : (
            <p className="text-muted">{phase === "sealed" ? "Tap the cap to open it." : "Opening..."}</p>
          )}
        </div>

        {phase === "open" && (
          <div className="mt-4 flex gap-2 [&>*]:flex-1">
            <button
              type="button"
              disabled={pending || equipped.includes(item.id)}
              onClick={() =>
                start(async () => {
                  const res = await equipCosmetic(item.id);
                  if (!res?.error) setEquipped((e) => [...e, item.id]);
                })
              }
              className="btn-ghost"
            >
              {equipped.includes(item.id) ? "Equipped" : "Equip now"}
            </button>
            <button
              type="button"
              onClick={() => {
                if (last) finish();
                else {
                  setI(i + 1);
                  setPhase("sealed");
                }
              }}
              className="btn bg-frost text-void hover:bg-white"
            >
              {last ? "Done" : "Next drop"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
