import Link from "next/link";
import { compact } from "@/lib/format";
import type { ProfileLite } from "@/lib/types";
import { Avatar } from "./Avatar";
import { GameArt } from "./GameArt";
import { DropTip } from "./Tips";
import { NextGamePick } from "./NextGamePick";
import type { Pick } from "@/lib/skill";
import type { Loadout } from "@/lib/cosmetics";
import { VerifiedBadge } from "./VerifiedBadge";

type Score = { score: number; percentile: number | null; player_type: "skilled" | "persistent" | null; provisional?: boolean };

/** Desktop rail: your holo player card, drop progress, top players, hot games. */
export function RightRail({
  me,
  mine,
  rank,
  steamLinked,
  drop,
  top,
  games,
  picks = [],
}: {
  me: ProfileLite;
  mine: Score | undefined;
  /** Kept for callers; the rail no longer draws the holo card. */
  loadout?: Loadout;
  rank: number | null;
  steamLinked?: boolean;
  drop: { total: number; per: number; into: number; left: number };
  top: { p: ProfileLite; s: Score }[];
  games: { id: number; name: string; n: number }[];
  picks?: Pick[];
}) {
  return (
    <aside className="sticky top-20 hidden space-y-6 self-start lg:block">
      {/* The holo card lives on the profile only (founder meeting 08/12): here, a compact link to it. */}
      <Link href={`/u/${me.username}`} data-spot className="glass press flex items-center gap-3 rounded-[22px] p-4 hover:bg-frost/5">
        <Avatar profile={me} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{me.display_name}</span>
          <span className="block truncate font-mono text-xs text-muted">
            {mine ? (
              <>
                <span className="text-cyan">{Math.round(mine.score)}</span> GG score{rank ? ` · #${rank}` : ""}
                {mine.provisional ? " · provisional" : ""}
              </>
            ) : steamLinked ? (
              "Score lands after your first sync"
            ) : (
              "Unranked · tap to see your card"
            )}
          </span>
        </span>
        <span className="eyebrow shrink-0">Card →</span>
      </Link>

      <NextGamePick picks={picks} compact />

      <nav aria-label="Play together" className="grid grid-cols-3 gap-2">
        {[
          { href: "/match", t: "Match", d: "Rivals and teammates" },
          { href: "/ask", t: "Ask", d: "Experts answer" },
          { href: "/onair", t: "On air", d: "Stream live" },
        ].map((l) => (
          <Link key={l.href} href={l.href} data-spot className="glass press rounded-[22px] p-4 hover:bg-frost/5">
            <span className="type-title block text-2xl">{l.t}</span>
            <span className="block text-xs text-muted">{l.d}</span>
          </Link>
        ))}
      </nav>

      <section data-spot className="glass rounded-[22px] p-5">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow">Next drop</span>
          <span className="num text-sm">
            {drop.into}
            <span className="text-muted">/{drop.per}</span>
          </span>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden>
          {Array.from({ length: drop.per }, (_, i) => (
            <span
              key={i}
              className="h-2 flex-1 rounded-full"
              style={i < drop.into ? { background: `hsl(${330 - (i / drop.per) * 140} 95% 62%)`, boxShadow: i === drop.into - 1 ? "0 0 10px rgb(25 230 255 / .8)" : undefined } : { background: "rgb(44 37 80 / .8)" }}
            />
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          <span className="text-frost">{drop.left} gg</span> to a random cosmetic. 1% are Legendary.
        </p>
        <DropTip into={drop.into} per={drop.per} />
      </section>

      {top.length > 0 && (
        <section data-spot className="glass rounded-[22px] p-2">
          <div className="flex items-baseline justify-between px-3 pt-3 pb-2">
            <h2 className="type-title text-2xl">Top players</h2>
            <Link href="/search?tab=ranks" className="eyebrow hover:text-frost">
              All →
            </Link>
          </div>
          <ol>
            {top.map(({ p, s }, i) => (
              <li key={p.id}>
                <Link href={`/u/${p.username}`} className="flex items-center gap-3 rounded-2xl px-3 py-2 hover:bg-frost/5">
                  <span className={`num w-4 text-right text-sm ${i === 0 ? "text-holo" : "text-muted"}`}>{i + 1}</span>
                  <Avatar profile={p} size="sm" ring={i === 0 ? "story" : undefined} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold" dir="auto">{p.display_name}</span>
                      {p.is_verified && <VerifiedBadge />}
                    </span>
                    <span className="block truncate font-mono text-[11px] text-muted">{s.player_type === "skilled" ? "Skilled" : "Persistent"}</span>
                  </span>
                  <span className="num text-sm text-cyan">{Math.round(s.score)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {games.length > 0 && (
        <section>
          <h2 className="type-title px-1 pb-3 text-2xl">Hot right now</h2>
          <div className="grid grid-cols-2 gap-2">
            {games.map((g) => (
              <Link key={g.id} href={`/search?game=${g.id}`} className="group relative aspect-[4/3] overflow-hidden rounded-2xl">
                <GameArt name={g.name} label={false} className="absolute inset-0 size-full transition-transform duration-500 group-hover:scale-110" />
                <span className="absolute inset-0 bg-gradient-to-t from-void/90 via-void/20 to-transparent" />
                <span className="absolute inset-x-2.5 bottom-2">
                  <span className="block truncate font-display text-[13px] font-black uppercase">{g.name}</span>
                  <span className="num text-[10px] text-frost/70">{compact(g.n)} posts</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}
