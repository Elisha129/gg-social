import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PROFILE_LITE } from "@/lib/data";
import { needsOnboarding } from "@/lib/onboarding";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { Game, Platform, ProfileLite } from "@/lib/types";
import { OnboardingFlow, type Suggestion } from "./OnboardingFlow";

export const metadata: Metadata = { title: "Welcome" };

/** First session after sign-up: platforms, games, players to follow. Shown once. */
export default async function OnboardingPage() {
  const me = await getUserId();
  if (!me) redirect("/login?next=/onboarding");
  const supabase = await createClient();
  if (!(await needsOnboarding(supabase, me))) redirect("/feed");

  const [{ data: profile }, platforms, games, myPlatforms, myGames, people, follows, theirGames, theirPlatforms] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", me).maybeSingle(),
    supabase.from("platforms").select("*").order("sort"),
    supabase.from("games").select("id, name, slug, steam_appid").order("name"),
    supabase.from("profile_platforms").select("platform_id").eq("profile_id", me),
    supabase.from("profile_games").select("game_id").eq("profile_id", me),
    supabase.from("profiles").select(PROFILE_LITE).neq("id", me).eq("status", "active").order("created_at", { ascending: false }).limit(200),
    supabase.from("follows").select("following_id").limit(5000),
    supabase.from("profile_games").select("profile_id, game_id").neq("profile_id", me).limit(5000),
    supabase.from("profile_platforms").select("profile_id, platform_id").neq("profile_id", me).limit(5000),
  ]);

  const followers = new Map<string, number>();
  for (const f of follows.data ?? []) followers.set(f.following_id, (followers.get(f.following_id) ?? 0) + 1);
  const gamesOf = new Map<string, number[]>();
  for (const g of theirGames.data ?? []) gamesOf.set(g.profile_id, [...(gamesOf.get(g.profile_id) ?? []), g.game_id]);
  const platformsOf = new Map<string, string[]>();
  for (const p of theirPlatforms.data ?? []) platformsOf.set(p.profile_id, [...(platformsOf.get(p.profile_id) ?? []), p.platform_id]);

  const suggestions: Suggestion[] = ((people.data ?? []) as ProfileLite[]).map((p) => ({
    profile: p,
    followers: followers.get(p.id) ?? 0,
    games: gamesOf.get(p.id) ?? [],
    platforms: platformsOf.get(p.id) ?? [],
  }));

  return (
    <OnboardingFlow
      name={(profile?.display_name ?? "player").split(" ")[0]}
      platforms={(platforms.data ?? []) as Platform[]}
      games={(games.data ?? []) as Game[]}
      initialPlatforms={(myPlatforms.data ?? []).map((p) => p.platform_id as string)}
      initialGames={(myGames.data ?? []).map((g) => g.game_id as number)}
      suggestions={suggestions}
    />
  );
}
