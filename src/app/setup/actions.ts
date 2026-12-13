"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PROFILE_LITE } from "@/lib/data";
import { isAvatarMark } from "@/lib/avatar-marks";
import { AGE_TOO_YOUNG, birthError, isSetupStep, MAX_GENRES, PLAYSTYLES, TERMS_VERSION, type SetupStep } from "@/lib/setup";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_RE = /^[a-z0-9_]{3,20}$/;

export type TokenStatus = "ok" | "mine" | "taken" | "reserved" | "blocked" | "invalid";
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function me() {
  const id = await getUserId();
  if (!id) redirect("/login?next=/setup");
  return id;
}

async function mark(step: SetupStep, action: "done" | "skip" | "dismiss") {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_setup_step", { step, action });
  if (error) console.error("mark_setup_step", error.code, error.message);
}

/** Skip a step: nothing the player already set is touched. */
export async function skipStep(step: string) {
  await me();
  if (isSetupStep(step)) await mark(step, "skip");
}

/** "Finish your card": hide one missing step for 7 days. */
export async function dismissStep(step: string) {
  await me();
  if (!isSetupStep(step)) return;
  await mark(step, "dismiss");
  revalidatePath("/feed");
  revalidatePath("/u/[username]", "page");
}

// --- 0. Age + terms for accounts made outside the sign-up form ---------------

export async function confirmAgeTerms(year: number, month: number, accepted: boolean): Promise<Result> {
  await me();
  const ageErr = birthError(year, month);
  if (ageErr) return { ok: false, error: ageErr };
  if (!accepted) return { ok: false, error: "Accept the Terms and Guidelines to continue." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_age_terms", { y: year, m: month, terms: TERMS_VERSION });
  if (error) {
    // Too young or a bad date: say so and let them fix it (no sign-out, no lock-out).
    if (error.hint === "under_13") return { ok: false, error: AGE_TOO_YOUNG };
    return { ok: false, error: "Pick your birth month and year." };
  }
  return { ok: true };
}

// --- 1. CLAIM YOUR TAG -------------------------------------------------------

export async function checkToken(raw: string): Promise<TokenStatus> {
  await me();
  const token = String(raw ?? "").trim().toLowerCase();
  if (!TOKEN_RE.test(token)) return "invalid";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("g_token_status", { name: token });
  if (error) return "invalid";
  return data as TokenStatus;
}

export async function saveIdentity(token: string, display: string): Promise<Result<{ token: string }>> {
  await me();
  const t = String(token ?? "").trim().toLowerCase();
  const d = String(display ?? "").trim().slice(0, 40);
  if (!TOKEN_RE.test(t)) return { ok: false, error: "3 to 20 characters: lowercase letters, numbers or _." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("claim_g_token", { token: t, display: d });
  if (error) {
    if (error.code === "23505" || error.hint === "token_taken") return { ok: false, error: "Someone just took that one. Try another." };
    if (error.hint === "username_cooldown") return { ok: false, error: error.message };
    if (error.hint?.startsWith("token_")) return { ok: false, error: "That G TOKEN is not available." };
    console.error("claim_g_token", error.code, error.message);
    return { ok: false, error: "Could not save. Try again." };
  }
  revalidatePath("/", "layout");
  return { ok: true, token: t };
}

// --- 2. YOUR FACE ------------------------------------------------------------

/** Photo upload or a GG mark rendered to PNG on the client. Same rules as Settings (S-07: own avatars bucket). */
export async function saveAvatar(form: FormData): Promise<Result<{ url: string }>> {
  const uid = await me();
  const file = form.get("avatar");
  const markId = form.get("mark");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Pick a photo or a mark." };
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "Photo must be under 2 MB." };
  if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) return { ok: false, error: "Photo must be PNG, JPG, WEBP or GIF." };
  const supabase = await createClient();
  const path = `${uid}/avatar-${Date.now()}.${file.type.split("/")[1]}`;
  const up = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
  if (up.error) {
    console.error("setup avatar upload", up.error.message);
    return { ok: false, error: "Upload failed. Try again." };
  }
  const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: url, avatar_mark: isAvatarMark(markId) ? markId : null })
    .eq("id", uid);
  if (error) {
    console.error("setup avatar save", error.code, error.message);
    return { ok: false, error: "Could not save. Try again." };
  }
  await mark("avatar", "done");
  revalidatePath("/", "layout");
  return { ok: true, url };
}

// --- 3. YOUR SETUP -----------------------------------------------------------

