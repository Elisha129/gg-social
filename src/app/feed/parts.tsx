import "server-only";
import { cache } from "react";
import { RightRail } from "@/components/RightRail";
import { StoriesRow } from "@/components/StoriesRow";
import { Ticker } from "@/components/Ticker";
import { Unranked } from "@/components/Unranked";
import { COUNTER_FLOOR, getDropProgress, getScores, PROFILE_LITE, scoreOrProvisional } from "@/lib/data";
import { getLoadout } from "@/lib/loadout";
import { getNextPicks } from "@/lib/skill";
import { getStoryTray } from "@/lib/stories";
import { createClient } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";

/**
 * Feed side parts. Each one is its own async server component behind a Suspense
 * boundary in page.tsx, so the post list paints first and these stream in after.
 */

/** Scores, drop progress, top 5 and hot games. Cached per request: ticker and rail share one fetch. */
const getFeedStats = cache(async (me: string | null) => {
  const supabase = await createClient();
  const [scores, drop, { data: tagged }, { data: games }] = await Promise.all([
    getScores(supabase),
    me ? getDropProgress(supabase, me) : Promise.resolve({ total: 0, per: 25, into: 0, left: 25 }),
    supabase.from("post_feed").select("game_id").not("game_id", "is", null).order("created_at", { ascending: false }).limit(200),
    supabase.from("games").select("id, name"),
  ]);
  const ranked = [...scores.entries()].sort((a, b) => b[1].score - a[1].score);
  const topIds = ranked.slice(0, 5).map(([id]) => id);
  const { data: people } = topIds.length ? await supabase.from("profiles").select(PROFILE_LITE).in("id", topIds) : { data: [] };
  const pmap = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));

  const counts = new Map<number, number>();
  for (const r of tagged ?? []) counts.set(r.game_id, (counts.get(r.game_id) ?? 0) + 1);
  const gname = new Map((games ?? []).map((g) => [g.id, g.name as string]));
  const hot = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => ({ id, n, name: gname.get(id) ?? "" }));

  // Measured score first, else the Provisional one from setup (never counted in rank or "Ranked players").
  const myScore = me ? await scoreOrProvisional(supabase, scores, me) : undefined;
  const myRank = me ? ranked.findIndex(([id]) => id === me) + 1 || null : null;
  const top = topIds.map((id) => ({ p: pmap.get(id)!, s: scores.get(id)! })).filter((x) => x.p);
  // A true number only: players with a GG score (there is no presence data, so no "online" count).
  return { drop, hot, myScore, myRank, top, ranked: scores.size };
});

/** Stat ticker plus, for a signed-in player without a score, the sealed Unranked strip (never a dash). */
export async function FeedTicker({ me, steamLinked }: { me: string | null; steamLinked?: boolean }) {
  const { drop, hot, myScore, myRank, ranked } = await getFeedStats(me);
  return (
    <>
      <div className="-mx-4 mb-6 sm:mx-0">
        <Ticker
          items={[
            { k: myScore?.provisional ? "GG score · beta" : "GG score", v: myScore ? String(Math.round(myScore.score)) : null, hot: true },
            { k: "Rank", v: myRank ? `#${myRank}` : null },
            { k: "Top", v: myScore?.percentile != null ? `${(100 - myScore.percentile).toFixed(1)}%` : null },
            { k: "Next drop", v: `${drop.into}/${drop.per} gg` },
            ...(ranked >= COUNTER_FLOOR ? [{ k: "Ranked players", v: String(ranked) }] : []),
            ...(hot[0] ? [{ k: "Hot", v: hot[0].name }] : []),
          ]}
        />
      </div>
      {/* Desktop: the rail card right beside it already shows the sealed score and its one CTA. */}
      {me && !myScore && <Unranked variant="strip" mine steamLinked={steamLinked} className="-mt-2 mb-6 lg:hidden" />}
    </>
  );
}

export async function FeedRail({ me, mine, steamLinked }: { me: string; mine: ProfileLite; steamLinked?: boolean }) {
  const supabase = await createClient();
  const [{ drop, hot, myScore, myRank, top }, picks, loadout] = await Promise.all([getFeedStats(me), getNextPicks(supabase, me, 3), getLoadout(supabase, me)]);
  return <RightRail me={mine} mine={myScore} loadout={loadout} rank={myRank} steamLinked={steamLinked} drop={drop} top={top} games={hot} picks={picks} />;
}

export async function FeedStories({ me, mine }: { me: string | null; mine: ProfileLite | null }) {
  const tray = await getStoryTray(await createClient(), me);
  return <StoriesRow me={mine} mine={tray.mine} people={tray.people} />;
}
