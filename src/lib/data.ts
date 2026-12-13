import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getOfficialId } from "./official";
import type { FeedPost, Game, PostView, ProfileLite } from "./types";

export const PROFILE_LITE = "id, username, display_name, avatar_url, is_verified";

/**
 * Suspension / ban reasons live in profile_moderation (migration 0009), readable only by the
 * player and admins. Select it with STATUS_REASON and read it with statusReason(row).
 */
export const STATUS_REASON = "profile_moderation(status_reason)";
export function statusReason(row: unknown): string | null {
  const m = (row as { profile_moderation?: unknown } | null)?.profile_moderation;
  const one = (Array.isArray(m) ? m[0] : m) as { status_reason?: string | null } | null | undefined;
  return one?.status_reason ?? null;
}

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

/**
 * "Less of this": drop posts I hid and posts tagged with games I muted. My own posts always stay.
 * Missing tables (migration 0018 not run yet) just mean no filter.
 */
export async function filterFeed<T extends { id: number; game_id: number | null; author_id: string }>(
  supabase: SupabaseClient,
  rows: T[],
  me: string | null,
): Promise<T[]> {
  if (!me || rows.length === 0) return rows;
  const [h, m] = await Promise.all([
    supabase.from("feed_hidden_posts").select("post_id").eq("profile_id", me).in("post_id", rows.map((r) => r.id)),
    supabase.from("feed_muted_games").select("game_id").eq("profile_id", me),
  ]);
  const hidden = new Set((h.data ?? []).map((r) => r.post_id as number));
  const muted = new Set((m.data ?? []).map((r) => r.game_id as number));
  if (!hidden.size && !muted.size) return rows;
  return rows.filter((r) => r.author_id === me || (!hidden.has(r.id) && !(r.game_id != null && muted.has(r.game_id))));
}

