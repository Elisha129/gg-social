import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Steam Web API client for linking and syncing a player's library.
 *
 * Privacy: we keep only what the skill score needs: the Steam ID64, app ids and
 * names, minutes played, last played time, unlocked achievement names with unlock
 * time, and global achievement rarity. No persona name, avatar, friends or country.
 */

const API = "https://api.steampowered.com";
const ID64_RE = /^7656119\d{10}$/;
const VANITY_RE = /^[A-Za-z0-9_-]{2,32}$/;

/** Games whose achievements are fetched per sync (most played first). */
export const MAX_ACHIEVEMENT_GAMES = 30;
/** Minimum time between two syncs of the same player. */
export const SYNC_COOLDOWN_MS = 10 * 60 * 1000;

export class SteamError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export const steamKey = () => process.env.STEAM_API_KEY ?? "";

// --- Outgoing rate limit: at most ~4 Steam calls per second per server instance.
let nextSlot = 0;
async function throttle() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + 250;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

async function call<T>(path: string, params: Record<string, string>, withKey = true): Promise<T | null> {
  await throttle();
  const qs = new URLSearchParams(params);
  if (withKey) qs.set("key", steamKey());
  let res: Response;
  try {
    res = await fetch(`${API}/${path}/?${qs}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  } catch {
    throw new SteamError("Steam is not answering right now. Try again in a few minutes.", 503);
  }
  if (res.status === 429) throw new SteamError("Steam is rate limiting us. Try again in a few minutes.", 429);
  if (res.status === 401 || res.status === 403) {
    // Private game details or a bad key. Never echo the URL (it holds the key).
    return null;
  }
  if (!res.ok) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Accepts an ID64, a profile URL (/profiles/<id64> or /id/<name>) or a bare custom URL name. */
export function parseSteamInput(raw: string): { id64: string } | { vanity: string } | null {
  const s = raw.trim();
  if (ID64_RE.test(s)) return { id64: s };
  const url = s.match(/steamcommunity\.com\/(profiles|id)\/([^/?#\s]+)/i);
  if (url) {
    if (url[1].toLowerCase() === "profiles") return ID64_RE.test(url[2]) ? { id64: url[2] } : null;
    return VANITY_RE.test(url[2]) ? { vanity: url[2] } : null;
  }
  return VANITY_RE.test(s) ? { vanity: s } : null;
}

export async function resolveSteamId(raw: string): Promise<string> {
  const parsed = parseSteamInput(raw);
  if (!parsed) throw new SteamError("Paste your Steam ID64 (17 digits) or your Steam profile link.");
  if ("id64" in parsed) return parsed.id64;
  const r = await call<{ response?: { success?: number; steamid?: string } }>("ISteamUser/ResolveVanityURL/v1", { vanityurl: parsed.vanity });
  const id = r?.response?.success === 1 ? r.response.steamid : undefined;
  if (!id || !ID64_RE.test(id)) throw new SteamError("We could not find that Steam profile.", 404);
  return id;
}

type OwnedGame = { appid: number; name?: string; playtime_forever: number; rtime_last_played?: number };

async function ownedGames(steamId: string): Promise<OwnedGame[]> {
  const r = await call<{ response?: { games?: OwnedGame[] } }>("IPlayerService/GetOwnedGames/v1", {
    steamid: steamId,
    include_appinfo: "1",
    include_played_free_games: "1",
  });
  const games = r?.response?.games;
  if (!games) throw new SteamError("Your Steam game details are private. In Steam: Edit Profile > Privacy Settings > Game details: Public. Then try again.", 403);
  return games;
}

async function playerAchievements(steamId: string, appid: number) {
  const r = await call<{ playerstats?: { success?: boolean; achievements?: { apiname: string; achieved: number; unlocktime: number; name?: string }[] } }>(
    "ISteamUserStats/GetPlayerAchievements/v1",
    { steamid: steamId, appid: String(appid), l: "english" },
  );
  return r?.playerstats?.success ? (r.playerstats.achievements ?? []) : [];
}

async function globalPercentages(appid: number) {
  const r = await call<{ achievementpercentages?: { achievements?: { name: string; percent: number | string }[] } }>(
    "ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2",
    { gameid: String(appid) },
    false,
  );
  return r?.achievementpercentages?.achievements ?? [];
}

function slugify(name: string, appid: number) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return `${base || "game"}-${appid}`;
}

export type SyncResult = { games: number; achievements: number; scored: boolean };

/**
 * Pulls the library and achievements for one player and writes them with the
 * service-role client, then refreshes the skill scores.
 */
export async function syncSteam(admin: SupabaseClient, profileId: string, steamId: string): Promise<SyncResult> {
  const owned = (await ownedGames(steamId)).filter((g) => g.playtime_forever > 0);

  // 1. Games: add Steam apps GG does not know yet, then map appid -> game id.
  const appids = owned.map((g) => g.appid);
  const { data: known } = appids.length ? await admin.from("games").select("id, steam_appid").in("steam_appid", appids) : { data: [] };
  const map = new Map<number, number>((known ?? []).map((g) => [g.steam_appid as number, g.id as number]));
  const missing = owned.filter((g) => !map.has(g.appid) && g.name);
  if (missing.length) {
    const { data: added, error } = await admin
      .from("games")
      .upsert(missing.map((g) => ({ name: g.name!.slice(0, 120), slug: slugify(g.name!, g.appid), steam_appid: g.appid })), { onConflict: "steam_appid" })
      .select("id, steam_appid");
    if (error) console.error("steam sync: games", error.code);
    for (const g of added ?? []) map.set(g.steam_appid as number, g.id as number);
  }

  // 2. Library rows.
  const rows = owned
    .filter((g) => map.has(g.appid))
    .map((g) => ({
      profile_id: profileId,
      game_id: map.get(g.appid)!,
      source: "steam",
      playtime_minutes: g.playtime_forever,
      last_played_at: g.rtime_last_played ? new Date(g.rtime_last_played * 1000).toISOString() : null,
      synced_at: new Date().toISOString(),
    }));
  if (rows.length) {
    const { error } = await admin.from("player_games").upsert(rows, { onConflict: "profile_id,game_id,source" });
    if (error) throw new SteamError("Could not save your library. Try again later.", 500);
  }

  // 3. Achievements for the most played games (bounded, sequential, throttled).
  let unlockedTotal = 0;
  const top = [...owned].filter((g) => map.has(g.appid) && g.playtime_forever >= 60).sort((a, b) => b.playtime_forever - a.playtime_forever).slice(0, MAX_ACHIEVEMENT_GAMES);
  for (const g of top) {
    const gameId = map.get(g.appid)!;
    const mine = await playerAchievements(steamId, g.appid);
    if (!mine.length) continue;
    const global = await globalPercentages(g.appid);
    const pct = new Map(global.map((a) => [a.name, Number(a.percent)]));
    const names = new Map(mine.map((a) => [a.apiname, a.name ?? null]));
    const allNames = new Set([...pct.keys(), ...names.keys()]);
    const defs = [...allNames].map((api_name) => ({
      game_id: gameId,
      api_name,
      display_name: names.get(api_name)?.slice(0, 120) ?? null,
      global_percent: Number.isFinite(pct.get(api_name)) ? Math.min(100, Math.max(0, pct.get(api_name)!)) : null,
    }));
    const { error: defErr } = await admin.from("game_achievements").upsert(defs, { onConflict: "game_id,api_name" });
    if (defErr) continue;
    const unlocked = mine
      .filter((a) => a.achieved === 1)
      .map((a) => ({ profile_id: profileId, game_id: gameId, api_name: a.apiname, unlocked_at: a.unlocktime ? new Date(a.unlocktime * 1000).toISOString() : null }));
    if (unlocked.length) {
      const { error } = await admin.from("player_achievements").upsert(unlocked, { onConflict: "profile_id,game_id,api_name" });
      if (!error) unlockedTotal += unlocked.length;
    }
  }

  // 4. Recompute scores for everyone (percentiles are relative).
  const { error: scoreErr } = await admin.rpc("refresh_skill_scores");
  if (scoreErr) console.error("steam sync: refresh", scoreErr.code);

  return { games: rows.length, achievements: unlockedTotal, scored: !scoreErr };
}
