import { Sk } from "@/components/skeleton/Skeleton";

/** Fallbacks for the feed parts that stream in after the post list. Same boxes, no layout shift. */

export function StoriesSkeleton() {
  return (
    <div className="no-scrollbar -mx-4 flex gap-5 overflow-hidden px-4 pt-2 pb-4 sm:mx-0 sm:px-5" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex w-[68px] shrink-0 flex-col items-center gap-2" style={{ opacity: 1 - i * 0.12 }}>
          <Sk round className="size-16" />
          <Sk className="my-[3px] h-2.5 w-12" />
        </div>
      ))}
    </div>
  );
}

export function RailSkeleton() {
  return (
    <aside className="hidden space-y-6 self-start lg:block" aria-hidden>
      <Sk className="aspect-[5/7] w-full rounded-[28px]" />
      <div className="grid grid-cols-2 gap-2">
        <Sk className="h-20 rounded-[22px]" />
        <Sk className="h-20 rounded-[22px]" />
      </div>
      <Sk className="h-28 rounded-[22px]" />
      <Sk className="h-64 rounded-[22px]" />
    </aside>
  );
}

export function TickerSkeleton() {
  return (
    <div className="border-y border-line/80 bg-void/40 px-6 py-2.5" aria-hidden>
      <Sk className="h-5 w-full rounded-full opacity-70" />
    </div>
  );
}
