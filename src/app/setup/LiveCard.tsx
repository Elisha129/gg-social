"use client";

import { useEffect, useState } from "react";
import { Frame } from "@/components/Cosmetics";
import { HoloCard } from "@/components/HoloCard";
import { Logo } from "@/components/Logo";
import { hueOf } from "@/lib/art";
import { markById, markFor, markUri } from "@/lib/avatar-generated";
import type { Cosmetic } from "@/lib/cosmetics";
import { PLATFORM_COLOR } from "@/lib/setup";

export type RankView =
  | { kind: "sealed" }
  | { kind: "scanning" }
  | { kind: "score"; score: number; percentile: number | null; type: "skilled" | "persistent" | null; provisional: boolean };

export type CardDraft = {
  display: string;
  token: string;
  tokenOk: boolean | null;
  typing: boolean;
  avatar: string | null;
  /** Profile id: seeds the same generated mark the app shows everywhere (Avatar.tsx). */
  seed?: string;
  main: string | null;
  rank: RankView;
  frame?: Cosmetic;
};

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts from 0 to `to` (1.4 s, expo-out). Static under reduced motion. */
export function useCountUp(to: number | null, key: string) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (to == null) return;
    const still = reduced();
    let raf = 0;
    let t0 = 0;
    const tick = (t: number) => {
      t0 ||= t;
      const p = still ? 1 : Math.min(1, (t - t0) / 1400);
      setV(to * (1 - Math.pow(2, -10 * p)) + (p === 1 ? to * Math.pow(2, -10) : 0));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, key]);
  return v;
}

/**
 * The card's avatar image: an uploaded photo, a chosen mark (`mark:<id>`), or, with neither, the same
 * generated mark every Avatar in the app shows for this player (seeded by profile id), never a letter.
 */
export function cardAvatarSrc(d: Pick<CardDraft, "avatar" | "seed" | "token">): string {
  if (d.avatar && !d.avatar.startsWith("mark:")) return d.avatar;
  const mark = (d.avatar && markById(d.avatar)) || markFor(d.seed || d.token || "gg");
  return markUri(mark.svg);
}

/**
 * The live player card for setup: builds itself as the player chooses. Sizes are in container
 * units (cqw), so the same card works pinned small on a phone and large on desktop.
 */
