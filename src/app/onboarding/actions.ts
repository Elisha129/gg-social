"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getUserId } from "@/lib/supabase/server";

export type OnboardingInput = { platforms: string[]; games: number[]; follow: string[] };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireUser() {
  const id = await getUserId();
  if (!id) redirect("/login");
  return id;
}

async function done() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_onboarding");
  if (error) console.error("complete_onboarding", error.code, error.message);
  revalidatePath("/", "layout");
  redirect("/feed");
}

/** Save what the player picked, follow the chosen players, and never show onboarding again. */
export async function finishOnboarding(input: OnboardingInput) {
  const me = await requireUser();
  const supabase = await createClient();

  const pickedPlatforms = [...new Set((input.platforms ?? []).map(String))].slice(0, 20);
  const pickedGames = [...new Set((input.games ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 100);
  const follow = [...new Set((input.follow ?? []).map(String).filter((id) => UUID_RE.test(id) && id !== me))].slice(0, 50);

  // Only keep ids that exist (foreign keys would reject the whole insert otherwise).
  const [{ data: platforms }, { data: games }, { data: people }] = await Promise.all([
    pickedPlatforms.length ? supabase.from("platforms").select("id").in("id", pickedPlatforms) : Promise.resolve({ data: [] as { id: string }[] }),
    pickedGames.length ? supabase.from("games").select("id").in("id", pickedGames) : Promise.resolve({ data: [] as { id: number }[] }),
    follow.length ? supabase.from("profiles").select("id").in("id", follow) : Promise.resolve({ data: [] as { id: string }[] }),
  ]);

  if (platforms?.length) {
    await supabase
      .from("profile_platforms")
      .upsert(platforms.map((p) => ({ profile_id: me, platform_id: p.id })), { onConflict: "profile_id,platform_id", ignoreDuplicates: true });
  }
  if (games?.length) {
    await supabase
      .from("profile_games")
      .upsert(games.map((g) => ({ profile_id: me, game_id: g.id })), { onConflict: "profile_id,game_id", ignoreDuplicates: true });
  }
  if (people?.length) {
    const { error } = await supabase
      .from("follows")
      .upsert(people.map(({ id }) => ({ follower_id: me, following_id: id })), { onConflict: "follower_id,following_id", ignoreDuplicates: true });
    if (error) console.error("onboarding follows", error.code, error.message);
  }
  await done();
}

/** Skip: onboarding is shown once, so skipping also finishes it. */
export async function skipOnboarding() {
  await requireUser();
  await done();
}
