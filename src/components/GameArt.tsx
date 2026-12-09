import { hash, hueOf, rng } from "@/lib/art";
import { coverFor } from "@/lib/game-covers";
import { CoverImg } from "./CoverImg";

/**
 * Generative cover art for a game (no licensed key art needed):
 * a seeded composition of light beams, rings and a horizon in the game's hue,
 * with the game's monogram set big. Same game -> same art everywhere.
 */
export function GameArt({ name, className = "", label = true, cover }: { name: string; className?: string; label?: boolean; cover?: string | null }) {
  // Real key art when we have it (Steam header); the generated art stays underneath as the fallback.
  const src = cover ?? coverFor(name);
  const seed = hash(name);
  const r = rng(seed);
  const h = hueOf(name);
  const h2 = (h + 60) % 360;
  const id = `ga${seed.toString(36)}`;
  const mono = name.replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase();
  const beams = Array.from({ length: 5 }, () => ({ x: r() * 200, w: 6 + r() * 28, o: 0.08 + r() * 0.22, a: -30 + r() * 60 }));
  const rings = Array.from({ length: 3 }, () => ({ cx: 40 + r() * 120, cy: 30 + r() * 80, rr: 20 + r() * 70 }));
  const svgClass = src ? "absolute inset-0 size-full" : className;
  const art = (
    <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" className={svgClass} role="img" aria-label={name}>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${h} 80% 30%)`} />
          <stop offset="1" stopColor="#0c0a1a" />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="0.5" cy="0.62" r="0.6">
          <stop offset="0" stopColor={`hsl(${h2} 100% 70%)`} stopOpacity="0.9" />
          <stop offset="1" stopColor={`hsl(${h2} 100% 50%)`} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" fill={`url(#${id}b)`} />
      {beams.map((b, i) => (
        <rect key={i} x={b.x} y="-40" width={b.w} height="300" fill={`hsl(${h2} 100% 80%)`} opacity={b.o} transform={`rotate(${b.a} 100 100)`} />
      ))}
      <ellipse cx="100" cy="150" rx="140" ry="60" fill={`url(#${id}g)`} />
      {rings.map((c, i) => (
        <circle key={i} cx={c.cx} cy={c.cy} r={c.rr} fill="none" stroke={`hsl(${h} 100% 85%)`} strokeOpacity="0.18" strokeWidth="1" />
      ))}
      <g stroke={`hsl(${h2} 100% 80%)`} strokeOpacity="0.25">
        {Array.from({ length: 9 }, (_, i) => (
          <line key={i} x1={-100 + i * 50} y1="200" x2="100" y2="128" />
        ))}
        <line x1="0" y1="128" x2="200" y2="128" />
      </g>
      {label && (
        <text x="12" y="188" fill="white" fillOpacity="0.92" fontFamily="var(--font-saira)" fontWeight="900" fontSize="64" style={{ fontStretch: "70%" }} letterSpacing="-2">
          {mono}
        </text>
      )}
    </svg>
  );
  if (!src) return art;
  // Generated art underneath, real cover on top (it removes itself if it fails to load).
  return (
    <span className={`block overflow-hidden ${/\b(absolute|fixed|relative)\b/.test(className) ? "" : "relative"} ${className}`}>
      {art}
      <CoverImg src={src} />
    </span>
  );
}
