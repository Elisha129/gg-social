/** Drops and cosmetics: shared types and constants (client and server). */

export type Slot = "frame" | "background" | "name_color" | "badge" | "effect";
export type RarityId = "common" | "epic" | "legendary";

/**
 * Rarity display names. PLACEHOLDERS: the final brand-tied names are pending a
 * founder decision (pm-drops-cosmetics). Rename here only; the UI reads this constant.
 */
export const RARITY_NAMES: Record<RarityId, string> = {
  common: "Common",
  epic: "Epic",
  legendary: "Legendary",
};

/** Drop odds in percent (mirrors public.rarities.weight). */
export const RARITY_ODDS: Record<RarityId, number> = { common: 80, epic: 19, legendary: 1 };

export const RARITY_ORDER: RarityId[] = ["legendary", "epic", "common"];

/** Accent per rarity: Common = steel, Epic = violet, Legendary = holo. */
export const RARITY_COLOR: Record<RarityId, string> = {
  common: "#A7A1C7",
  epic: "#B07BFF",
  legendary: "#FF2E88",
};

export const SLOTS: { id: Slot; label: string; hint: string }[] = [
  { id: "frame", label: "Frame", hint: "Around your avatar" },
  { id: "background", label: "Background", hint: "Behind your profile and card" },
  { id: "name_color", label: "Name colour", hint: "Your display name" },
  { id: "badge", label: "Badge", hint: "Next to your name" },
  { id: "effect", label: "Effect", hint: "Moves over your banner and card" },
];

export type CosmeticAsset = {
  color?: string;
  holo?: boolean;
  animated?: boolean;
  from?: string;
  to?: string;
  pattern?: "grid" | "scan" | "corridor" | "holo";
  glyph?: string;
  effect?: string;
};

export type Cosmetic = {
  id: number;
  slot: Slot;
  name: string;
  rarity_id: RarityId;
  asset: CosmeticAsset;
};

/** What a player has equipped, one item per slot. */
export type Loadout = Partial<Record<Slot, Cosmetic>>;

export const COSMETIC_COLUMNS = "id, slot, name, rarity_id, asset";

export function isRarity(v: unknown): v is RarityId {
  return v === "common" || v === "epic" || v === "legendary";
}
