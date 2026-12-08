import { Sk, SkeletonPage, SkHeadline } from "@/components/skeleton/Skeleton";

export default function LockerLoading() {
  return (
    <SkeletonPage label="your Locker" className="mx-auto max-w-6xl">
      <SkHeadline eyebrow="Drops · cosmetics" size="text-[64px] sm:text-[96px]">
        Locker
      </SkHeadline>
      <Sk className="mt-4 h-4 w-2/3 max-w-prose" />
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-10">
          <div className="glass rounded-[28px] p-5 sm:p-6">
            <Sk className="h-3 w-20" />
            <Sk className="mt-3 h-12 w-24" />
            <Sk className="mt-4 h-2 w-full" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="glass space-y-3 rounded-[22px] p-4">
                <Sk className="aspect-square w-full rounded-2xl" />
                <Sk className="h-3.5 w-3/4" />
                <Sk round className="h-9 w-full" />
              </div>
            ))}
          </div>
        </div>
        <Sk className="hidden aspect-[5/7] w-full rounded-[28px] lg:block" />
      </div>
    </SkeletonPage>
  );
}
