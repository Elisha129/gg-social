"use client";

import { createContext, useContext, useState } from "react";
import { PlayerCard } from "@/components/PlayerCard";
import type { Cosmetic, Loadout } from "@/lib/cosmetics";

/**
 * Try on: preview any cosmetic on your own card before equipping it, even locked ones
 * (see what you're playing for). Desktop: the loadout card updates in place. Phone: a sheet.
 */
const Ctx = createContext<{ trying: Cosmetic | null; setTrying: (c: Cosmetic | null) => void }>({ trying: null, setTrying: () => {} });

export function TryOnProvider({ children }: { children: React.ReactNode }) {
  const [trying, setTrying] = useState<Cosmetic | null>(null);
  return <Ctx.Provider value={{ trying, setTrying }}>{children}</Ctx.Provider>;
}

export function TryOnButton({ item, locked }: { item: Cosmetic; locked: boolean }) {
  const { trying, setTrying } = useContext(Ctx);
  const on = trying?.id === item.id;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setTrying(on ? null : item)}
      className={`press inline-flex h-8 w-full items-center justify-center rounded-full font-mono text-[10px] font-bold tracking-[0.14em] uppercase ring-1 transition-colors ${
        on ? "bg-cyan/15 text-cyan ring-cyan/50" : "text-muted ring-frost/12 hover:text-frost"
      }`}
    >
      {on ? "Trying on" : locked ? "Preview" : "Try on"}
    </button>
  );
}

type CardProps = Omit<React.ComponentProps<typeof PlayerCard>, "loadout"> & { loadout: Loadout };

export function TryOnCard(props: CardProps) {
  const { trying, setTrying } = useContext(Ctx);
  const loadout = trying ? { ...props.loadout, [trying.slot]: trying } : props.loadout;
  return (
    <>
      <div className="relative">
        <PlayerCard {...props} loadout={loadout} />
        {trying && (
          <p className="mt-3 flex items-center justify-between gap-3 rounded-full bg-cyan/10 py-1.5 pr-1.5 pl-4 text-sm ring-1 ring-cyan/30" role="status">
            <span className="truncate">
              Trying on <b>{trying.name}</b>
            </span>
            <button type="button" onClick={() => setTrying(null)} className="press min-h-8 rounded-full px-3 font-display text-[11px] font-black tracking-[0.1em] text-cyan uppercase hover:bg-cyan/15">
              Reset
            </button>
          </p>
        )}
      </div>
      {/* Phone: the card is far below the grid, so the preview comes up as a sheet. */}
      {trying && (
        <div className="fixed inset-x-0 z-40 px-3 lg:hidden" style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)" }}>
          <div className="glass mx-auto flex max-w-[440px] items-center gap-3 rounded-[24px] bg-[#120f22]/95 p-3 shadow-[0_20px_50px_-12px_rgb(8_7_15/.9)]">
            <div className="w-28 shrink-0 [&>*]:!w-full">
              <PlayerCard {...props} loadout={loadout} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">Trying on</p>
              <p className="truncate font-bold">{trying.name}</p>
              <button type="button" onClick={() => setTrying(null)} className="btn-ghost mt-2 min-h-9 px-4 text-xs">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
