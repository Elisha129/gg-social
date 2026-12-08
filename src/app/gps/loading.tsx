import { Sk, SkeletonPage } from "@/components/skeleton/Skeleton";

/** GP's: the 9:16 stage with the action rail, so the swap to video is seamless. */
export default function GpsLoading() {
  return (
    <SkeletonPage label="GP's" className="fixed inset-x-0 top-14 bottom-0 z-0 bg-void">
      <div className="absolute inset-x-0 top-0 z-10 flex justify-center gap-2 pt-3">
        <Sk round className="h-8 w-24" />
        <Sk round className="h-8 w-24 opacity-60" />
      </div>
      <div className="flex h-full justify-center">
        <div className="relative h-full w-full overflow-hidden sm:mt-14 sm:mb-[100px] sm:h-[calc(100%-156px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[32px] sm:ring-1 sm:ring-frost/10">
          <Sk className="absolute inset-0 rounded-none" />
          <div className="absolute right-3 bottom-28 flex flex-col items-center gap-5 sm:bottom-8">
            {[0, 1, 2, 3].map((i) => (
              <Sk key={i} round className="size-[52px]" />
            ))}
          </div>
          <div className="absolute right-20 bottom-28 left-4 space-y-2.5 sm:bottom-8">
            <Sk className="h-5 w-40" />
            <Sk className="h-3.5 w-full" />
            <Sk round className="h-7 w-32" />
          </div>
        </div>
      </div>
    </SkeletonPage>
  );
}