export async function savePlatforms(ids: string[]): Promise<Result> {
  const uid = await me();
  const picked = [...new Set((ids ?? []).map(String))].slice(0, 20);
  const supabase = await createClient();
  const { data: valid } = picked.length ? await supabase.from("platforms").select("id").in("id", picked) : { data: [] as { id: string }[] };
  const keep = (valid ?? []).map((p) => p.id as string);
  // Remove only platforms the player unpicked (keeps gamertags on the ones that stay).
  const del = supabase.from("profile_platforms").delete().eq("profile_id", uid);
  await (keep.length ? del.not("platform_id", "in", `(${keep.join(",")})`) : del);
  if (keep.length) {
    const { error } = await supabase
      .from("profile_platforms")
      .upsert(keep.map((platform_id) => ({ profile_id: uid, platform_id })), { onConflict: "profile_id,platform_id", ignoreDuplicates: true });
    if (error) return { ok: false, error: "Could not save. Try again." };
  }
  await mark("platforms", "done");
  return { ok: true };
}

/** Hours a week, years playing, favourite genres (same step as platforms). */
export async function saveHabits(weekly: number | null, years: number | null, genres: string[]): Promise<Result> {
  await me();
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_play_habits", { weekly, years, picked: (genres ?? []).slice(0, MAX_GENRES), ctry: null });
  if (error) {
    console.error("save_play_habits", error.code, error.message);
    return { ok: false, error: "Could not save. Try again." };
  }
  return { ok: true };
}

// --- 4. YOUR GAMES -----------------------------------------------------------

