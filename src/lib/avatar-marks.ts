/**
 * The 12 GG avatar marks offered in setup step 2 (YOUR FACE).
 * Pure SVG strings so they work on the server, in <img>, in canvas, and as the PNG we upload.
 * Coordinate naming with the LOOK squad (Avatar.tsx): ids are "m01".."m12", stored in
 * profiles.avatar_mark (0010). The picked mark is also rendered to a PNG and uploaded as the
 * player's avatar_url, so every existing avatar surface shows it without code changes.
 */

export type AvatarMarkId = `m${"01" | "02" | "03" | "04" | "05" | "06" | "07" | "08" | "09" | "10" | "11" | "12"}`;

type Mark = { id: AvatarMarkId; name: string; from: string; to: string; ink: string; glyph: string };

// Glyphs draw in a 100x100 box, centered on 50,50, stroked or filled with `ink`.
const MARKS: Mark[] = [
  { id: "m01", name: "Crosshair", from: "#19E6FF", to: "#1A1530", ink: "#F4F2FF", glyph: `<circle cx="50" cy="50" r="20" fill="none" stroke-width="6"/><path d="M50 18v16M50 66v16M18 50h16M66 50h16" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="50" r="4" stroke="none"/>` },
  { id: "m02", name: "Chevron", from: "#FF2E88", to: "#2A1F52", ink: "#F4F2FF", glyph: `<path d="M28 36l22 16 22-16M28 54l22 16 22-16" fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` },
  { id: "m03", name: "Bolt", from: "#C8FF2E", to: "#14102A", ink: "#08070F", glyph: `<path d="M56 18L30 56h18l-6 26 28-40H52z" stroke="none"/>` },
  { id: "m04", name: "Crown", from: "#B07BFF", to: "#1A1530", ink: "#F4F2FF", glyph: `<path d="M26 66l-4-30 16 12 12-20 12 20 16-12-4 30z" stroke="none"/><rect x="26" y="70" width="48" height="6" rx="2" stroke="none"/>` },
  { id: "m05", name: "Shard", from: "#19E6FF", to: "#8B3DFF", ink: "#F4F2FF", glyph: `<path d="M50 16l20 34-20 34-20-34z" fill="none" stroke-width="6" stroke-linejoin="round"/><path d="M50 30l10 20-10 20-10-20z" stroke="none"/>` },
  { id: "m06", name: "Cap", from: "#FF2E88", to: "#19E6FF", ink: "#08070F", glyph: `<path d="M50 20l7 6 9-1 3 8 8 4-2 9 5 7-6 7 1 9-9 2-4 8-9-2-6 6-7-6-9 2-4-8-9-2 1-9-6-7 5-7-2-9 8-4 3-8 9 1z" stroke="none" opacity=".92"/><circle cx="50" cy="50" r="14" fill="#F4F2FF" stroke="none"/>` },
  { id: "m07", name: "D-Pad", from: "#8B3DFF", to: "#08070F", ink: "#19E6FF", glyph: `<path d="M42 20h16v22h22v16H58v22H42V58H20V42h22z" stroke="none"/><circle cx="50" cy="50" r="5" fill="#08070F" stroke="none"/>` },
  { id: "m08", name: "Hex", from: "#F4F2FF", to: "#A7A1C7", ink: "#1A1530", glyph: `<path d="M50 18l28 16v32L50 82 22 66V34z" fill="none" stroke-width="7" stroke-linejoin="round"/><path d="M50 36l12 7v14l-12 7-12-7V43z" stroke="none"/>` },
  { id: "m09", name: "Wave", from: "#19E6FF", to: "#0D3B66", ink: "#F4F2FF", glyph: `<path d="M18 42c8-8 16-8 24 0s16 8 24 0 12-6 16-2M18 60c8-8 16-8 24 0s16 8 24 0 12-6 16-2" fill="none" stroke-width="7" stroke-linecap="round"/>` },
  { id: "m10", name: "Eye", from: "#FF2E88", to: "#08070F", ink: "#F4F2FF", glyph: `<path d="M16 50c10-16 22-24 34-24s24 8 34 24c-10 16-22 24-34 24S26 66 16 50z" fill="none" stroke-width="6"/><circle cx="50" cy="50" r="10" stroke="none"/>` },
  { id: "m11", name: "Star", from: "#FFD166", to: "#FF2E88", ink: "#08070F", glyph: `<path d="M50 16l9 24 25 1-20 15 7 25-21-14-21 14 7-25-20-15 25-1z" stroke="none"/>` },
  { id: "m12", name: "Grid", from: "#2C2550", to: "#8B3DFF", ink: "#19E6FF", glyph: `<path d="M24 24h52v52H24z" fill="none" stroke-width="5"/><path d="M41 24v52M59 24v52M24 41h52M24 59h52" stroke-width="3" opacity=".7"/><rect x="41" y="41" width="18" height="18" stroke="none"/>` },
];

export const AVATAR_MARKS: readonly { id: AvatarMarkId; name: string }[] = MARKS.map(({ id, name }) => ({ id, name }));

export function isAvatarMark(v: unknown): v is AvatarMarkId {
  return typeof v === "string" && MARKS.some((m) => m.id === v);
}

/** The full SVG document for one mark: a circle with a two-stop gradient, sheen and the glyph. */
export function avatarMarkSvg(id: AvatarMarkId, size = 256): string {
  const m = MARKS.find((x) => x.id === id) ?? MARKS[0];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">` +
    `<defs><linearGradient id="g${m.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m.from}"/><stop offset="1" stop-color="${m.to}"/></linearGradient>` +
    `<radialGradient id="s${m.id}" cx=".3" cy=".22" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>` +
    `<circle cx="50" cy="50" r="50" fill="url(#g${m.id})"/>` +
    `<g fill="${m.ink}" stroke="${m.ink}">${m.glyph}</g>` +
    `<circle cx="50" cy="50" r="50" fill="url(#s${m.id})"/>` +
    `</svg>`
  );
}

/** data: URI for <img src> and canvas. */
export function avatarMarkDataUri(id: AvatarMarkId, size = 256): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(avatarMarkSvg(id, size))}`;
}
