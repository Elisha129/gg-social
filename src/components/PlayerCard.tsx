import { Avatar } from "./Avatar";
import { Badge, BackgroundLayer, EffectLayer, Frame, nameStyle } from "./Cosmetics";
import { HoloCard } from "./HoloCard";
import { Logo } from "./Logo";
import { Unranked } from "./Unranked";
import type { Loadout } from "@/lib/cosmetics";
import type { ProfileLite } from "@/lib/types";

/** GG's signature object: a holographic player card with the one number that matters. */
export function PlayerCard({
  profile,
  score,
  percentile,
  rank,
  type,
  gg,
  loadout,
  mine = false,
  steamLinked,
  provisional = false,
  className = "",
}: {
  profile: ProfileLite;
  score: number | null;
  percentile: number | null;
  rank: number | null;
  type: "skilled" | "persistent" | null;
  gg: number;
  /** Equipped cosmetics (drops). Optional: the card renders plain without them. */
  loadout?: Loadout;
  /** Your own card: an unranked score shows the "Link Steam to reveal" CTA. */
  mine?: boolean;
  steamLinked?: boolean;
  /** The score is a self-placement from setup (0010), not a measured one. */
  provisional?: boolean;
  className?: string;
}) {
  const name = nameStyle(loadout?.name_color);
  return (
    <HoloCard className={className}>
      <BackgroundLayer bg={loadout?.background} className="opacity-70" />
      <EffectLayer effect={loadout?.effect} />
      <div className="relative flex aspect-[5/7] flex-col p-5">
        <div className="flex items-center justify-between">
          <Logo className="h-6 w-auto" />
          <span className="font-mono text-[10px] tracking-[0.2em] text-frost/70">PLAYER CARD · S1</span>
        </div>
        <div className="mt-5 flex items-center gap-3">
          <Frame frame={loadout?.frame}>
            <Avatar profile={profile} size="lg" ring={loadout?.frame ? undefined : "story"} />
          </Frame>
          <div className="min-w-0">
            <p className="flex items-center gap-2">
              <span className={`type-title truncate text-3xl ${name.className}`} style={name.style} dir="auto">
                {profile.display_name}
              </span>
              <Badge badge={loadout?.badge} size={22} />
            </p>
            <p className="truncate font-mono text-xs text-frost/60">@{profile.username}</p>
          </div>
        </div>
        <div className="mt-auto">
          <p className="font-mono text-[10px] tracking-[0.2em] text-frost/60">GG SCORE</p>
          {score != null ? (
            <>
              <p className="num glow-pink text-[84px] leading-[0.9] tracking-tighter text-pink">{Math.round(score)}</p>
              {provisional && <p className="mt-1 font-mono text-[10px] font-bold tracking-[0.2em] text-cyan uppercase">Provisional · beta</p>}
            </>
          ) : (
            <Unranked variant="card" mine={mine} steamLinked={steamLinked} className="mt-2" />
          )}
          <div className="mt-3 grid grid-cols-3 border-t border-frost/15 pt-3">
            {(
              [
                ["Rank", rank ? `#${rank}` : null],
                ["Top", percentile != null ? `${(100 - percentile).toFixed(1)}%` : null],
                ["gg", String(gg)],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <p className="font-mono text-[9px] tracking-[0.2em] text-frost/55 uppercase">{k}</p>
                {v != null ? (
                  <p className="num text-base text-frost">{v}</p>
                ) : (
                  // Words, not a striped placeholder: says what unlocks the number.
                  <p className="pt-1 text-[11px] leading-tight font-bold text-frost/60">{mine && !steamLinked ? "Link Steam" : "After sync"}</p>
                )}
              </div>
            ))}
          </div>
          {type && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-void/40 px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.2em] text-cyan uppercase" style={{ boxShadow: "inset 0 0 0 1px rgb(25 230 255 / .5)" }}>
              <span className="live-dot size-1.5 rounded-full bg-cyan" />
              {type === "skilled" ? "Skilled player" : "Persistent player"}
            </p>
          )}
        </div>
      </div>
    </HoloCard>
  );
}
