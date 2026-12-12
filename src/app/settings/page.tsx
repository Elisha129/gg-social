import { signOut } from "@/app/actions";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageTitle } from "@/components/PageTitle";
import { getDropProgress, getScores, scoreOrProvisional } from "@/lib/data";
import { getLoadout } from "@/lib/loadout";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { Game, Platform, Profile, ProfileLite } from "@/lib/types";
import { ProfileForm } from "./ProfileForm";
import { ProRequest, type ProRequestInfo } from "./ProRequest";
import { SteamLink } from "./SteamLink";
import { AccountSettings } from "./AccountSettings";
import { PROFILE_LITE } from "@/lib/data";
import { SettingsSearch } from "@/components/ux/SettingsSearch";

export const metadata: Metadata = { title: "Edit card" };

export default async function SettingsPage() {
  const me = await getUserId();
  if (!me) redirect("/login");
  const supabase = await createClient();

  const [profile, platforms, games, myPlatforms, myGames, played, gpGames, nextChange, scores, drop, loadout] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", me).single<Profile>(),
    supabase.from("platforms").select("*").order("sort"),
    supabase.from("games").select("id, name, slug, steam_appid").order("name"),
    supabase.from("profile_platforms").select("platform_id, handle").eq("profile_id", me),
    supabase.from("profile_favorite_games").select("game_id").eq("profile_id", me).order("position"),
    supabase.from("profile_games").select("game_id").eq("profile_id", me),
    supabase.from("gp_feed_games").select("game_id").eq("profile_id", me),
    supabase.from("profiles").select("next:username_next_change").eq("id", me).single(),
    getScores(supabase),
    getDropProgress(supabase, me),
    getLoadout(supabase, me),
  ]);
  const score = await scoreOrProvisional(supabase, scores, me);
  const rank = [...scores.entries()].sort((a, b) => b[1].score - a[1].score).findIndex(([id]) => id === me) + 1 || null;
  if (!profile.data) redirect("/login");
  // Account section: sign-in email and blocked players (0014).
  const [{ data: authUser }, { data: blockRows }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("user_blocks").select("blocked_id").eq("blocker_id", me).order("created_at", { ascending: false }),
  ]);
  const blockedIds = (blockRows ?? []).map((r) => r.blocked_id as string);
  const { data: blockedProfiles } = blockedIds.length ? await supabase.from("profiles").select(PROFILE_LITE).in("id", blockedIds) : { data: [] };
  const { data: proReq } = await supabase
    .from("verification_requests")
    .select("status, created_at, decided_at")
    .eq("profile_id", me)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle eyebrow="Settings · your player card" accent="card.">
        Edit
      </PageTitle>
      <SettingsSearch />
      <div data-settings-root>
      <ProfileForm
        profile={profile.data}
        platforms={(platforms.data ?? []) as Platform[]}
        games={(games.data ?? []) as Game[]}
        myPlatforms={Object.fromEntries((myPlatforms.data ?? []).map((p) => [p.platform_id, p.handle ?? ""]))}
        myGames={(myGames.data ?? []).map((g) => g.game_id as number)}
        played={(played.data ?? []).map((g) => g.game_id as number)}
        gpGames={(gpGames.data ?? []).map((g) => g.game_id as number)}
        usernameNextChange={(nextChange.data as { next: string } | null)?.next ?? null}
        tokenClaimed={(profile.data as { token_claimed_at?: string | null }).token_claimed_at != null}
        card={{ score: score?.score ?? null, percentile: score?.percentile ?? null, rank, type: score?.player_type ?? null, gg: drop.total, loadout, provisional: score?.provisional }}
      >
        <SteamLink steamId={profile.data.steam_id64} syncedAt={(profile.data as { steam_synced_at?: string | null }).steam_synced_at ?? null} />
        <ProRequest isPro={profile.data.is_verified} last={(proReq ?? null) as ProRequestInfo} />
      </ProfileForm>
      <AccountSettings email={authUser.user?.email ?? ""} username={profile.data.username} blocked={(blockedProfiles ?? []) as ProfileLite[]} />
      <section aria-labelledby="logout-h" data-keywords="sign out exit" className="glass mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[24px] p-5">
        <div>
          <h2 id="logout-h" className="font-display text-xl font-black uppercase" style={{ fontStretch: "80%" }}>
            Log out
          </h2>
          <p className="text-sm text-muted">Log out of GG on this device.</p>
        </div>
        <form action={signOut}>
          <button className="btn-ghost min-h-11 px-6">Log out</button>
        </form>
      </section>
      </div>
    </div>
  );
}
