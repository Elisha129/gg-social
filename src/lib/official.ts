import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The official GG platform account. Its G TOKEN is "gg" (2 letters, reserved; migration 0013).
 * It is not a player: no GG score, no rank, never in leaderboards, rivals, teammates or experts.
 */
export const OFFICIAL_TOKEN = "gg";

export const isOfficial = (p: { username?: string | null } | null | undefined) => p?.username === OFFICIAL_TOKEN;

/** The official account's profile id (once per request), or null while it does not exist. */
export const getOfficialId = cache(async (supabase: SupabaseClient): Promise<string | null> => {
  const { data } = await supabase.from("profiles").select("id").eq("username", OFFICIAL_TOKEN).maybeSingle();
  return (data?.id as string | undefined) ?? null;
});
