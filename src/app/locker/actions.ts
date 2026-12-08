"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Slot } from "@/lib/cosmetics";
import { createClient, getUserId } from "@/lib/supabase/server";

const SLOTS: Slot[] = ["frame", "background", "name_color", "badge", "effect"];

async function requireUser() {
  const id = await getUserId();
  if (!id) redirect("/login");
  return id;
}

function refreshViews() {
  revalidatePath("/locker");
  revalidatePath("/u/[username]", "page");
  revalidatePath("/feed");
}

/** Equip an owned item into its slot (replaces what was there). RLS checks ownership too. */
export async function equipCosmetic(cosmeticId: number) {
  const me = await requireUser();
  if (!Number.isInteger(cosmeticId) || cosmeticId <= 0) return { error: "Unknown item." };
  const supabase = await createClient();
  const { data: owned } = await supabase
    .from("player_cosmetics")
    .select("cosmetics(slot)")
    .eq("profile_id", me)
    .eq("cosmetic_id", cosmeticId)
    .maybeSingle();
  const slot = (owned as unknown as { cosmetics: { slot: Slot } | null } | null)?.cosmetics?.slot;
  if (!slot) return { error: "You don't own this item yet." };
  const { error } = await supabase
    .from("profile_loadout")
    .upsert({ profile_id: me, slot, cosmetic_id: cosmeticId }, { onConflict: "profile_id,slot" });
  if (error) {
    console.error("equipCosmetic", error.code, error.message);
    return { error: "Could not equip. Try again." };
  }
  refreshViews();
  return { ok: true };
}

/** Empty one slot of the loadout. */
export async function unequipSlot(slot: Slot) {
  const me = await requireUser();
  if (!SLOTS.includes(slot)) return { error: "Unknown slot." };
  const supabase = await createClient();
  await supabase.from("profile_loadout").delete().eq("profile_id", me).eq("slot", slot);
  refreshViews();
  return { ok: true };
}

/** After the reveal: every new drop is now seen. */
export async function markDropsSeen() {
  const me = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_drops_seen");
  if (error) await supabase.from("player_cosmetics").update({ seen: true }).eq("profile_id", me).eq("seen", false);
  revalidatePath("/", "layout");
}
