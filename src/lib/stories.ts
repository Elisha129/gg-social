import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PROFILE_LITE } from "./data";
import type { ProfileLite } from "./types";

export type TrayEntry = { profile: ProfileLite; seen: boolean; latest: string };
export type StoryTray = { mine: { count: number } | null; people: TrayEntry[] };

export type Story = {
  id: number;
  author_id: string;
  body: string;
  media_url: string;
  media_type: "image" | "video";
  thumbnail_url: string | null;
  duration_s: number | null;
  created_at: string;
  expires_at: string;
  view_count: number;
  seen: boolean;
};

const nowIso = () => new Date().toISOString();

/**
 * Stories tray: live stories from players I follow, plus mine.
 * Unseen rings first; inside each group the players you interact with most (your gg and
 * replies on their posts), then most recent. Falls back to empty on any error.
 */
export async function getStoryTray(supabase: SupabaseClient, me: string | null): Promise<StoryTray> {
  if (!me) return { mine: null, people: [] };
  const { data: f } = await supabase.from("follows").select("following_id").eq("follower_id", me);
  const authors = [me, ...(f ?? []).map((r) => r.following_id as string)];

  const { data: rows } = await supabase
    .from("posts")
    .select("id, author_id, created_at")
    .eq("kind", "story")
    .eq("status", "visible")
    .gt("expires_at", nowIso())
    .in("author_id", authors)
    .order("created_at", { ascending: false })
    .limit(300);
  const stories = (rows ?? []) as { id: number; author_id: string; created_at: string }[];
  const mineCount = stories.filter((s) => s.author_id === me).length;
  const others = stories.filter((s) => s.author_id !== me);
  if (others.length === 0) return { mine: { count: mineCount }, people: [] };

  const otherIds = [...new Set(others.map((s) => s.author_id))];
  const [{ data: people }, { data: views }, { data: myGg }, { data: myReplies }] = await Promise.all([
    supabase.from("profiles").select(PROFILE_LITE).in("id", otherIds),
    supabase.from("post_views").select("post_id").eq("profile_id", me).in("post_id", others.map((s) => s.id)),
    supabase.from("post_likes").select("posts!inner(author_id)").eq("profile_id", me).in("posts.author_id", otherIds).order("created_at", { ascending: false }).limit(500),
    supabase.from("comments").select("posts!comments_post_id_fkey!inner(author_id)").eq("author_id", me).in("posts.author_id", otherIds).order("created_at", { ascending: false }).limit(300),
  ]);
  // Closeness: a reply counts double a gg.
  const close = new Map<string, number>();
  const authorOf = (r: unknown) => {
    const p = (r as { posts?: { author_id?: string } | { author_id?: string }[] }).posts;
    return (Array.isArray(p) ? p[0] : p)?.author_id;
  };
  for (const r of myGg ?? []) {
    const a = authorOf(r);
    if (a) close.set(a, (close.get(a) ?? 0) + 1);
  }
  for (const r of myReplies ?? []) {
    const a = authorOf(r);
    if (a) close.set(a, (close.get(a) ?? 0) + 2);
  }
  const pmap = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const seen = new Set((views ?? []).map((v) => v.post_id as number));

  const entries: TrayEntry[] = [];
  for (const id of otherIds) {
    const profile = pmap.get(id);
    if (!profile) continue;
    const own = others.filter((s) => s.author_id === id);
    entries.push({ profile, seen: own.every((s) => seen.has(s.id)), latest: own[0].created_at });
  }
  entries.sort(
    (a, b) => Number(a.seen) - Number(b.seen) || (close.get(b.profile.id) ?? 0) - (close.get(a.profile.id) ?? 0) || b.latest.localeCompare(a.latest),
  );
  return { mine: { count: mineCount }, people: entries };
}

/** One player's live stories, oldest first (the order they are watched in). */
export async function getStoriesOf(supabase: SupabaseClient, authorId: string, me: string): Promise<Story[]> {
  let q = supabase
    .from("post_feed")
    .select("id, author_id, body, media_url, media_type, thumbnail_url, duration_s, created_at, expires_at, view_count, status")
    .eq("kind", "story")
    .eq("author_id", authorId)
    .gt("expires_at", nowIso())
    .not("media_url", "is", null)
    .order("created_at", { ascending: true })
    .limit(50);
  if (authorId !== me) q = q.eq("status", "visible");
  const { data } = await q;
  const rows = (data ?? []) as Omit<Story, "seen">[];
  if (rows.length === 0) return [];
  const { data: views } =
    authorId === me
      ? { data: rows.map((r) => ({ post_id: r.id })) }
      : await supabase.from("post_views").select("post_id").eq("profile_id", me).in("post_id", rows.map((r) => r.id));
  const seen = new Set((views ?? []).map((v) => v.post_id as number));
  return rows.map((r) => ({ ...r, duration_s: r.duration_s == null ? null : Number(r.duration_s), seen: seen.has(r.id) }));
}