/** Removes characters that break PostgREST filters. */
export function cleanSearch(q: string) {
  return q.replace(/[,()%*\\"'.:]/g, " ").trim().slice(0, 40);
}

export type Ping = {
  kind: "gg" | "reply" | "mention" | "follow" | "ally";
  at: string;
  who: ProfileLite | null;
  postId?: number;
  text?: string;
};

/** A ping as the live top banner shows it: who, what, and where a tap goes. */
export type LivePing = { id: string; kind: Ping["kind"] | "ally_ask"; at: string; who: ProfileLite | null; text?: string; href: string };

/**
 * Pings newer than `since`, for the live top banner. Joins on posts.author_id so it never reads
 * the player's 200 posts first (cheap enough to poll), plus pending ally requests. Newest first.
 */
export async function getLivePings(supabase: SupabaseClient, me: string, since: string, limit = 8): Promise<LivePing[]> {
  const { data: meRow } = await supabase.from("profiles").select("username").eq("id", me).maybeSingle();
  const handle = (meRow?.username as string | undefined) ?? "";
  type C = { post_id: number; author_id: string; body: string; created_at: string; posts?: unknown };
  // A many-to-one embed comes back as one object at runtime (typed as an array by the client).
  const postAuthor = (c: C) => ((Array.isArray(c.posts) ? c.posts[0] : c.posts) as { author_id?: string } | null)?.author_id;
  const [likes, replies, follows, allies, asks, mentions, postMentions] = await Promise.all([
    supabase.from("post_likes").select("post_id, profile_id, created_at, posts!inner(author_id)").eq("posts.author_id", me).neq("profile_id", me).gt("created_at", since).order("created_at", { ascending: false }).limit(limit),
    supabase.from("comments").select("post_id, author_id, body, created_at, posts!comments_post_id_fkey!inner(author_id)").eq("posts.author_id", me).neq("author_id", me).gt("created_at", since).order("created_at", { ascending: false }).limit(limit),
    supabase.from("follows").select("follower_id, created_at").eq("following_id", me).gt("created_at", since).order("created_at", { ascending: false }).limit(limit),
    supabase.from("allies").select("addressee_id, accepted_at").eq("requester_id", me).eq("status", "accepted").gt("accepted_at", since).limit(limit),
    supabase.from("allies").select("requester_id, created_at").eq("addressee_id", me).eq("status", "pending").gt("created_at", since).limit(limit),
    handle
      ? supabase.from("comments").select("post_id, author_id, body, created_at, posts!comments_post_id_fkey(author_id)").ilike("body", `%@${handle}%`).neq("author_id", me).gt("created_at", since).limit(limit)
      : Promise.resolve({ data: [] as C[] }),
    handle
      ? supabase.from("posts").select("id, author_id, body, created_at").ilike("body", `%@${handle}%`).neq("author_id", me).gt("created_at", since).limit(limit)
      : Promise.resolve({ data: [] as { id: number; author_id: string; body: string; created_at: string }[] }),
  ]);
  const mentionRe = new RegExp(`@${handle}(?![a-z0-9_])`, "i");
  const raw: (Omit<LivePing, "who"> & { whoId: string })[] = [
    ...((likes.data ?? []) as { post_id: number; profile_id: string; created_at: string }[]).map((l) => ({ id: `gg:${l.post_id}:${l.profile_id}`, kind: "gg" as const, at: l.created_at, whoId: l.profile_id, href: `/post/${l.post_id}` })),
    ...((replies.data ?? []) as unknown as C[]).map((c) => ({ id: `reply:${c.post_id}:${c.author_id}:${c.created_at}`, kind: "reply" as const, at: c.created_at, whoId: c.author_id, text: c.body, href: `/post/${c.post_id}` })),
    // A reply on my own post that @mentions me already pings as "reply".
    ...((mentions.data ?? []) as unknown as C[])
      .filter((c) => postAuthor(c) !== me && mentionRe.test(c.body))
      .map((c) => ({ id: `mention:${c.post_id}:${c.author_id}:${c.created_at}`, kind: "mention" as const, at: c.created_at, whoId: c.author_id, text: c.body, href: `/post/${c.post_id}` })),
    ...(postMentions.data ?? [])
      .filter((p) => mentionRe.test(p.body))
      .map((p) => ({ id: `mention:${p.id}`, kind: "mention" as const, at: p.created_at, whoId: p.author_id, text: p.body, href: `/post/${p.id}` })),
    ...(follows.data ?? []).map((f) => ({ id: `follow:${f.follower_id}`, kind: "follow" as const, at: f.created_at as string, whoId: f.follower_id as string, href: "" })),
    ...(allies.data ?? []).map((a) => ({ id: `ally:${a.addressee_id}`, kind: "ally" as const, at: a.accepted_at as string, whoId: a.addressee_id as string, href: "" })),
    ...(asks.data ?? []).map((a) => ({ id: `ask:${a.requester_id}`, kind: "ally_ask" as const, at: a.created_at as string, whoId: a.requester_id as string, href: "/pings" })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
  const whoIds = [...new Set(raw.map((r) => r.whoId))];
  const { data: people } = whoIds.length ? await supabase.from("profiles").select(PROFILE_LITE).in("id", whoIds) : { data: [] };
  const map = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  return raw.map(({ whoId, ...r }) => {
    const who = map.get(whoId) ?? null;
    // Scouts and allies open the player's card; everything else opens the post (or Pings).
    const href = r.href || (who ? `/u/${who.username}` : "/pings");
    return { ...r, who, href };
  });
}

/** Activity on my stuff: gg on my posts, replies, new followers. Newest first. */
export async function getPings(supabase: SupabaseClient, me: string, limit = 40): Promise<Ping[]> {
  const { data: mine } = await supabase.from("posts").select("id, body").eq("author_id", me).limit(200);
  const ids = (mine ?? []).map((p) => p.id);
  const bodies = new Map((mine ?? []).map((p) => [p.id, p.body as string]));
  const { data: meRow } = await supabase.from("profiles").select("username").eq("id", me).maybeSingle();
  const handle = (meRow?.username as string | undefined) ?? "";
  const [likes, replies, follows, allies, mentions, postMentions] = await Promise.all([
    ids.length
      ? supabase.from("post_likes").select("post_id, profile_id, created_at").in("post_id", ids).neq("profile_id", me).order("created_at", { ascending: false }).limit(limit)
      : Promise.resolve({ data: [] as { post_id: number; profile_id: string; created_at: string }[] }),
    ids.length
      ? supabase.from("comments").select("post_id, author_id, body, created_at").in("post_id", ids).neq("author_id", me).order("created_at", { ascending: false }).limit(limit)
      : Promise.resolve({ data: [] as { post_id: number; author_id: string; body: string; created_at: string }[] }),
    supabase.from("follows").select("follower_id, created_at").eq("following_id", me).order("created_at", { ascending: false }).limit(limit),
    supabase.from("allies").select("addressee_id, accepted_at").eq("requester_id", me).eq("status", "accepted").order("accepted_at", { ascending: false }).limit(limit),
    // @mentions in replies on other people's posts (replies on my own posts already ping as "reply").
    handle
      ? supabase.from("comments").select("post_id, author_id, body, created_at").ilike("body", `%@${handle}%`).neq("author_id", me).order("created_at", { ascending: false }).limit(limit)
      : Promise.resolve({ data: [] as { post_id: number; author_id: string; body: string; created_at: string }[] }),
    handle
      ? supabase.from("posts").select("id, author_id, body, created_at").ilike("body", `%@${handle}%`).neq("author_id", me).order("created_at", { ascending: false }).limit(limit)
      : Promise.resolve({ data: [] as { id: number; author_id: string; body: string; created_at: string }[] }),
  ]);
  const mentionRe = new RegExp(`@${handle}(?![a-z0-9_])`, "i");
  const raw: (Omit<Ping, "who"> & { whoId: string })[] = [
    ...(likes.data ?? []).map((l) => ({ kind: "gg" as const, at: l.created_at, whoId: l.profile_id, postId: l.post_id, text: bodies.get(l.post_id) })),
    ...(replies.data ?? []).map((c) => ({ kind: "reply" as const, at: c.created_at, whoId: c.author_id, postId: c.post_id, text: c.body })),
    ...(mentions.data ?? [])
      .filter((c) => !bodies.has(c.post_id) && mentionRe.test(c.body))
      .map((c) => ({ kind: "mention" as const, at: c.created_at, whoId: c.author_id, postId: c.post_id, text: c.body })),
    ...(postMentions.data ?? [])
      .filter((c) => mentionRe.test(c.body))
      .map((c) => ({ kind: "mention" as const, at: c.created_at, whoId: c.author_id, postId: c.id, text: c.body })),
    ...(follows.data ?? []).map((f) => ({ kind: "follow" as const, at: f.created_at, whoId: f.follower_id })),
    ...(allies.data ?? []).map((a) => ({ kind: "ally" as const, at: a.accepted_at as string, whoId: a.addressee_id as string })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
  const whoIds = [...new Set(raw.map((r) => r.whoId))];
  const { data: people } = whoIds.length
    ? await supabase.from("profiles").select(PROFILE_LITE).in("id", whoIds)
    : { data: [] };
  const map = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  return raw.map(({ whoId, ...r }) => ({ ...r, who: map.get(whoId) ?? null }));
}

/** gg received and progress to the next drop. */
export async function getDropProgress(supabase: SupabaseClient, profileId: string) {
  const [{ data: p }, { data: s }] = await Promise.all([
    // gg_earned is kept by the drop_on_gg trigger; the ledger itself is private (migration 0009).
    supabase.from("profiles").select("gg_earned").eq("id", profileId).maybeSingle(),
    supabase.from("drop_settings").select("gg_per_drop").maybeSingle(),
  ]);
  const per = s?.gg_per_drop ?? 25;
  const total = Number(p?.gg_earned ?? 0);
  return { total, per, into: total % per, left: per - (total % per) };
}

/** Latest overall skill score (game_id null) per player. */
export async function getScores(supabase: SupabaseClient, ids?: string[]) {
  let q = supabase
    .from("skill_scores")
    .select("profile_id, score, percentile, player_type, computed_at")
    .is("game_id", null)
    .order("computed_at", { ascending: false })
    .limit(500);
  if (ids) q = q.in("profile_id", ids);
  const [{ data }, official] = await Promise.all([q, getOfficialId(supabase)]);
  const map = new Map<string, { score: number; percentile: number | null; player_type: "skilled" | "persistent" | null }>();
  for (const r of data ?? []) {
    // The official GG account is never ranked.
    if (r.profile_id !== official && !map.has(r.profile_id)) map.set(r.profile_id, { score: Number(r.score), percentile: r.percentile == null ? null : Number(r.percentile), player_type: r.player_type });
  }
  return map;
}

/**
 * A player's best Provisional score (setup self-placement, migration 0010 provisional_card), used only when
 * they have no measured score. Display only: never in ranks, percentiles or research. Signed-in viewers only.
 */
export async function getProvisional(supabase: SupabaseClient, profileId: string) {
  const { data, error } = await supabase.rpc("provisional_card", { target: profileId });
  const r = !error && Array.isArray(data) ? (data[0] as { score: number; player_type: "skilled" | "persistent" | null } | undefined) : undefined;
  return r ? { score: Number(r.score), percentile: null, player_type: r.player_type ?? null, provisional: true as const } : undefined;
}

/** Measured score first, else the Provisional one (labelled "Provisional · beta" wherever it shows). */
export async function scoreOrProvisional(
  supabase: SupabaseClient,
  scores: Map<string, { score: number; percentile: number | null; player_type: "skilled" | "persistent" | null }>,
  profileId: string,
): Promise<{ score: number; percentile: number | null; player_type: "skilled" | "persistent" | null; provisional?: boolean } | undefined> {
  if (profileId === (await getOfficialId(supabase))) return undefined;
  return scores.get(profileId) ?? (await getProvisional(supabase, profileId));
}

/** Live counters are shown only when they are true and at least this big (product proposal section 7). */
export const COUNTER_FLOOR = 5;

/**
 * Public, true numbers for the landing ticker (anyone can read scores and games).
 * Never inflated: a counter under COUNTER_FLOOR is left out.
 */
export async function getPublicStats(supabase: SupabaseClient) {
  const [scores, { count: games }] = await Promise.all([
    getScores(supabase),
    supabase.from("games").select("id", { count: "exact", head: true }),
  ]);
  const top = Math.max(0, ...[...scores.values()].map((s) => s.score));
  return { topScore: scores.size ? Math.round(top) : null, ranked: scores.size, games: games ?? 0 };
}

/** Splits pings into the last 24 hours and earlier. */
export function splitPings(pings: Ping[]) {
  const dayAgo = Date.now() - 86_400_000;
  const today = pings.filter((p) => new Date(p.at).getTime() > dayAgo);
  return { today, earlier: pings.slice(today.length) };
}

/**
 * Header badge: how many pings arrived in the last 24 hours (same rule as splitPings().today).
 * Four head-only count queries in one parallel round trip, instead of getPings()
 * (2 sequential rounds, up to 6 queries and 200 post rows) on every page render.
 * Capped like the old list (it used getPings(…, 30)).
 */
export async function countPingsToday(supabase: SupabaseClient, me: string, cap = 30): Promise<number> {
  // Unread: since the last visit to Pings (0014), and never older than 7 days.
  const { data: priv } = await supabase.from("profile_private").select("pings_seen_at").eq("profile_id", me).maybeSingle();
  const week = Date.now() - 7 * 86_400_000;
  const seen = priv?.pings_seen_at ? new Date(priv.pings_seen_at as string).getTime() : 0;
  const since = new Date(Math.max(week, seen)).toISOString();
  const head = { count: "exact" as const, head: true };
  const [likes, replies, follows, allies] = await Promise.all([
    supabase.from("post_likes").select("post_id, posts!inner(author_id)", head).eq("posts.author_id", me).neq("profile_id", me).gt("created_at", since),
    supabase.from("comments").select("post_id, posts!comments_post_id_fkey!inner(author_id)", head).eq("posts.author_id", me).neq("author_id", me).gt("created_at", since),
    supabase.from("follows").select("follower_id", head).eq("following_id", me).gt("created_at", since),
    supabase.from("allies").select("addressee_id", head).eq("requester_id", me).eq("status", "accepted").gt("accepted_at", since),
  ]);
  const total = [likes, replies, follows, allies].reduce((n, r) => n + (r.error ? 0 : (r.count ?? 0)), 0);
  return Math.min(total, cap);
}
