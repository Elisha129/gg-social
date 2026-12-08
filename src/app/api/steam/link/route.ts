import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { resolveSteamId, syncSteam } from "@/lib/steam";
import { cooldownLeft, fail, guard, json, withLock } from "../guard";

export const maxDuration = 60;

/** Link a Steam account (ID64, profile link or custom URL name) and run the first sync. */
export async function POST(request: NextRequest) {
  const g = await guard();
  if ("error" in g) return g.error;
  const { me, admin } = g;

  let input = "";
  try {
    const body = (await request.json()) as { steam?: unknown };
    input = typeof body.steam === "string" ? body.steam.slice(0, 200) : "";
  } catch {
    return json({ error: "Bad request." }, 400);
  }

  try {
    const { data: profile } = await admin.from("profiles").select("steam_id64, steam_synced_at").eq("id", me).single();
    const wait = cooldownLeft(profile?.steam_synced_at ?? null);
    if (wait > 0) return json({ error: `You can sync again in ${Math.ceil(wait / 60000)} min.` }, 429);

    const steamId = await resolveSteamId(input);
    if (profile?.steam_id64 && profile.steam_id64 !== steamId) {
      // Switching accounts: drop the old account's data first.
      await admin.from("player_achievements").delete().eq("profile_id", me);
      await admin.from("player_games").delete().eq("profile_id", me).eq("source", "steam");
    }
    const { error } = await admin
      .from("profiles")
      .update({ steam_id64: steamId, steam_linked_at: new Date().toISOString() })
      .eq("id", me);
    if (error) {
      if (error.code === "23505") return json({ error: "This Steam account is already linked to another GG player." }, 409);
      return json({ error: "Could not save the link. Try again." }, 500);
    }

    const result = await withLock(me, () => syncSteam(admin, me, steamId));
    await admin.from("profiles").update({ steam_synced_at: new Date().toISOString() }).eq("id", me);
    revalidatePath("/", "layout");
    return json({ ok: true, steamId, ...result });
  } catch (e) {
    return fail(e);
  }
}

/** Unlink Steam and delete every Steam row we stored for this player. */
export async function DELETE() {
  const g = await guard(false);
  if ("error" in g) return g.error;
  const { me, admin } = g;
  await admin.from("player_achievements").delete().eq("profile_id", me);
  await admin.from("player_games").delete().eq("profile_id", me).eq("source", "steam");
  await admin.from("skill_scores").delete().eq("profile_id", me);
  const { error } = await admin.from("profiles").update({ steam_id64: null, steam_linked_at: null }).eq("id", me);
  if (error) return json({ error: "Could not unlink. Try again." }, 500);
  await admin.rpc("refresh_skill_scores");
  revalidatePath("/", "layout");
  return json({ ok: true });
}
