import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * @deprecated since 0010 (Player Setup). The setup gate now lives in AccountGate (one place, every
 * app path) and /onboarding redirects to /setup. Kept as a no-op so pages that still call it
 * (settings) do not redirect new players away from settings, which stays open during setup.
 */
export async function needsOnboarding(supabase: SupabaseClient, profileId: string) {
  void supabase;
  void profileId;
  return false;
}
