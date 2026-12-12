"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";
import { explain } from "@/lib/errors";

type R = { ok?: boolean; error?: string };

async function ctx() {
  const me = await getUserId();
  if (!me) return null;
  return { me, supabase: await createClient() };
}

/** "Less of this": hide one post from my feeds. */
export async function hidePost(postId: number, on = true): Promise<R> {
  const c = await ctx();
  if (!c) return { error: "Log in first." };
  const { error } = on
    ? await c.supabase.from("feed_hidden_posts").upsert({ profile_id: c.me, post_id: postId })
    : await c.supabase.from("feed_hidden_posts").delete().eq("profile_id", c.me).eq("post_id", postId);
  return error ? { error: explain(error, "hide that").error } : { ok: true };
}

/** "Less of this": mute a game from my feeds. */
export async function muteGame(gameId: number, on = true): Promise<R> {
  const c = await ctx();
  if (!c) return { error: "Log in first." };
  const { error } = on
    ? await c.supabase.from("feed_muted_games").upsert({ profile_id: c.me, game_id: gameId })
    : await c.supabase.from("feed_muted_games").delete().eq("profile_id", c.me).eq("game_id", gameId);
  if (!error) revalidatePath("/feed");
  return error ? { error: explain(error, "mute that game").error } : { ok: true };
}

/** "Ready now": I'm up for a match for the next N minutes (0 = not ready). */
export async function setReady(minutes: number): Promise<R & { until?: string | null }> {
  const c = await ctx();
  if (!c) return { error: "Log in first." };
  const m = Math.max(0, Math.min(240, Math.round(minutes)));
  const until = m ? new Date(Date.now() + m * 60_000).toISOString() : null;
  const { error } = await c.supabase.from("profiles").update({ ready_until: until }).eq("id", c.me);
  if (error) return { error: explain(error, "update that").error };
  revalidatePath("/search");
  return { ok: true, until };
}

/** "Reorder Rotation": save the new order of my games. */
export async function reorderRotation(gameIds: number[]): Promise<R> {
  const c = await ctx();
  if (!c) return { error: "Log in first." };
  const ids = gameIds.map(Number).filter(Boolean).slice(0, 60);
  const results = await Promise.all(
    ids.map((game_id, i) => c.supabase.from("profile_games").update({ position: i + 1 }).eq("profile_id", c.me).eq("game_id", game_id)),
  );
  const bad = results.find((r) => r.error);
  return bad?.error ? { error: explain(bad.error, "save the order").error } : { ok: true };
}

/** "Pin a comment": the post's author pins one reply to the top (null unpins). */
export async function pinComment(postId: number, commentId: number | null): Promise<R> {
  const c = await ctx();
  if (!c) return { error: "Log in first." };
  const { error } = await c.supabase.rpc("pin_comment", { p_post: postId, p_comment: commentId });
  if (error) return { error: explain(error, "pin that").error };
  revalidatePath(`/post/${postId}`);
  return { ok: true };
}

/** "Edit in place": save one field of my own profile from the profile page. */
export async function saveProfileField(field: "display_name" | "bio", value: string): Promise<R> {
  const c = await ctx();
  if (!c) return { error: "Log in first." };
  const v = value.trim();
  if (field === "display_name" && (v.length < 1 || v.length > 40)) return { error: "Name must be 1 to 40 characters." };
  if (field === "bio" && v.length > 280) return { error: "Bio is 280 characters at most." };
  const { error } = await c.supabase.from("profiles").update({ [field]: field === "bio" ? v || null : v }).eq("id", c.me);
  if (error) return { error: explain(error, "save that").error };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** "@ autocomplete": players matching what follows the @. People I scout come first. */
export async function mentionSuggest(q: string): Promise<{ username: string; display_name: string; avatar_url: string | null }[]> {
  const c = await ctx();
  const term = q.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);
  const supabase = c?.supabase ?? (await createClient());
  const base = supabase.from("profiles").select("id, username, display_name, avatar_url").eq("status", "active");
  const { data } = term ? await base.ilike("username", `${term}%`).limit(8) : await base.limit(0);
  let rows = data ?? [];
  if (c && rows.length) {
    const { data: f } = await supabase.from("follows").select("following_id").eq("follower_id", c.me).in("following_id", rows.map((r) => r.id));
    const scouted = new Set((f ?? []).map((r) => r.following_id as string));
    rows = [...rows].sort((a, b) => Number(scouted.has(b.id)) - Number(scouted.has(a.id)));
  }
  return rows.filter((r) => r.id !== c?.me).slice(0, 5).map(({ username, display_name, avatar_url }) => ({ username, display_name, avatar_url }));
}
