import Link from "next/link";

/** Where every "get a score" CTA goes. /setup is built by the Setup squad (step 5, GET RANKED). */
export const RANK_HREF = "/setup?step=rank";

type Props = {
  /** Show the CTA (only on your own card / screens). */
  mine?: boolean;
  /** Steam already linked: the score is on its way, the CTA becomes "Get ranked". */
  steamLinked?: boolean;
  className?: string;
};

function ctaLabel(steamLinked?: boolean) {
  return steamLinked ? "Get ranked" : "Link Steam to reveal";
}

function Seal({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 2.5l2 1.6 2.5-.4.9 2.4 2.4.9-.4 2.5 1.6 2-1.6 2 .4 2.5-2.4.9-.9 2.4-2.5-.4-2 1.6-2-1.6-2.5.4-.9-2.4-2.4-.9.4-2.5-1.6-2 1.6-2-.4-2.5 2.4-.9.9-2.4 2.5.4z" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M9 11.5V10a3 3 0 0 1 6 0v1.5M8.5 11.5h7v5h-7z" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

/** Tiny sealed bar that stands in for a missing number (rank, top %). Never a dash. */
export function SealedValue({ className = "", label = "Unranked" }: { className?: string; label?: string }) {
  return (
    <span role="img" aria-label={label} className={`sealed inline-block h-[0.9em] w-12 rounded-full align-middle ${className}`} />
  );
}

/** The CTA pill: Frost, one per sealed slot. Exported for layouts where the slot has no room (ScoreRing). */
export function RankCta({ steamLinked, size = "md", className = "" }: { steamLinked?: boolean; size?: "sm" | "md"; className?: string }) {
  return (
    <Link
      href={RANK_HREF}
      className={`press inline-flex items-center justify-center gap-1.5 rounded-full ${className} bg-frost font-display font-black tracking-[0.1em] text-void uppercase shadow-[0_0_24px_rgb(244_242_255/.25)] hover:bg-white ${
        size === "sm" ? "h-8 px-3.5 text-[11px]" : "h-10 px-5 text-xs"
      }`}
    >
      {ctaLabel(steamLinked)}
      <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden>
        <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" />
      </svg>
    </Link>
  );
}

/**
 * Designed "Unranked" state: a sealed holo slot where the GG score will land.
 * One component, four shapes:
 * - card:  the score bar on the player card
 * - ring:  the centre of the profile ScoreRing
 * - strip: a one-line banner (feed stat strip, Match, Ranks)
 * - row:   a ghost leaderboard row ("You · Unranked")
 */
export function Unranked({ variant, mine, steamLinked, className = "" }: Props & { variant: "card" | "ring" | "strip" | "row" }) {
  const sub = mine ? (steamLinked ? "Steam linked. Your first score lands within 24 h." : "Your GG score is sealed.") : "No GG score yet.";

  if (variant === "ring") {
    return (
      <div className={`flex flex-col items-center ${className}`}>
        <span className="sealed relative mt-2 grid h-16 w-36 place-items-center rounded-2xl">
          <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-[0.24em] text-frost uppercase">
            <Seal className="size-4 text-cyan" />
            Unranked
          </span>
        </span>
        <p className="mt-2 max-w-40 text-center text-[11px] leading-snug text-muted">{sub}</p>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div className={className}>
        <div className="sealed relative flex h-[76px] items-center justify-between gap-3 rounded-2xl px-4">
          <span>
            <span className="flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.24em] text-frost uppercase">
              <Seal className="size-4 text-cyan" />
              Unranked
            </span>
            <span className="mt-1 block text-[11px] text-frost/65">{sub}</span>
          </span>
          <span aria-hidden className="type-title text-5xl text-frost/15">?</span>
        </div>
        {mine && (
          <div className="relative mt-3">
            <RankCta steamLinked={steamLinked} size="sm" />
          </div>
        )}
      </div>
    );
  }

  if (variant === "row") {
    return (
      <div className={`sealed flex items-center gap-4 rounded-[20px] py-3 pr-3 pl-4 ${className}`}>
        <span className="num w-8 text-right text-lg text-muted">?</span>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className="font-display text-sm font-black tracking-[0.12em] uppercase">You</span>
          <span className="flex items-center gap-1 font-mono text-[10px] font-bold tracking-[0.2em] text-cyan uppercase">
            <Seal className="size-3.5" />
            Unranked
          </span>
        </span>
        {mine && <RankCta steamLinked={steamLinked} size="sm" />}
      </div>
    );
  }

  // strip
  return (
    <div className={`sealed flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[22px] px-4 py-3 ${className}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-void/50 ring-1 ring-frost/15">
        <Seal className="size-5 text-cyan" />
      </span>
      <span className="min-w-[11rem] flex-1">
        <span className="block font-mono text-[11px] font-bold tracking-[0.22em] text-frost uppercase">GG score · Unranked</span>
        <span className="block text-sm text-frost/70">{sub}</span>
      </span>
      {mine && <RankCta steamLinked={steamLinked} className="w-full sm:w-auto" />}
    </div>
  );
}
