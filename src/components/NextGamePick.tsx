import Link from "next/link";
import type { Pick } from "@/lib/skill";
import { GameArt } from "./GameArt";

/** "Next game pick": games that players with a similar achievement pattern do well in. */
export function NextGamePick({ picks, compact = false }: { picks: Pick[]; compact?: boolean }) {
  if (!picks.length) return null;
  return (
    <section data-spot className={`glass rounded-[22px] ${compact ? "p-2" : "mt-3 rounded-[28px] p-3"}`} aria-labelledby="next-pick-h">
      <div className="flex items-baseline justify-between px-3 pt-3 pb-2">
        <h2 id="next-pick-h" className="type-title text-2xl">
          Next game pick
        </h2>
        <span className="eyebrow">For you</span>
      </div>
      <ul className={compact ? "" : "grid gap-2 sm:grid-cols-2"}>
        {picks.map((p, i) => (
          <li key={p.game_id}>
            <Link href={`/search?game=${p.game_id}`} className="flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-frost/5">
              <span className="relative size-11 shrink-0 overflow-hidden rounded-xl">
                <GameArt name={p.name} label={false} className="absolute inset-0 size-full" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{p.name}</span>
                <span className="block truncate font-mono text-[11px] text-muted">
                  {p.players} player{p.players === 1 ? "" : "s"} like you play it
                </span>
              </span>
              {i === 0 && <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-cyan uppercase">Top pick</span>}
            </Link>
          </li>
        ))}
      </ul>
      <p className="px-3 pt-1 pb-2 text-[11px] text-muted">Based on players whose achievements look like yours.</p>
    </section>
  );
}
