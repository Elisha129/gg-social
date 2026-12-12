"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { parseStream } from "@/lib/onair";
import { safeNextPath } from "@/lib/safe-next";
import { AGE_BLOCK_COOKIE, TERMS_VERSION } from "@/lib/setup";
import { createClient, getUserId } from "@/lib/supabase/server";
import { COUNTRY_CODES } from "@/lib/countries";
import { explain, type Fix } from "@/lib/errors";

export type FormState = { ok?: boolean; error?: string; message?: string; fix?: Fix };

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const OFFICIAL_TOKEN = "gg";

async function requireUser() {
  const id = await getUserId();
  if (!id) redirect("/login");
  return id;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// --- Auth -------------------------------------------------------------------

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: "Wrong email or password." };
  redirect(safeNextPath(form.get("next")));
}

/** Age from birth month + year, counting the birthday as the last day of that month (the safe side). */
function ageFrom(year: number, month: number) {
  const now = new Date();
  let age = now.getFullYear() - year;
  const birthdayPassed = now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= new Date(year, month, 0).getDate());
  if (!birthdayPassed) age--;
  return age;
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  const display = String(form.get("display_name") ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
  const token = String(form.get("g_token") ?? "").trim().toLowerCase();
  const country = String(form.get("country") ?? "").trim().toUpperCase();
  const password = String(form.get("password") ?? "");
  const month = Number(form.get("birth_month"));
  const year = Number(form.get("birth_year"));
  const accepted = form.get("accept") === "on";

  const jar = await cookies();
  if (jar.get(AGE_BLOCK_COOKIE)) return { error: "under_13" };
  if (!display) return { error: "Enter a display name." };
  if (!USERNAME_RE.test(token)) return { error: "G TOKEN: 3 to 20 characters, lowercase letters, numbers or _." };
  if (!COUNTRY_CODES.has(country)) return { error: "Pick your country." };
  if (!email) return { error: "Enter your email." };
  if (password.length < 8) return { error: "Password needs at least 8 characters." };
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1900 || year > new Date().getFullYear())
    return { error: "Pick your birth month and year." };
  if (ageFrom(year, month) < 13) {
    // Nothing is stored about the visitor: only this flag, for one day.
    jar.set(AGE_BLOCK_COOKIE, "1", { maxAge: 86_400, httpOnly: true, sameSite: "lax", path: "/" });
    return { error: "under_13" };
  }
  if (!accepted) return { error: "Accept the Terms and Community Guidelines to continue." };

  const supabase = await createClient();
  // G TOKEN free? If this check fails, the database still refuses a taken or reserved token (neutral fallback).
  const { data: status, error: statusError } = await supabase.rpc("g_token_signup_status", { name: token });
  if (statusError) console.error("g_token_signup_status", statusError.code, statusError.message);
  else if (status === "taken") return { error: "That G TOKEN is taken. Try another." };
  else if (status !== "ok") return { error: "That G TOKEN is not available. Try another." };

  // The site's own address from env; the Origin header is only a fallback for local dev.
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || ((await headers()).get("origin") ?? "");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Birth month/year + terms go to profile_private (0010 handle_new_user), never to the public profile.
      // display_name + username go to the public profile, country to profile_private (0017 handle_new_user).
      data: { birth_year: year, birth_month: month, terms_version: TERMS_VERSION, display_name: display, username: token, country },
      emailRedirectTo: `${origin}/auth/confirm?next=/setup`,
    },
  });
  if (error) {
    // Raw auth errors ("User already registered") would tell anyone which emails have accounts.
    console.error("signUp", error.code, error.message);
    if (error.code === "weak_password") return { error: "Pick a stronger password." };
    return { error: "Could not sign up. Check your details or try again later." };
  }
  if (!data.session) return { ok: true, message: "Check your inbox and click the link to confirm your email." };
  // Signed in right away: claim the G TOKEN properly (sets token_claimed_at and ticks "Claim your tag").
  const { error: claimError } = await supabase.rpc("claim_g_token", { token, display });
  if (claimError) console.error("claim_g_token at signup", claimError.code, claimError.message);
  redirect("/setup");
}

