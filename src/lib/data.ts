import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FeedPost, Game, PostView, ProfileLite } from "./types";

export const PROFILE_LITE = "id, username, display_name, avatar_url, is_verified";

/** Adds author, game and "did I like it" to raw feed rows. */
export async function hydratePosts(
  supabase: SupabaseClient,
  rows: FeedPost[],
  myId: string | null,
): Promise<PostView[]> {
  if (rows.length === 0) return [];
  const authorIds = [...new Set(rows.map((r) => r.author_id))];
  const gameIds = [...new Set(rows.map((r) => r.game_id).filter((g): g is number => g != null))];
  const postIds = rows.map((r) => r.id);

  const [authors, games, likes] = await Promise.all([
    supabase.from("profiles").select(PROFILE_LITE).in("id", authorIds),
    gameIds.length
      ? supabase.from("games").select("id, name").in("id", gameIds)
      : Promise.resolve({ data: [] as Pick<Game, "id" | "name">[] }),
    myId
      ? supabase.from("post_likes").select("post_id").eq("profile_id", myId).in("post_id", postIds)
      : Promise.resolve({ data: [] as { post_id: number }[] }),
  ]);

  const authorMap = new Map((authors.data as ProfileLite[] | null)?.map((a) => [a.id, a]));
  const gameMap = new Map(games.data?.map((g) => [g.id, g]));
  const liked = new Set(likes.data?.map((l) => l.post_id));

  return rows.map((r) => ({
    ...r,
    author: authorMap.get(r.author_id) ?? null,
    game: r.game_id ? (gameMap.get(r.game_id) ?? null) : null,
    liked_by_me: liked.has(r.id),
  }));
}

/** Removes characters that break PostgREST filters. */
export function cleanSearch(q: string) {
  return q.replace(/[,()%*\\"'.:]/g, " ").trim().slice(0, 40);
}
