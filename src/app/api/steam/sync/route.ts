import { revalidatePath } from "next/cache";
import { syncSteam } from "@/lib/steam";
import { cooldownLeft, fail, guard, json, withLock } from "../guard";

export const maxDuration = 60;

/** Re-sync the linked Steam account (at most once every 10 minutes). */
export async function POST() {
  const g = await guard();
  if ("error" in g) return g.error;
  const { me, admin } = g;
  try {
    const { data: profile } = await admin.from("profiles").select("steam_id64, steam_synced_at").eq("id", me).single();
    if (!profile?.steam_id64) return json({ error: "Link your Steam account first." }, 400);
    const wait = cooldownLeft(profile.steam_synced_at);
    if (wait > 0) return json({ error: `You can sync again in ${Math.ceil(wait / 60000)} min.` }, 429);
    const result = await withLock(me, () => syncSteam(admin, me, profile.steam_id64));
    await admin.from("profiles").update({ steam_synced_at: new Date().toISOString() }).eq("id", me);
    revalidatePath("/", "layout");
    return json({ ok: true, ...result });
  } catch (e) {
    return fail(e);
  }
}
