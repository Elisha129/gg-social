import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COSMETIC_COLUMNS, type Cosmetic, type Loadout } from "./cosmetics";

/** The equipped items of one player. Empty when the tables are missing. */
export async function getLoadout(supabase: SupabaseClient, profileId: string): Promise<Loadout> {
  const { data, error } = await supabase
    .from("profile_loadout")
    .select(`slot, cosmetics(${COSMETIC_COLUMNS})`)
    .eq("profile_id", profileId);
  if (error || !data) return {};
  const out: Loadout = {};
  for (const row of data as unknown as { slot: string; cosmetics: Cosmetic | null }[]) {
    if (row.cosmetics) out[row.cosmetics.slot] = row.cosmetics;
  }
  return out;
}

/** Number of drops the player has not opened yet (for the "New drop" pill). */
export async function countUnseenDrops(supabase: SupabaseClient, profileId: string) {
  const { count, error } = await supabase
    .from("player_cosmetics")
    .select("cosmetic_id", { count: "exact", head: true })
    .eq("profile_id", profileId)
    .eq("seen", false);
  return error ? 0 : (count ?? 0);
}