// --- Password reset ---------------------------------------------------------

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  if (!email.includes("@")) return { error: "Enter the email you signed up with." };
  const supabase = await createClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || ((await headers()).get("origin") ?? "");
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/confirm?next=/auth/new-password` });
  // Same answer whether or not the email has an account.
  if (error) console.error("resetPasswordForEmail", error.code, error.message);
  return { ok: true, message: "If that email has a GG account, a reset link is on its way. It works once, on this device." };
}

export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  const again = String(form.get("confirm") ?? "");
  if (password.length < 8) return { error: "Password needs at least 8 characters." };
  if (password !== again) return { error: "The two passwords don't match." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "This reset link has expired. Ask for a new one." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    console.error("updateUser password", error.code, error.message);
    if (error.code === "same_password") return { error: "That's your current password. Pick a new one." };
    if (error.code === "weak_password") return { error: "Pick a stronger password." };
    return { error: "Could not change the password. Try again." };
  }
  redirect("/feed");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

// --- Posts ------------------------------------------------------------------

export async function createPost(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const body = String(form.get("body") ?? "").trim();
  const gameId = Number(form.get("game_id")) || null;
  if (!body) return { error: "Write something first." };
  if (body.length > 1000) return { error: "Max 1,000 characters." };

  const supabase = await createClient();
  const { error } = await supabase.from("posts").insert({ author_id: me, body, game_id: gameId });
  if (error) {
    console.error("createPost", error.code, error.message);
    return explain(error, "post");
  }
  revalidatePath("/feed");
  return { ok: true };
}

export async function deletePost(postId: number): Promise<FormState> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("posts").delete().eq("id", postId);
  if (error) return { error: "Could not delete. Try again." };
  revalidatePath("/feed");
  revalidatePath(`/post/${postId}`);
  return { ok: true };
}

export async function toggleLike(postId: number, like: boolean) {
  const me = await requireUser();
  const supabase = await createClient();
  if (like) await supabase.from("post_likes").upsert({ post_id: postId, profile_id: me }, { ignoreDuplicates: true });
  else await supabase.from("post_likes").delete().eq("post_id", postId).eq("profile_id", me);
  revalidatePath("/feed");
  revalidatePath(`/post/${postId}`);
}

export async function addComment(postId: number, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const body = String(form.get("body") ?? "").trim();
  if (!body) return { error: "Write a comment first." };
  if (body.length > 500) return { error: "Max 500 characters." };
  const supabase = await createClient();
  const { error } = await supabase.from("comments").insert({ post_id: postId, author_id: me, body });
  if (error) return explain(error, "send your reply");
  revalidatePath(`/post/${postId}`);
  return { ok: true };
}

export async function deleteComment(commentId: number, postId: number): Promise<FormState> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("comments").delete().eq("id", commentId);
  if (error) return { error: "Could not delete. Try again." };
  revalidatePath(`/post/${postId}`);
  return { ok: true };
}

// --- Follows ----------------------------------------------------------------

export async function toggleFollow(targetId: string, follow: boolean) {
  const me = await requireUser();
  if (me === targetId) return;
  const supabase = await createClient();
  if (follow) await supabase.from("follows").upsert({ follower_id: me, following_id: targetId }, { ignoreDuplicates: true });
  else await supabase.from("follows").delete().eq("follower_id", me).eq("following_id", targetId);
  revalidatePath("/u/[username]", "page");
  revalidatePath("/feed");
}

// --- Allies -----------------------------------------------------------------

export type AllyState = "none" | "sent" | "received" | "allies";

/** One button drives the whole bond: ask, cancel, accept, or end it. */
export async function allyAction(targetId: string, from: AllyState): Promise<AllyState> {
  const me = await requireUser();
  if (me === targetId || !UUID_RE.test(targetId)) return from;
  const supabase = await createClient();
  let next: AllyState = from;
  if (from === "none") {
    const { error } = await supabase.from("allies").insert({ requester_id: me, addressee_id: targetId });
    next = error ? "none" : "sent";
  } else if (from === "received") {
    const { error } = await supabase.from("allies").update({ status: "accepted" }).eq("requester_id", targetId).eq("addressee_id", me);
    next = error ? "received" : "allies";
  } else {
    await supabase.from("allies").delete().or(`and(requester_id.eq.${me},addressee_id.eq.${targetId}),and(requester_id.eq.${targetId},addressee_id.eq.${me})`);
    next = "none";
  }
  revalidatePath("/u/[username]", "page");
  revalidatePath("/pings");
  return next;
}

export async function declineAlly(form: FormData) {
  const me = await requireUser();
  const supabase = await createClient();
  const from = String(form.get("from"));
  if (!UUID_RE.test(from)) return;
  await supabase.from("allies").delete().eq("requester_id", from).eq("addressee_id", me);
  revalidatePath("/pings");
}

export async function acceptAlly(form: FormData) {
  const me = await requireUser();
  const supabase = await createClient();
  await supabase.from("allies").update({ status: "accepted" }).eq("requester_id", String(form.get("from"))).eq("addressee_id", me);
  revalidatePath("/pings");
}

// --- ON AIR -----------------------------------------------------------------

export async function goOnAir(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const url = String(form.get("url") ?? "").trim();
  const title = String(form.get("title") ?? "").trim().slice(0, 80) || null;
  const stream = parseStream(url);
  if (!stream) return { error: "Paste a Twitch, YouTube or Kick link." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ on_air_url: stream.url, on_air_title: title, on_air_since: new Date().toISOString() })
    .eq("id", me);
  if (error) {
    console.error("goOnAir", error.code, error.message);
    return explain(error, "go on air");
  }
  revalidatePath("/onair");
  revalidatePath("/feed");
  revalidatePath("/u/[username]", "page");
  return { ok: true, message: "You are ON AIR." };
}

export async function goOffAir() {
  const me = await requireUser();
  const supabase = await createClient();
  await supabase.from("profiles").update({ on_air_since: null }).eq("id", me);
  revalidatePath("/onair");
  revalidatePath("/feed");
  revalidatePath("/u/[username]", "page");
}

// --- Profile ----------------------------------------------------------------

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const supabase = await createClient();

  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const displayName = String(form.get("display_name") ?? "").trim().slice(0, 40);
  const bio = String(form.get("bio") ?? "").trim().slice(0, 280) || null;
  // "gg" is the official account's token. The database refuses it for anyone else (reserved).
  if (!USERNAME_RE.test(username) && username !== OFFICIAL_TOKEN)
    return { error: "G Token: 3 to 20 characters, lowercase letters, numbers or _." };
  if (!displayName) return { error: "Pick a display name." };

  const gpMode = String(form.get("gp_feed_mode") ?? "my_games");
  const update: Record<string, string | null> = {
    username,
    display_name: displayName,
    bio,
    gp_feed_mode: ["my_games", "picked", "all"].includes(gpMode) ? gpMode : "my_games",
  };

  const avatar = form.get("avatar");
  if (avatar instanceof File && avatar.size > 0) {
    if (avatar.size > 2 * 1024 * 1024) return { error: "Avatar must be under 2 MB." };
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(avatar.type))
      return { error: "Avatar must be PNG, JPG, WEBP or GIF." };
    const ext = avatar.type.split("/")[1];
    const path = `${me}/avatar-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, avatar, { contentType: avatar.type });
    if (error) {
      console.error("avatar upload", error.message);
      return { error: "Avatar upload failed." };
    }
    update.avatar_url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  }

  const { error } = await supabase.from("profiles").update(update).eq("id", me);
  if (error) {
    if (error.code === "23505") return { error: "That G TOKEN is taken." };
    if (error.hint === "username_cooldown") return { error: error.message };
    if (error.hint?.startsWith("token_")) return { error: "That G TOKEN is not available. Try another." };
    return explain(error, "save");
  }

  // Platforms: checkbox "platform" + text "handle_<id>"
  const platforms = form.getAll("platform").map(String);
  await supabase.from("profile_platforms").delete().eq("profile_id", me);
  if (platforms.length) {
    await supabase.from("profile_platforms").insert(
      platforms.map((p) => ({
        profile_id: me,
        platform_id: p,
        handle: String(form.get(`handle_${p}`) ?? "").trim().slice(0, 60) || null,
      })),
    );
  }

  // Favourite games: up to 5
  const games = form.getAll("game").map(Number).filter(Boolean).slice(0, 5);
  await supabase.from("profile_favorite_games").delete().eq("profile_id", me);
  if (games.length) {
    await supabase
      .from("profile_favorite_games")
      .insert(games.map((g, i) => ({ profile_id: me, game_id: g, position: i })));
  }

  // Games I play (no limit) and GP feed picks
  await replaceGames(supabase, "profile_games", me, form.getAll("plays"));
  await replaceGames(supabase, "gp_feed_games", me, form.getAll("gp_game"));

  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

