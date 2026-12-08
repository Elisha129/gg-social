/** ON AIR: a player's Twitch, YouTube or Kick stream, shown inside GG. */

export const ON_AIR_HOURS = 12;

export type Stream = { platform: "Twitch" | "YouTube" | "Kick"; channel: string; embed: string | null; url: string };

/** Since when someone counts as on air: links older than ON_AIR_HOURS are treated as ended. */
export const onAirCutoff = () => new Date(Date.now() - ON_AIR_HOURS * 3_600_000).toISOString();

export function isOnAir(since: string | null | undefined) {
  return Boolean(since) && new Date(since!).getTime() > Date.now() - ON_AIR_HOURS * 3_600_000;
}

/** Reads a stream link. `host` is this site's host name, which Twitch needs for its player. */
export function parseStream(raw: string, host = "localhost"): Stream | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const h = u.hostname.replace(/^(www|m)\./, "");
  const seg = u.pathname.split("/").filter(Boolean);
  const clean = (s: string | undefined) => (s && /^[A-Za-z0-9_@.-]{2,60}$/.test(s) ? s : null);

  if (h === "twitch.tv") {
    const ch = clean(seg[0]);
    if (!ch) return null;
    return { platform: "Twitch", channel: ch, url: `https://www.twitch.tv/${ch}`, embed: `https://player.twitch.tv/?channel=${ch}&parent=${host}&muted=true` };
  }
  if (h === "kick.com") {
    const ch = clean(seg[0]);
    if (!ch) return null;
    return { platform: "Kick", channel: ch, url: `https://kick.com/${ch}`, embed: `https://player.kick.com/${ch}?muted=true` };
  }
  if (h === "youtube.com" || h === "youtu.be") {
    const id = h === "youtu.be" ? seg[0] : u.searchParams.get("v") ?? (seg[0] === "live" || seg[0] === "embed" ? seg[1] : null);
    if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) {
      return { platform: "YouTube", channel: id, url: `https://www.youtube.com/watch?v=${id}`, embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1` };
    }
    const ch = clean(seg[0]);
    if (!ch) return null;
    // A channel link (youtube.com/@name) can't be embedded; we link out instead.
    return { platform: "YouTube", channel: ch, url: `https://www.youtube.com/${ch}/live`, embed: null };
  }
  return null;
}
