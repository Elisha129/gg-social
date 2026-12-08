/**
 * Branded loading skeletons (v4 look). Server components, no data.
 * `data-skeleton` marks them for tests; the sheen stops under reduced motion (motion.css).
 */

export function Sk({ className = "", round = false, style }: { className?: string; round?: boolean; style?: React.CSSProperties }) {
  return <span aria-hidden className={`sk block ${round ? "sk-round" : ""} ${className}`} style={style} />;
}

/** Page frame: screen reader status + fast exit when the real content arrives. */
export function SkeletonPage({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div data-skeleton className={className} aria-busy="true">
      <p role="status" className="sr-only">
        Loading {label}
      </p>
      {children}
    </div>
  );
}

/** The page title is already known, so it is shown for real: instant meaning. */
/** Same box as <PageTitle> (44 px mobile, 112 px desktop), so the real title swaps in without a jump. */
export function SkHeadline({ eyebrow, children, size = "text-[44px] sm:text-[112px]" }: { eyebrow: string; children: React.ReactNode; size?: string }) {
  return (
    <div aria-hidden>
      <p className="eyebrow">{eyebrow}</p>
      <p className={`type-poster sk-text mt-1.5 sm:mt-2 ${size}`}>{children}</p>
    </div>
  );
}

/** One feed card placeholder, same paddings as PostCard. */
export function SkPost({ media = false }: { media?: boolean }) {
  return (
    <div className="glass overflow-hidden rounded-[22px]">
      <div className="flex gap-3.5 p-4 sm:p-5">
        <Sk round className="size-11 shrink-0" />
        <div className="min-w-0 flex-1 space-y-2.5 pt-1">
          <div className="flex items-center gap-2">
            <Sk className="h-3.5 w-28" />
            <Sk className="h-3 w-16 opacity-70" />
          </div>
          <Sk className="h-3.5 w-full" />
          <Sk className="h-3.5 w-4/5" />
          {media && <Sk className="mt-3 aspect-[4/3] w-full rounded-2xl" />}
          <div className="flex gap-2 pt-1">
            <Sk round className="h-7 w-14" />
            <Sk round className="h-7 w-16 opacity-70" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** A list row: avatar + two lines (search results, pings, match). */
export function SkRow({ trailing = true }: { trailing?: boolean }) {
  return (
    <div className="glass flex items-center gap-3 rounded-[20px] p-3.5">
      <Sk round className="size-9 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <Sk className="h-3.5 w-2/5" />
        <Sk className="h-3 w-3/5 opacity-70" />
      </div>
      {trailing && <Sk round className="h-8 w-16" />}
    </div>
  );
}

/** Pill tabs (feed, profile, find). */
export function SkTabs({ n = 2 }: { n?: number }) {
  return (
    <div className="inline-flex gap-1 rounded-full bg-void/50 p-1.5 ring-1 ring-frost/10">
      {Array.from({ length: n }, (_, i) => (
        <Sk key={i} round className={`h-9 ${i === 0 ? "w-24" : "w-24 opacity-60"}`} />
      ))}
    </div>
  );
}
