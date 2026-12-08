import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { needsOnboarding } from "@/lib/onboarding";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { Game, Platform, Profile } from "@/lib/types";
import { ProfileForm } from "./ProfileForm";
import { ProRequest, type ProRequestInfo } from "./ProRequest";
import { SteamLink } from "./SteamLink";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await getUserId();
  if (!me) redirect("/login");
  const supabase = await createClient();
  // Sign-up and the email confirm link land here: first-timers go to onboarding.
  if (await needsOnboarding(supabase, me)) redirect("/onboarding");

  const [profile, platforms, games, myPlatforms, myGames, played, gpGames, nextChange] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", me).single<Profile>(),
    supabase.from("platforms").select("*").order("sort"),
    supabase.from("games").select("id, name, slug, steam_appid").order("name"),
    supabase.from("profile_platforms").select("platform_id, handle").eq("profile_id", me),
    supabase.from("profile_favorite_games").select("game_id").eq("profile_id", me).order("position"),
    supabase.from("profile_games").select("game_id").eq("profile_id", me),
    supabase.from("gp_feed_games").select("game_id").eq("profile_id", me),
    supabase.from("profiles").select("next:username_next_change").eq("id", me).single(),
  ]);
  if (!profile.data) redirect("/login");
  const { data: proReq } = await supabase
    .from("verification_requests")
    .select("status, created_at, decided_at")
    .eq("profile_id", me)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-4xl font-black italic">Your player card</h1>
      <ProfileForm
        profile={profile.data}
        platforms={(platforms.data ?? []) as Platform[]}
        games={(games.data ?? []) as Game[]}
        myPlatforms={Object.fromEntries((myPlatforms.data ?? []).map((p) => [p.platform_id, p.handle ?? ""]))}
        myGames={(myGames.data ?? []).map((g) => g.game_id as number)}
        played={(played.data ?? []).map((g) => g.game_id as number)}
        gpGames={(gpGames.data ?? []).map((g) => g.game_id as number)}
        usernameNextChange={(nextChange.data as { next: string } | null)?.next ?? null}
      />
      <ProRequest isPro={profile.data.is_verified} last={(proReq ?? null) as ProRequestInfo} />
      <SteamLink steamId={profile.data.steam_id64} syncedAt={(profile.data as { steam_synced_at?: string | null }).steam_synced_at ?? null} />
    </div>
  );
}