export async function saveGames(ids: number[], main: number | null): Promise<Result> {
  const uid = await me();
  const picked = [...new Set((ids ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 100);
  const supabase = await createClient();
  const { data: valid } = picked.length ? await supabase.from("games").select("id").in("id", picked) : { data: [] as { id: number }[] };
  const keep = (valid ?? []).map((g) => Number(g.id));
  const del = supabase.from("profile_games").delete().eq("profile_id", uid);
  await (keep.length ? del.not("game_id", "in", `(${keep.join(",")})`) : del);
  if (keep.length) {
    const { error } = await supabase
      .from("profile_games")
      .upsert(keep.map((game_id) => ({ profile_id: uid, game_id })), { onConflict: "profile_id,game_id", ignoreDuplicates: true });
    if (error) return { ok: false, error: "Could not save. Try again." };
  }
  const mainId = main != null && keep.includes(Number(main)) ? Number(main) : (keep[0] ?? null);
  await supabase.from("profiles").update({ main_game_id: mainId }).eq("id", uid);
  await mark("games", "done");
  revalidatePath("/", "layout");
  return { ok: true };
}

// --- 5. GET RANKED -----------------------------------------------------------

export type RankInfo = { score: number; percentile: number | null; type: "skilled" | "persistent" | null; provisional: boolean } | null;

/** The player's current overall score: measured (skill_scores v1) first, else provisional. */
export async function getMyRank(): Promise<RankInfo> {
  const uid = await me();
  const supabase = await createClient();
  const { data } = await supabase
    .from("skill_scores")
    .select("score, percentile, player_type")
    .eq("profile_id", uid)
    .is("game_id", null)
    .eq("model_version", "v1")
    .maybeSingle();
  if (data) return { score: Number(data.score), percentile: data.percentile == null ? null : Number(data.percentile), type: data.player_type, provisional: false };
  const { data: prov } = await supabase.from("provisional_scores").select("score, player_type").eq("profile_id", uid).order("score", { ascending: false }).limit(1).maybeSingle();
  if (prov) return { score: Number(prov.score), percentile: null, type: prov.player_type, provisional: true };
  return null;
}

/** Steam first: the games a fresh Steam link found that are on GG, most played first. Fills "Your games". */
export async function getSteamLibrary(): Promise<number[]> {
  const uid = await me();
  const supabase = await createClient();
  const { data } = await supabase
    .from("player_games")
    .select("game_id, playtime_minutes")
    .eq("profile_id", uid)
    .eq("source", "steam")
    .gt("playtime_minutes", 30)
    .order("playtime_minutes", { ascending: false })
    .limit(12);
  return (data ?? []).map((r) => Number(r.game_id));
}

/** Steam games found after a link, for the "Found 214 h in Apex Legends" lines. */
export async function getSteamFinds(): Promise<{ name: string; hours: number }[]> {
  const uid = await me();
  const supabase = await createClient();
  const { data } = await supabase
    .from("player_games")
    .select("playtime_minutes, games(name)")
    .eq("profile_id", uid)
    .order("playtime_minutes", { ascending: false })
    .limit(5);
  return ((data ?? []) as unknown as { playtime_minutes: number; games: { name: string } | null }[]).map((r) => ({
    name: r.games?.name ?? "a game",
    hours: Math.round(r.playtime_minutes / 60),
  }));
}

export async function placeProvisional(game: number, hours: number, peak: number, style: string): Promise<Result<{ score: number; type: "skilled" | "persistent" }>> {
  await me();
  if (!PLAYSTYLES.some((p) => p.id === style)) return { ok: false, error: "Pick a playstyle." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_provisional_placement", { game, hours, peak, style });
  const row = (data as { score: number; player_type: "skilled" | "persistent" }[] | null)?.[0];
  if (error || !row) {
    console.error("set_provisional_placement", error?.code, error?.message);
    return { ok: false, error: "Could not place you. Try again." };
  }
  return { ok: true, score: Number(row.score), type: row.player_type };
}

// --- 6. YOUR SQUAD -----------------------------------------------------------

export type Suggestion = { profile: ProfileLite; sharedGames: number; game: string | null; samePlatform: boolean; score: number | null; delta: number | null };

export async function getSuggestions(): Promise<Suggestion[]> {
  const uid = await me();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("suggest_follows", { target: uid, lim: 6 });
  if (error || !data) {
    if (error) console.error("suggest_follows", error.code, error.message);
    return [];
  }
  type Row = { profile_id: string; shared_games: number; shared_game_id: number | null; same_platform: boolean; score: number | null; delta: number | null };
  const rows = data as Row[];
  if (!rows.length) return [];
  const gameIds = [...new Set(rows.map((r) => r.shared_game_id).filter((g): g is number => g != null))];
  const [{ data: people }, { data: games }] = await Promise.all([
    supabase.from("profiles").select(PROFILE_LITE).in("id", rows.map((r) => r.profile_id)),
    gameIds.length ? supabase.from("games").select("id, name").in("id", gameIds) : Promise.resolve({ data: [] as { id: number; name: string }[] }),
  ]);
  const pmap = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const gmap = new Map((games ?? []).map((g) => [Number(g.id), g.name as string]));
  return rows
    .filter((r) => pmap.has(r.profile_id))
    .map((r) => ({
      profile: pmap.get(r.profile_id)!,
      sharedGames: r.shared_games,
      game: r.shared_game_id != null ? (gmap.get(Number(r.shared_game_id)) ?? null) : null,
      samePlatform: r.same_platform,
      score: r.score == null ? null : Number(r.score),
      delta: r.delta == null ? null : Number(r.delta),
    }));
}

export async function followMany(ids: string[]): Promise<Result> {
  const uid = await me();
  const list = [...new Set((ids ?? []).map(String).filter((id) => UUID_RE.test(id) && id !== uid))].slice(0, 12);
  const supabase = await createClient();
  if (list.length) {
    const { error } = await supabase
      .from("follows")
      .upsert(list.map((following_id) => ({ follower_id: uid, following_id })), { onConflict: "follower_id,following_id", ignoreDuplicates: true });
    if (error) {
      console.error("setup follows", error.code, error.message);
      return { ok: false, error: "Could not scout. Try again." };
    }
  }
  await mark("squad", "done");
  revalidatePath("/feed");
  return { ok: true };
}

// --- 7. CARD REVEAL ----------------------------------------------------------

export type WelcomeDrop = { id: number; name: string; rarity_id: "common" | "epic" | "legendary"; asset: Record<string, unknown>; newlyGranted: boolean } | null;

/** Marks the card revealed (ends the gate) and grants the one-time Welcome drop. Idempotent. */
export async function revealCard(): Promise<WelcomeDrop> {
  await me();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reveal_card");
  if (error) {
    console.error("reveal_card", error.code, error.message);
    return null;
  }
  const row = (data as { cosmetic_id: number | null; newly_granted: boolean }[] | null)?.[0];
  if (!row?.cosmetic_id) return null;
  const { data: c } = await supabase.from("cosmetics").select("id, name, rarity_id, asset").eq("id", row.cosmetic_id).maybeSingle();
  revalidatePath("/", "layout");
  return c ? { ...(c as Omit<NonNullable<WelcomeDrop>, "newlyGranted">), newlyGranted: row.newly_granted } : null;
}
