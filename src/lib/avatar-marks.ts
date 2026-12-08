import { hash } from "./art";

/**
 * GG avatar marks (cosmetics-artist set, P1 Look squad).
 * 12 geometric emblems on a dark holo disc, drawn in Frost with a soft glow.
 * Shared by the avatar fallback (Avatar.tsx) and the Setup "YOUR FACE" step.
 *
 * - `AVATAR_MARKS`: the 12 selectable marks, each with a fixed palette.
 * - `markFor(seed)`: a deterministic generated mark for a player (seed = profile id,
 *   or the G TOKEN when no id is at hand): one of the 12 glyphs on one of 8 palettes.
 * - `markUri(svg)`: a data URI, safe to use as an <img> src or CSS background.
 *
 * Storing a chosen mark: save `avatar_url = "mark:<id>"` (e.g. "mark:bolt").
 * Avatar.tsx renders that mark; any other avatar_url is treated as an image URL.
 * Plain SVG strings, no external refs: rendering them as an image keeps gradient ids isolated.
 */

export type AvatarMark = { id: string; svg: string };

type Palette = { a: string; b: string; glow: string };

/** Brand-adjacent pairs: always a dark base so the Frost glyph reads. */
const PALETTES: Palette[] = [
  { a: "#ff2e88", b: "#8b3dff", glow: "#ff2e88" }, // pink -> violet
  { a: "#19e6ff", b: "#3d6bff", glow: "#19e6ff" }, // cyan -> blue
  { a: "#b07bff", b: "#3a2a8c", glow: "#b07bff" }, // violet
  { a: "#ff6a3d", b: "#ff2e88", glow: "#ff6a3d" }, // ember
  { a: "#2cf5b0", b: "#1990ff", glow: "#2cf5b0" }, // mint -> blue
  { a: "#ff4fd8", b: "#5b2bff", glow: "#ff4fd8" }, // magenta
  { a: "#ffc34d", b: "#ff2e88", glow: "#ffc34d" }, // gold -> pink
  { a: "#19e6ff", b: "#b07bff", glow: "#7fd9ff" }, // holo
];

/** Glyphs drawn in a 64 x 64 box, centred, stroke-based (fills marked with F:). */
const GLYPHS: { id: string; d: string; fill?: boolean }[] = [
  { id: "apex", d: "M18 42 L32 22 L46 42 M25 46 L32 36 L39 46" },
  { id: "diamond", d: "M32 16 L48 32 L32 48 L16 32 Z M32 27 L37 32 L32 37 L27 32 Z" },
  { id: "bolt", d: "M36 14 L21 35 H31 L27 50 L43 28 H33 Z", fill: true },
  { id: "crosshair", d: "M32 18 A14 14 0 1 1 31.99 18 M32 12 V24 M32 40 V52 M12 32 H24 M40 32 H52" },
  { id: "hex", d: "M32 15 L47 23.5 V40.5 L32 49 L17 40.5 V23.5 Z M32 25 L39 29 V35 L32 39 L25 35 V29 Z" },
  { id: "orbit", d: "M14 32 C14 24 50 24 50 32 C50 40 14 40 14 32 Z M32 26.5 A5.5 5.5 0 1 1 31.99 26.5" },
  { id: "cut", d: "M19 19 H37 L45 27 V45 H19 Z M27 27 H33 L37 31 V37 H27 Z" },
  { id: "spark", d: "M32 13 L36 28 L51 32 L36 36 L32 51 L28 36 L13 32 L28 28 Z", fill: true },
  { id: "twin", d: "M20 46 L31 18 M33 46 L44 18" },
  { id: "shield", d: "M32 14 L47 20 V32 C47 41 40 47 32 50 C24 47 17 41 17 32 V20 Z M32 24 V40" },
  { id: "wave", d: "M13 38 C19 26 25 26 32 34 C39 42 45 42 51 30 M13 28 C19 16 25 16 32 24 C39 32 45 32 51 20" },
  {
    id: "cap",
    d: "M32 13 L35.4 16.6 L40.2 15.4 L41.6 20.2 L46.4 21.6 L45.2 26.4 L48.8 29.8 L45.8 32 L48.8 34.2 L45.2 37.6 L46.4 42.4 L41.6 43.8 L40.2 48.6 L35.4 47.4 L32 51 L28.6 47.4 L23.8 48.6 L22.4 43.8 L17.6 42.4 L18.8 37.6 L15.2 34.2 L18.2 32 L15.2 29.8 L18.8 26.4 L17.6 21.6 L22.4 20.2 L23.8 15.4 L28.6 16.6 Z M32 25 A7 7 0 1 1 31.99 25",
  },
];

function draw(glyph: (typeof GLYPHS)[number], p: Palette): string {
  const body = glyph.fill
    ? `<path d="${glyph.d}" fill="${p.glow}" opacity=".55" filter="url(#g)"/><path d="${glyph.d}" fill="#F4F2FF"/>`
    : `<path d="${glyph.d}" fill="none" stroke="${p.glow}" stroke-width="7" stroke-linejoin="miter" opacity=".45" filter="url(#g)"/>` +
      `<path d="${glyph.d}" fill="none" stroke="#F4F2FF" stroke-width="3.2" stroke-linejoin="miter" stroke-linecap="square"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<defs>` +
    `<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.a}"/><stop offset=".55" stop-color="${p.b}" stop-opacity=".55"/><stop offset="1" stop-color="#0d0a1c" stop-opacity="0"/></linearGradient>` +
    `<radialGradient id="s" cx=".28" cy=".18" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="v" cx=".5" cy=".5" r=".5"><stop offset=".7" stop-color="#08070f" stop-opacity="0"/><stop offset="1" stop-color="#08070f" stop-opacity=".55"/></radialGradient>` +
    `<pattern id="p" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" stroke="#F4F2FF" stroke-opacity=".07" stroke-width=".6"/></pattern>` +
    `<filter id="g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>` +
    `</defs>` +
    `<rect width="64" height="64" fill="#110d1f"/>` +
    `<rect width="64" height="64" fill="url(#b)"/>` +
    `<rect width="64" height="64" fill="url(#p)"/>` +
    body +
    `<rect width="64" height="64" fill="url(#s)"/>` +
    `<rect width="64" height="64" fill="url(#v)"/>` +
    `</svg>`
  );
}

/** The 12 selectable marks (YOUR FACE step). Each glyph has its own palette. */
export const AVATAR_MARKS: AvatarMark[] = GLYPHS.map((g, i) => ({ id: g.id, svg: draw(g, PALETTES[i % PALETTES.length]) }));

const BY_ID = new Map(AVATAR_MARKS.map((m) => [m.id, m]));

/** A selectable mark by id (`"bolt"`), or by stored avatar value (`"mark:bolt"`). */
export function markById(id: string): AvatarMark | undefined {
  return BY_ID.get(id.startsWith("mark:") ? id.slice(5) : id);
}

/** Deterministic generated mark for a player: 12 glyphs x 8 palettes, never a letter. */
export function markFor(seed: string): AvatarMark {
  const h = hash(seed || "gg");
  const glyph = GLYPHS[h % GLYPHS.length];
  const palette = (h >>> 8) % PALETTES.length;
  return { id: `${glyph.id}-${palette}`, svg: draw(glyph, PALETTES[palette]) };
}

/** Data URI for an SVG mark. */
export function markUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
