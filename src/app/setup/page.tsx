import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { COSMETIC_COLUMNS, type Cosmetic } from "@/lib/cosmetics";
import { safeNextPath } from "@/lib/safe-next";
import { isSetupStep, SETUP_STEPS, type SetupStep } from "@/lib/setup";
import { getProgress } from "@/lib/setup-server";
import { OFFICIAL_TOKEN } from "@/lib/official";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { Game, Platform } from "@/lib/types";
import Link from "next/link";
import { HideChrome } from "@/components/HideChrome";
import { SetupFlow, type SetupInit } from "./SetupFlow";

export const metadata: Metadata = { title: "Player setup" };

/** A G TOKEN suggestion from the email name, shown only to the player (never stored unless they claim it). */
function suggestToken(email: string | undefined) {
  const base = (email ?? "").split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);
  return base.length >= 3 ? base : "";
}

/**
 * Player Setup (UX uplift P1): 7 steps, live holo card, every step skippable, step 7 always runs.
 * New players are sent here by AccountGate; existing players deep-link here from "Finish your card".
 */
export default async function SetupPage({ searchParams }: PageProps<"/setup">) {
  const sp = await searchParams;
  const me = await getUserId();
  if (!me) redirect("/login?next=/setup");
  const supabase = await createClient();

  const [{ data: claims }, profileQ, setupQ, privQ, platforms, games, myPlatforms, myGames, progress, overall, prov, loadout] = await Promise.all([
    supabase.auth.getClaims(),
    supabase
      .from("profiles")
      .select("username, display_name, avatar_url, main_game_id, created_at, token_claimed_at, steam_id64, genres, next:username_next_change")
      .eq("id", me)
      .single(),
    supabase.from("profile_setup").select("required, completed_at").eq("profile_id", me).maybeSingle(),
    supabase.from("profile_private").select("birth_year, terms_accepted_at, weekly_hours_band, years_playing_band").eq("profile_id", me).maybeSingle(),
    supabase.from("platforms").select("*").order("sort"),
    supabase.from("games").select("id, name, slug, steam_appid, cover_url, game_platforms(platform_id)").order("name"),
    supabase.from("profile_platforms").select("platform_id").eq("profile_id", me),
    supabase.from("profile_games").select("game_id").eq("profile_id", me),
    getProgress(supabase),
    supabase.from("skill_scores").select("score, percentile, player_type").eq("profile_id", me).is("game_id", null).eq("model_version", "v1").maybeSingle(),
    supabase.from("provisional_scores").select("score, player_type").eq("profile_id", me).order("score", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("profile_loadout").select(`slot, cosmetics(${COSMETIC_COLUMNS})`).eq("profile_id", me).eq("slot", "frame").maybeSingle(),
  ]);
  const p = profileQ.data as {
    username: string;
    display_name: string;
    avatar_url: string | null;
    main_game_id: number | null;
    created_at: string;
    token_claimed_at: string | null;
    steam_id64: string | null;
    genres: string[] | null;
    next: string | null;
  } | null;
  // The official GG account is the platform, not a player: no card setup.
  if (p?.username === OFFICIAL_TOKEN) redirect(`/u/${OFFICIAL_TOKEN}`);
  if (!p) {
    // Never send a signed-in player to the login page from here: it looks like a logout.
    // Show what failed instead (also lands in the server logs).
    console.error("setup: profile query failed", profileQ.error?.code, profileQ.error?.message);
    return <SetupUnavailable code={profileQ.error?.code ?? "no_profile"} next={safeNextPath(sp.next, "/feed")} />;
  }

  const required = Boolean(setupQ.data?.required && !setupQ.data?.completed_at);
  const next = safeNextPath(sp.next, "/feed");
  const wanted = typeof sp.step === "string" && isSetupStep(sp.step) ? (sp.step as SetupStep) : null;
  // First step that is neither done nor skipped; the reveal when everything is handled.
  const firstOpen = progress.find((r) => !r.done && !r.skipped_at && r.step !== "card_revealed")?.step ?? "card_revealed";
  const start: SetupStep = wanted ?? (progress.length ? firstOpen : SETUP_STEPS[0]);

  const rank: SetupInit["rank"] = overall.data
    ? { kind: "score", score: Number(overall.data.score), percentile: overall.data.percentile == null ? null : Number(overall.data.percentile), type: overall.data.player_type, provisional: false }
    : prov.data
      ? { kind: "score", score: Number(prov.data.score), percentile: null, type: prov.data.player_type, provisional: true }
      : null;

  const free = new Date(p.created_at);
  free.setMonth(free.getMonth() + 3);

  const init: SetupInit = {
    id: me,
    required,
    houseRules: required && start === "identity" && !progress.some((r) => r.done || r.skipped_at),
    needsAge: required && !privQ.data?.birth_year,
    start,
    next: next.startsWith("/setup") ? "/feed" : next,
    token: p.username,
    tokenClaimed: p.token_claimed_at != null,
    // Suggest only on the claim step itself: anywhere else the card must show the real (neutral) token,
    // e.g. after "Skip" on step 1 and on the reveal, which re-renders this page.
    // A G TOKEN picked at sign-up is kept; only the neutral "player123456" gets an email suggestion.
    tokenSuggestion: p.token_claimed_at || start !== "identity" || !/^player\d+$/.test(p.username) ? "" : suggestToken(claims?.claims?.email as string | undefined),
    nextChange: p.next,
    freeClaimUntil: free.toISOString(),
    display: p.display_name,
    avatar: p.avatar_url,
    platforms: (platforms.data ?? []) as Platform[],
    games: ((games.data ?? []) as unknown as (Game & { game_platforms?: { platform_id: string }[] })[]).map(({ game_platforms, ...g }) => ({
      ...g,
      platforms: (game_platforms ?? []).map((r) => r.platform_id),
    })),
    myPlatforms: (myPlatforms.data ?? []).map((r) => r.platform_id as string),
    myGames: (myGames.data ?? []).map((r) => Number(r.game_id)),
    main: p.main_game_id == null ? null : Number(p.main_game_id),
    steamLinked: p.steam_id64 != null,
    rank,
    habits: {
      weekly: (privQ.data?.weekly_hours_band as number | null | undefined) ?? null,
      years: (privQ.data?.years_playing_band as number | null | undefined) ?? null,
      genres: p.genres ?? [],
    },
    frame: ((loadout.data as unknown as { cosmetics: Cosmetic | null } | null)?.cosmetics ?? null),
  };

  return (
    <>
      <HideChrome />
      <SetupFlow init={init} />
    </>
  );
}

function SetupUnavailable({ code, next }: { code: string; next: string }) {
  return (
    <section role="alert" className="glass mx-auto mt-10 max-w-lg rounded-[28px] p-8">
      <p className="font-mono text-xs font-bold tracking-[0.2em] text-cyan uppercase">Player setup</p>
      <h1 className="type-poster mt-3 text-5xl">Card didn&apos;t load.</h1>
      <p className="mt-4 text-frost/90">
        You&apos;re still logged in. We couldn&apos;t read your player card just now, so nothing was changed.
      </p>
      <p className="mt-2 font-mono text-xs text-muted">Error: {code}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={next} className="btn-ghost flex-1">Go back</Link>
        <Link href="/settings" className="btn-primary flex-1">Open settings</Link>
      </div>
    </section>
  );
}
