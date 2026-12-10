import { OFFICIAL_TOKEN } from "@/lib/official";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CARD_STEPS, DISMISS_DAYS, isSetupStep, type Progress } from "./setup";

/** Per-step progress computed from real data (SQL setup_progress, 0010). Empty if 0010 is missing. */
export async function getProgress(supabase: SupabaseClient): Promise<Progress> {
  const { data, error } = await supabase.rpc("setup_progress");
  if (error || !data) return [];
  return (data as Progress).filter((r) => isSetupStep(r.step));
}

/** Steps for "Finish your card": the 6 card steps not done, minus those dismissed in the last 7 days. */
export function finishCardState(progress: Progress) {
  const card = progress.filter((p) => (CARD_STEPS as readonly string[]).includes(p.step));
  const done = card.filter((p) => p.done).length;
  const cutoff = Date.now() - DISMISS_DAYS * 86_400_000;
  const missing = card.filter((p) => !p.done && !(p.dismissed_at && new Date(p.dismissed_at).getTime() > cutoff));
  return { done, total: CARD_STEPS.length, missing };
}

/** True when this player must go through /setup (new account, card not revealed yet). */
export async function needsSetup(supabase: SupabaseClient, me: string) {
  const { data, error } = await supabase.from("profile_setup").select("required, completed_at").eq("profile_id", me).maybeSingle();
  if (error || !data) return false;
  if (!(data.required && !data.completed_at)) return false;
  // The official GG account is the platform, not a player: it never goes through setup.
  const { data: who } = await supabase.from("profiles").select("username").eq("id", me).maybeSingle();
  return who?.username !== OFFICIAL_TOKEN;
}