async function replaceGames(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: "profile_games" | "gp_feed_games",
  me: string,
  values: FormDataEntryValue[],
) {
  const ids = [...new Set(values.map(Number).filter(Boolean))];
  // Keep the player's Rotation order (0018 position) for games that stay on the shelf.
  const { data: before } = table === "profile_games" ? await supabase.from(table).select("*").eq("profile_id", me) : { data: null };
  const posOf = new Map(((before ?? []) as { game_id: number; position?: number }[]).map((r) => [r.game_id, r.position]));
  await supabase.from(table).delete().eq("profile_id", me);
  if (ids.length)
    await supabase.from(table).insert(
      ids.map((game_id) => (posOf.get(game_id) ? { profile_id: me, game_id, position: posOf.get(game_id) } : { profile_id: me, game_id })),
    );
}

/** Live G TOKEN check on the sign-up form (no account yet). */
export async function checkSignupToken(raw: string): Promise<"ok" | "taken" | "reserved" | "blocked" | "invalid"> {
  const token = String(raw ?? "").trim().toLowerCase();
  if (!USERNAME_RE.test(token)) return "invalid";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("g_token_signup_status", { name: token });
  if (error) return "ok"; // don't block typing on a network blip; signUp checks again
  return data as "ok" | "taken" | "reserved" | "blocked" | "invalid";
}
