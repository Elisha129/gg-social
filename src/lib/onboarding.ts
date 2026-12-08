import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * True only for a player who has not finished or skipped onboarding yet.
 * False when the column is missing (migration 0006 not applied), so nothing breaks.
 */
export async function needsOnboarding(supabase: SupabaseClient, profileId: string) {
  const { data, error } = await supabase.from("profiles").select("onboarded_at").eq("id", profileId).maybeSingle();
  if (error || !data) return false;
  return data.onboarded_at == null;
}
