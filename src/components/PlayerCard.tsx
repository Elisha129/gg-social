import { Avatar } from "./Avatar";
import { HoloCard } from "./HoloCard";
import { Logo } from "./Logo";
import type { ProfileLite } from "@/lib/types";

/** GG's signature object: a holographic player card with the one number that matters. */
export function PlayerCard({
  profile,
  score,
  percentile,
  rank,
  type,
  gg,
  className = "",
}: {
  profile: ProfileLite;
  score: number | null;
  percentile: number | null;
  rank: number | null;
  type: "skilled" | "persistent" | null;
  gg: number;
  className?: string;
}) {
  return (
    <HoloCard className={className}>
      <div className="flex aspect-[5/7] flex-col p-5">
        <div className="flex items-center justify-between">
          <Logo className="h-6 w-auto" />
          <span className="font-mono text-[10px] tracking-[0.2em] text-frost/70">PLAYER CARD · S1</span>
        </div>
        <div className="mt-5 flex items-center gap-3">
          <Avatar profile={profile} size="lg" ring="story" />
          <div className="min-w-0">
            <p className="type-title truncate text-3xl" dir="auto">
              {profile.display_name}
            </p>
            <p className="truncate font-mono text-xs text-frost/60">@{profile.username}</p>
          </div>
        </div>
        <div className="mt-auto">
          <p className="font-mono text-[10px] tracking-[0.2em] text-frost/60">GG SCORE</p>
          <p className="num glow-pink text-[84px] leading-[0.9] tracking-tighter text-pink">{score != null ? Math.round(score) : "—"}</p>
          <div className="mt-3 grid grid-cols-3 border-t border-frost/15 pt-3">
            {[
              ["Rank", rank ? `#${rank}` : "—"],
              ["Top", percentile != null ? `${(100 - percentile).toFixed(1)}%` : "—"],
              ["gg", String(gg)],
            ].map(([k, v]) => (
              <div key={k}>
                <p className="font-mono text-[9px] tracking-[0.2em] text-frost/55 uppercase">{k}</p>
                <p className="num text-base text-frost">{v}</p>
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
