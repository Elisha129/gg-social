import "server-only";
import { getOfficialId } from "./official";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Current skill score model. Must match model_version in 0008_skill_score_data.sql. */
export const MODEL_VERSION = "v1";

export type PlayerType = "skilled" | "persistent";
export type GameScore = {
  game_id: number;
  name: string;
  score: number;
  percentile: number | null;
  persistence: number | null;
  player_type: PlayerType | null;
};
export type Pick = { game_id: number; name: string; pick_score: number; players: number };

export const typeLabel = (t: PlayerType | null | undefined) => (t === "skilled" ? "Skilled" : t === "persistent" ? "Persistent" : null);

/** One player's per-game scores, best first. */
export async function getPlayerGameScores(supabase: SupabaseClient, profileId: string): Promise<GameScore[]> {
  const { data } = await supabase
    .from("skill_scores")
    .select("game_id, score, percentile, persistence, player_type, games(name)")
    .eq("profile_id", profileId)
    .eq("model_version", MODEL_VERSION)
    .not("game_id", "is", null)
    .order("score", { ascending: false })
    .limit(30);
  type Row = { game_id: number; score: number; percentile: number | null; persistence: number | null; player_type: PlayerType | null; games: { name: string } | null };
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    game_id: r.game_id,
    name: r.games?.name ?? "Game",
    score: Number(r.score),
    percentile: r.percentile == null ? null : Number(r.percentile),
    persistence: r.persistence == null ? null : Number(r.persistence),
    player_type: r.player_type,
  }));
}

/** Overall persistence and games counted for one player (columns added in 0008). */
export async function getOverallDetail(supabase: SupabaseClient, profileId: string) {
  const { data } = await supabase
    .from("skill_scores")
    .select("persistence, games_counted")
    .eq("profile_id", profileId)
    .eq("model_version", MODEL_VERSION)
    .is("game_id", null)
    .maybeSingle();
  return data ? { persistence: data.persistence == null ? null : Number(data.persistence), games: (data.games_counted as number | null) ?? 0 } : null;
}

/** Ranking for one game: profile id -> score, best first. */
export async function getGameRanking(supabase: SupabaseClient, gameId: number) {
  const official = await getOfficialId(supabase);
  const { data } = await supabase
    .from("skill_scores")
    .select("profile_id, score, percentile, player_type")
    .eq("game_id", gameId)
    .eq("model_version", MODEL_VERSION)
    .order("score", { ascending: false })
    .limit(200);
  return (data ?? []).filter((r) => r.profile_id !== official).map((r) => ({
    id: r.profile_id as string,
    s: { score: Number(r.score), percentile: r.percentile == null ? null : Number(r.percentile), player_type: r.player_type as PlayerType | null },
  }));
}

/** Games that have per-game scores, most ranked players first. */
export async function getRankedGames(supabase: SupabaseClient) {
  const official = await getOfficialId(supabase);
  const { data } = await supabase.from("skill_scores").select("profile_id, game_id, games(name)").eq("model_version", MODEL_VERSION).not("game_id", "is", null).limit(5000);
  const counts = new Map<number, { name: string; n: number }>();
  for (const r of (data ?? []) as unknown as { profile_id: string; game_id: number; games: { name: string } | null }[]) {
    if (r.profile_id === official) continue;
    const c = counts.get(r.game_id) ?? { name: r.games?.name ?? "Game", n: 0 };
    c.n++;
    counts.set(r.game_id, c);
  }
  return [...counts.entries()].map(([id, c]) => ({ id, ...c })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

/** Next game pick (SQL: next_game_picks). Empty when the database or the function is missing. */
export async function getNextPicks(supabase: SupabaseClient, profileId: string, lim = 4): Promise<Pick[]> {
  const { data, error } = await supabase.rpc("next_game_picks", { target: profileId, lim });
  if (error) return [];
  return ((data ?? []) as Pick[]).map((p) => ({ ...p, pick_score: Number(p.pick_score) }));
}

/** Experts for a game: profile id -> why (PRO tag or top skill score in that game). */
export async function getExperts(supabase: SupabaseClient, gameIds: number[]) {
  const official = await getOfficialId(supabase);
  const out = new Map<number, Map<string, "pro" | "top">>();
  await Promise.all(
    [...new Set(gameIds)].map(async (g) => {
      const { data } = await supabase.rpc("game_experts", { g });
      out.set(g, new Map(((data ?? []) as { profile_id: string; reason: "pro" | "top" }[]).filter((e) => e.profile_id !== official).map((e) => [e.profile_id, e.reason])));
    }),
  );
  return out;
}
