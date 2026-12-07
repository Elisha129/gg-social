import Link from "next/link";
import { getDropProgress, getScores, PROFILE_LITE } from "@/lib/data";
import { compact, num } from "@/lib/format";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfileLite } from "@/lib/types";
import { Avatar } from "./Avatar";
import { VerifiedBadge } from "./VerifiedBadge";

/** Desktop side rail on the feed: your score (the screen's one Pink number), drop progress, top players. */
export async function RightRail({ supabase, me }: { supabase: SupabaseClient; me: string }) {
  const [scores, drop, trending] = await Promise.all([
    getScores(supabase),
    getDropProgress(supabase, me),
    supabase.from("post_feed").select("game_id").not("game_id", "is", null).order("created_at", { ascending: false }).limit(200),
  ]);
  const mine = scores.get(me);
  const top = [...scores.entries()].sort((a, b) => b[1].score - a[1].score).slice(0, 5);
  const { data: people } = top.length
    ? await supabase.from("profiles").select(PROFILE_LITE).in("id", top.map(([id]) => id))
    : { data: [] };
  const pmap = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));

  const counts = new Map<number, number>();
  for (const r of trending.data ?? []) counts.set(r.game_id, (counts.get(r.game_id) ?? 0) + 1);
  const topGames = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const { data: gameRows } = topGames.length
    ? await supabase.from("games").select("id, name").in("id", topGames.map(([id]) => id))
    : { data: [] };
  const gmap = new Map((gameRows ?? []).map((g) => [g.id, g.name as string]));

  return (
    <aside className="sticky top-20 hidden space-y-6 self-start lg:block">
      <section className="card p-5">
        <p className="eyebrow">Your GG score</p>
        <div className="mt-2 flex items-end gap-3">
          {/* GG Pink: the one key number on this screen */}
          <span className="num text-6xl leading-none tracking-tight text-pink">{mine ? Math.round(mine.score) : "—"}</span>
          {mine?.percentile != null && (
            <span className="mb-1 font-mono text-xs font-bold tracking-wider text-cyan">TOP {num(100 - mine.percentile)}%</span>
          )}
        </div>
        {!mine && <p className="mt-2 text-sm text-muted">Link Steam to get ranked across every game you play.</p>}
        <div className="mt-5 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="eyebrow">Next drop</span>
            <span className="num text-xs text-frost">
              {drop.into}
              <span className="text-muted"> / {drop.per} gg</span>
            </span>
          </div>
          <div className="h-[3px] bg-line" aria-hidden>
            <div className="h-full bg-cyan" style={{ width: `${(drop.into / drop.per) * 100}%` }} />
          </div>
          <p className="text-xs text-muted">{drop.left} more gg to unlock a cosmetic.</p>
        </div>
      </section>

      {top.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between px-1 pb-2">
            <h2 className="type-title text-2xl">Top players</h2>
            <Link href="/search?tab=ranks" className="eyebrow hover:text-frost">
              All ranks
            </Link>
          </div>
          <ol className="border-t border-line">
            {top.map(([id, s], i) => {
              const p = pmap.get(id);
              if (!p) return null;
              return (
                <li key={id} className="hair">
                  <Link href={`/u/${p.username}`} className="flex items-center gap-3 px-1 py-2.5 hover:bg-surface/40">
                    <span className={`num w-5 text-right text-sm ${i === 0 ? "text-frost" : "text-muted"}`}>{i + 1}</span>
                    <Avatar profile={p} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold" dir="auto">{p.display_name}</span>
                        {p.is_verified && <VerifiedBadge />}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-muted">@{p.username}</span>
                    </span>
                    <span className="num text-sm text-cyan">{Math.round(s.score)}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {topGames.length > 0 && (
        <section>
          <h2 className="type-title px-1 pb-2 text-2xl">Hot right now</h2>
          <ul className="border-t border-line">
            {topGames.map(([id, n], i) => (
              <li key={id} className="hair">
                <Link href={`/search?game=${id}`} className="flex items-center gap-3 px-1 py-2.5 hover:bg-surface/40">
                  <span className="font-mono text-[11px] text-muted">0{i + 1}</span>
                  <span className="flex-1 truncate text-sm font-bold">{gmap.get(id)}</span>
                  <span className="num text-xs text-muted">{compact(n)} posts</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="px-1 font-mono text-[10px] tracking-wider text-muted/70 uppercase">Every game. One rank.</p>
    </aside>
  );
}