export function LiveCard({ d, className = "" }: { d: CardDraft; className?: string }) {
  const hue = d.main ? hueOf(d.main) : 268;
  const r = d.rank;
  const scoreTo = r.kind === "score" ? r.score : null;
  const shown = useCountUp(scoreTo, r.kind === "score" ? `${r.score}${r.provisional}` : "none");
  const avatar = cardAvatarSrc(d);

  return (
    <HoloCard className={className}>
      <div
        aria-hidden
        className="absolute inset-0 transition-[background] duration-700"
        style={{ background: `radial-gradient(120% 70% at 70% 0%, hsl(${hue} 90% 45% / .55), transparent 60%), radial-gradient(90% 60% at 0% 100%, hsl(${(hue + 60) % 360} 90% 40% / .35), transparent 70%)` }}
      />
      <div className="@container relative" role="img" aria-label={`Player card for ${d.display || "you"}`}>
      <div className="flex aspect-[5/7] flex-col p-[6cqw]">
        <div className="flex items-center justify-between">
          <Logo className="h-[7cqw] w-auto" />
          <span aria-hidden className="font-mono text-[max(3cqw,8px)] tracking-[0.2em] text-frost/70 @max-[13rem]:hidden">PLAYER CARD · S1</span>
        </div>

        <div className="mt-[6cqw] flex items-center gap-[4cqw]">
          <Frame frame={d.frame}>
            <span className="relative grid size-[24cqw] shrink-0 place-items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={avatar} src={avatar} alt="" className="su-land size-full rounded-full object-cover" />
              {d.avatar && (
                <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[4%] size-[108%] -rotate-90" aria-hidden>
                  <circle key={avatar} cx="50" cy="50" r="48" fill="none" stroke="#19e6ff" strokeWidth="2.5" strokeDasharray="400" className="su-ring-draw" />
                </svg>
              )}
            </span>
          </Frame>
          <div className="min-w-0 flex-1">
            <p className={`truncate font-display text-[9cqw] leading-[0.95] font-black uppercase ${d.typing ? "su-caret" : ""}`} style={{ fontStretch: "75%" }} dir="auto">
              {d.display || "Your name"}
            </p>
            <p className={`mt-[1cqw] truncate font-mono text-[max(3.8cqw,10px)] ${d.tokenOk === false ? "text-pink" : d.tokenOk ? "text-cyan" : "text-frost/60"}`}>
              @{d.token || "g_token"}
            </p>
          </div>
        </div>

        {d.main && (
          <p className="su-step mt-[4cqw] inline-flex w-fit max-w-full items-center gap-[2cqw] rounded-full bg-void/50 px-[3cqw] py-[1.2cqw] font-mono text-[max(3cqw,8px)] font-bold tracking-[0.15em] uppercase ring-1 ring-frost/20">
            <span className="text-pink">Main</span>
            <span className="truncate text-frost">{d.main}</span>
          </p>
        )}

        <div className="mt-auto">
          <p className="font-mono text-[max(3cqw,8px)] tracking-[0.2em] text-frost/60">GG SCORE</p>
          {r.kind === "score" ? (
            <div className={r.provisional ? "rounded-[3cqw] border-2 border-dashed border-frost/30 px-[3cqw] pt-[1cqw] pb-[2cqw]" : ""}>
              <p className="num glow-pink text-[22cqw] leading-[0.9] tracking-tighter text-pink" aria-live="polite">
                {Math.round(shown)}
              </p>
              <p className="mt-[1.5cqw] flex flex-wrap items-center gap-[2cqw] font-mono text-[max(3.2cqw,8px)] font-bold tracking-[0.15em] uppercase">
                {r.provisional ? (
                  <span className="text-frost/80">Provisional · beta</span>
                ) : (
                  r.percentile != null && <span className="su-land text-cyan" style={{ animationDelay: "1.2s" }}>Top {Math.max(0.1, 100 - r.percentile).toFixed(1)}%</span>
                )}
                {r.type && <span className="text-frost/70">· {r.type === "skilled" ? "Skilled" : "Persistent"}</span>}
              </p>
            </div>
          ) : (
            <div className={`su-sealed relative mt-[1cqw] grid h-[24cqw] place-items-center overflow-hidden rounded-[3cqw] ${r.kind === "scanning" ? "su-scan" : ""}`}>
              <p className="text-center font-mono text-[max(3.4cqw,9px)] font-bold tracking-[0.12em] text-frost/85 uppercase">
                {r.kind === "scanning" ? "Scanning library…" : "Unranked · link to reveal"}
              </p>
            </div>
          )}
        </div>
      </div>
      </div>
    </HoloCard>
  );
}

/** The Rotation strip under the card: each picked platform pops on as a cap. */
export function RotationStrip({ items, small = false }: { items: { id: string; name: string }[]; small?: boolean }) {
  const size = small ? "size-9 text-[10px]" : "size-12 text-xs";
  return (
    <ul className="flex min-h-12 flex-wrap items-center justify-center gap-2" aria-label="Your Rotation">
      {items.length === 0 && <li className="font-mono text-[10px] tracking-[0.2em] text-muted uppercase">Rotation · empty</li>}
      {items.map((p) => (
        <li key={p.id} className="su-pop" title={p.name}>
          <span
            className={`cap-patch cap-metal grid ${size} place-items-center`}
            style={{ filter: "drop-shadow(0 6px 8px rgb(8 7 15 / .7))" }}
          >
            <span
              className="grid size-[76%] place-items-center rounded-full bg-void font-display font-black uppercase"
              style={{ color: PLATFORM_COLOR[p.id] ?? "#19e6ff", boxShadow: `inset 0 0 0 1.5px ${PLATFORM_COLOR[p.id] ?? "#19e6ff"}`, fontStretch: "75%" }}
            >
              {p.name.replace(/[^A-Za-z ]/g, "").split(" ").map((w) => w[0]).join("").slice(0, 2)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
