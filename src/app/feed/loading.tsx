import { Sk, SkeletonPage, SkPost, SkTabs } from "@/components/skeleton/Skeleton";
import { RailSkeleton, StoriesSkeleton, TickerSkeleton } from "./skeletons";

/** Feed: greeting, ticker, stories, tabs, composer, three cards; desktop rail. */
export default function FeedLoading() {
  return (
    <SkeletonPage label="your feed" className="grid gap-10 lg:grid-cols-[minmax(0,640px)_330px] lg:justify-center">
      <div className="min-w-0">
        <div className="mb-6">
          <p className="eyebrow">Season 1 · live</p>
          <p className="type-poster sk-text mt-3 text-[64px] sm:text-[96px]">
            Good game,
            <br />
            <Sk className="mt-2 h-[52px] w-56 sm:h-[78px] sm:w-80" />
          </p>
        </div>
        <div className="-mx-4 mb-6 sm:mx-0">
          <TickerSkeleton />
        </div>
        <StoriesSkeleton />
        <div className="mb-4 py-3">
          <SkTabs />
        </div>
        <div className="space-y-3">
          <div className="glass flex gap-3.5 rounded-[22px] p-4 sm:p-5">
            <Sk round className="size-11 shrink-0" />
            <Sk className="mt-2.5 h-5 w-1/2" />
          </div>
          <SkPost media />
          <SkPost />
          <SkPost />
        </div>
      </div>
      <RailSkeleton />
    </SkeletonPage>
  );
}
