import type { CSSProperties, ReactNode } from "react";
import { RARITY_COLOR, RARITY_NAMES, type Cosmetic, type RarityId } from "@/lib/cosmetics";
import "./cosmetics.css";

/*
 * Renders equipped cosmetics. Everything is SVG or CSS (no images), driven by
 * cosmetics.asset from the database. Unknown assets fall back to the rarity colour.
 */

const colorOf = (c: Cosmetic) => c.asset.color ?? RARITY_COLOR[c.rarity_id];

/** Frame around an avatar (avatars are circles). */
export function Frame({ frame, children, className = "" }: { frame?: Cosmetic; children: ReactNode; className?: string }) {
  if (!frame) return <>{children}</>;
  const spin = frame.asset.animated || frame.asset.holo;
  const style = {
    "--gc-c": colorOf(frame),
    "--gc-glow": frame.rarity_id === "common" ? "0px" : frame.rarity_id === "epic" ? "14px" : "26px",
  } as CSSProperties;
  return (
    <span className={`relative inline-grid shrink-0 ${className}`}>
      {children}
      <span aria-hidden className={`gc-frame ${spin ? "gc-frame-spin" : ""} ${frame.asset.holo ? "gc-frame-holo" : ""}`} style={style} />
    </span>
  );
}

/** Class and style for a display name with a name colour equipped. */
export function nameStyle(c?: Cosmetic): { className: string; style?: CSSProperties } {
  if (!c) return { className: "" };
  if (c.asset.holo) return { className: "text-holo" };
  const color = colorOf(c);
  return {
    className: "",
    style: { color, textShadow: c.rarity_id === "common" ? undefined : `0 0 ${c.rarity_id === "epic" ? 16 : 26}px ${color}99` },
  };
}

const GLYPHS: Record<string, ReactNode> = {
  rookie: <path d="M8 13l4-3 4 3M8 17l4-3 4 3" />,
  respawn: (
    <>
      <path d="M16.5 9.5A5 5 0 1 0 17 14" />
      <path d="M17 6v4h-4" />
    </>
  ),
  clutch: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 5v3M12 16v3M5 12h3M16 12h3" />
    </>
  ),
  speed: <path d="M13 5l-5 8h4l-1 6 5-8h-4z" />,
  ace: <path d="M9 17l3-10 3 10M10 14h4" />,
  wp: <path d="M6 9l2 7 2-5 2 5 2-7M16 16V9h2a2 2 0 0 1 0 4h-2" />,
  crown: <path d="M6 16l-1-8 4 3 3-5 3 5 4-3-1 8z" />,
};

/** Badge: a cut-corner shield with a glyph, outlined in the rarity colour. */
export function Badge({ badge, size = 22, className = "" }: { badge?: Cosmetic; size?: number; className?: string }) {
  if (!badge) return null;
  const c = RARITY_COLOR[badge.rarity_id];
  const holo = badge.rarity_id === "legendary";
  const id = `gcb-${badge.id}`;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      role="img"
      aria-label={`${badge.name} badge`}
      className={`shrink-0 ${className}`}
      style={{ filter: badge.rarity_id === "common" ? undefined : `drop-shadow(0 0 6px ${c})` }}
    >
      <title>{`${badge.name} · ${RARITY_NAMES[badge.rarity_id]}`}</title>
      {holo && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff2e88" />
            <stop offset=".5" stopColor="#b07bff" />
            <stop offset="1" stopColor="#19e6ff" />
          </linearGradient>
        </defs>
      )}
      <path d="M3 2h14l4 4v9l-9 7-9-7z" fill="#1a1530" stroke={holo ? `url(#${id})` : c} strokeWidth="1.6" />
      <g fill="none" stroke={holo ? "#f4f2ff" : c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {GLYPHS[badge.asset.glyph ?? ""] ?? <circle cx="12" cy="12" r="3" />}
      </g>
    </svg>
  );
}

