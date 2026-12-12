/**
 * Fix-it errors: every failure says what to do next, and the UI offers a button for it.
 * Server actions call explain() on a Supabase/Postgres error; <FormError> renders the result.
 */
export type Fix = "retry" | "login" | "guidelines" | "shorten" | "settings" | "steam";
export type Failure = { error: string; fix?: Fix };

type PgLike = { code?: string; message?: string; hint?: string | null } | null | undefined;

/** Turns a database or auth error into one plain sentence and the one button that helps. */
export function explain(e: PgLike, what = "save"): Failure {
  const code = e?.code ?? "";
  const msg = (e?.message ?? "").toLowerCase();
  if (code === "PGRST301" || code === "401" || msg.includes("jwt") || msg.includes("not authenticated"))
    return { error: "You were logged out. Log in again and it will be right here.", fix: "login" };
  if (code === "42501" || msg.includes("row-level security"))
    return { error: "Your account can't do that right now. Check the house rules or your account status.", fix: "guidelines" };
  if (code === "23514" && msg.includes("length")) return { error: "That's too long. Shorten it a little and try again.", fix: "shorten" };
  if (code === "23505") return { error: "That already exists. Try a different one." };
  if (code === "P0001" && e?.message) return { error: e.message };
  if (msg.includes("fetch failed") || msg.includes("network") || msg.includes("timeout") || code === "57014")
    return { error: `Connection dropped before we could ${what}. Nothing was lost.`, fix: "retry" };
  return { error: `Could not ${what}. Nothing was lost, try again.`, fix: "retry" };
}
