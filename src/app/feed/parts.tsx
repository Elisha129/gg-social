import "server-only";
import { cache } from "react";
import { RightRail } from "@/components/RightRail";
import { StoriesRow } from "@/components/StoriesRow";
import { Ticker } from "@/components/Ticker";
import { getDropProgress, getScores, PROFILE_LITE } from "@/lib/data";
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

  const myScore = me ? scores.get(me) : undefined;
  const myRank = me ? ranked.findIndex(([id]) => id === me) + 1 || null : null;
  const top = topIds.map((id) => ({ p: pmap.get(id)!, s: scores.get(id)! })).filter((x) => x.p);
  return { drop, hot, myScore, myRank, top, online: pmap.size + 3 };
});

export async function FeedTicker({ me }: { me: string | null }) {
  const { drop, hot, myScore, myRank, online } = await getFeedStats(me);
  return (
    <Ticker
      items={[
        { k: "GG score", v: myScore ? String(Math.round(myScore.score)) : "—", hot: true },
        { k: "Rank", v: myRank ? `#${myRank}` : "—" },
        { k: "Top", v: myScore?.percentile != null ? `${(100 - myScore.percentile).toFixed(1)}%` : "—" },
        { k: "Next drop", v: `${drop.into}/${drop.per} gg` },
        { k: "Players online", v: String(online) },
        { k: "Hot", v: hot[0]?.name ?? "—" },
      ]}
    />
  );
}

export async function FeedRail({ me, mine }: { me: string; mine: ProfileLite }) {
  const [{ drop, hot, myScore, myRank, top }, picks] = await Promise.all([getFeedStats(me), createClient().then((s) => getNextPicks(s, me, 3))]);
  return <RightRail me={mine} mine={myScore} rank={myRank} drop={drop} top={top} games={hot} picks={picks} />;
}

export async function FeedStories({ me, mine }: { me: string | null; mine: ProfileLite | null }) {
  const tray = await getStoryTray(await createClient(), me);
  return <StoriesRow me={mine} mine={tray.mine} people={tray.people} />;
}