/** Background layer: fills its positioned parent. */
export function BackgroundLayer({ bg, className = "" }: { bg?: Cosmetic; className?: string }) {
  if (!bg) return null;
  const a = bg.asset;
  const c = a.color ?? RARITY_COLOR[bg.rarity_id];
  const style = { "--gc-c": c } as CSSProperties;
  const base = "pointer-events-none absolute inset-0 overflow-hidden";
  if (a.pattern === "holo") return <div aria-hidden className={`${base} gc-bg-holo opacity-60 ${className}`} />;
  return (
    <div
      aria-hidden
      className={`${base} ${a.pattern === "grid" ? "gc-bg-grid" : ""} ${a.pattern === "scan" ? "gc-bg-scan" : ""} ${className}`}
      style={{
        ...style,
        backgroundColor: a.from ? undefined : "#110d1f",
        backgroundImage: a.from ? `linear-gradient(160deg, ${a.from}, ${a.to ?? a.from})` : undefined,
      }}
    >
      {a.pattern === "corridor" && (
        <>
          <div className="absolute inset-0" style={{ background: `radial-gradient(70% 45% at 50% 45%, ${c}40, transparent 70%)` }} />
          <div className="gc-bg-corridor" />
        </>
      )}
      {a.pattern && a.pattern !== "corridor" && (
        <div className="absolute inset-0" style={{ background: `radial-gradient(80% 60% at 70% 0%, ${c}33, transparent 70%)` }} />
      )}
    </div>
  );
}

/** Deterministic positions, so server and client render the same markup. */
const RAIN = Array.from({ length: 14 }, (_, i) => ({ left: (i * 37 + 11) % 100, delay: ((i * 0.53) % 3.2).toFixed(2), dur: (2.4 + ((i * 7) % 10) / 10).toFixed(2) }));
const SPARKS = Array.from({ length: 10 }, (_, i) => ({ left: (i * 23 + 7) % 100, delay: ((i * 0.37) % 2.6).toFixed(2) }));

/** Effect layer: animated overlay that fills its positioned parent. */
export function EffectLayer({ effect, className = "" }: { effect?: Cosmetic; className?: string }) {
  if (!effect) return null;
  const base = `pointer-events-none absolute inset-0 overflow-hidden ${className}`;
  switch (effect.asset.effect) {
    case "scanlines":
      return <div aria-hidden className={`${base} gc-fx-scanlines`} />;
    case "pixel-rain":
      return (
        <div aria-hidden className={base}>
          {RAIN.map((p, i) => (
            <span key={i} className="gc-fx-pixel" style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, background: i % 3 ? "#19e6ff" : "#b07bff" }} />
          ))}
        </div>
      );
    case "glitch":
      return <div aria-hidden className={`${base} gc-fx-glitch`} />;
    case "level-up":
      return (
        <div aria-hidden className={`${base} gc-fx-beam`}>
          {SPARKS.map((s, i) => (
            <span key={i} className="gc-fx-spark" style={{ left: `${s.left}%`, animationDelay: `${s.delay}s` }} />
          ))}
        </div>
      );
    case "grid-pulse":
      return <div aria-hidden className={`${base} gc-fx-gridpulse`} />;
    case "glow":
    default:
      return <div aria-hidden className={`${base} gc-fx-glow`} />;
  }
}

/** Small rarity label. Legendary uses the holo gradient. */
export function RarityTag({ rarity, className = "" }: { rarity: RarityId; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.18em] uppercase ${rarity === "legendary" ? "text-holo" : ""} ${className}`}
      style={rarity === "legendary" ? undefined : { color: RARITY_COLOR[rarity] }}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ background: rarity === "legendary" ? "var(--gradient-holo)" : RARITY_COLOR[rarity] }} />
      {RARITY_NAMES[rarity]}
    </span>
  );
}

/** Square preview of one item (Locker grid, drop reveal). */
export function CosmeticSwatch({ item, sample = "G", className = "" }: { item: Cosmetic; sample?: string; className?: string }) {
  const name = nameStyle(item);
  return (
    <div className={`relative grid aspect-square place-items-center overflow-hidden rounded-2xl bg-abyss ${className}`}>
      {item.slot === "background" && <BackgroundLayer bg={item} />}
      {item.slot === "effect" && (
        <>
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(160deg,#1a1530,#08070f)]" />
          <EffectLayer effect={item} />
        </>
      )}
      {item.slot === "frame" && (
        <Frame frame={item}>
          <span aria-hidden className="grid size-14 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#b07bff,transparent_60%),linear-gradient(135deg,#2a1f52,#120e24)] font-display text-2xl font-black">
            {sample}
          </span>
        </Frame>
      )}
      {item.slot === "name_color" && (
        <span className={`type-title relative text-4xl ${name.className}`} style={name.style}>
          Aa
        </span>
      )}
      {item.slot === "badge" && <Badge badge={item} size={56} />}
    </div>
  );
}
