import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getUserId } from "@/lib/supabase/server";
import { SteamError, SYNC_COOLDOWN_MS, steamKey } from "@/lib/steam";

export const json = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Signed-in player + service-role client, or a friendly error response. */
export async function guard(needsSteam = true) {
  if (!isSupabaseConfigured) return { error: json({ error: "The database is not connected yet." }, 503) };
  // Same-origin only: these routes change data with the login cookie.
  const h = await headers();
  const origin = h.get("origin");
  if (origin && URL.parse(origin)?.host !== h.get("host")) return { error: json({ error: "Forbidden." }, 403) };
  const me = await getUserId();
  if (!me) return { error: json({ error: "Sign in first." }, 401) };
  // Config details go to the server log only; players get one plain message.
  const off = json({ error: "Steam linking is not switched on yet. Try again later." }, 503);
  if (needsSteam && !steamKey()) {
    console.warn("steam: STEAM_API_KEY is not set");
    return { error: off };
  }
  const admin = createAdminClient();
  if (!admin) {
    console.warn("steam: Supabase secret key is not set");
    return { error: off };
  }
  return { me, admin };
}

/** In-process lock so one player cannot run two syncs at once on the same instance. */
const running = new Set<string>();
export async function withLock<T>(me: string, fn: () => Promise<T>) {
  if (running.has(me)) throw new SteamError("A sync is already running.", 409);
  running.add(me);
  try {
    return await fn();
  } finally {
    running.delete(me);
  }
}

export function cooldownLeft(syncedAt: string | null) {
  if (!syncedAt) return 0;
  return Math.max(0, new Date(syncedAt).getTime() + SYNC_COOLDOWN_MS - Date.now());
}

export function fail(e: unknown) {
  if (e instanceof SteamError) return json({ error: e.message }, e.status);
  console.error("steam route", e instanceof Error ? e.name : "unknown");
  return json({ error: "Something went wrong with Steam. Try again later." }, 500);
}
