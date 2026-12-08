import { Sk, SkeletonPage, SkHeadline, SkRow } from "@/components/skeleton/Skeleton";

export default function PingsLoading() {
  return (
    <SkeletonPage label="Pings" className="mx-auto max-w-2xl">
      <SkHeadline eyebrow="What happened while you played">
        Pings<span className="text-holo">.</span>
      </SkHeadline>
      <div className="mt-6 flex items-center gap-5 rounded-[28px] p-6 ring-1 ring-frost/15" style={{ background: "linear-gradient(135deg, rgb(255 46 136 / .14), rgb(139 61 255 / .14) 50%, rgb(25 230 255 / .1))" }}>
        <Sk round className="size-24 shrink-0" />
        <div className="flex-1 space-y-2.5">
          <Sk className="h-7 w-40" />
          <Sk className="h-3.5 w-full" />
        </div>
      </div>
      <Sk className="mt-8 mb-3 h-3 w-16" />
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, i) => (
          <SkRow key={i} trailing={false} />
        ))}
      </div>
    </SkeletonPage>
  );
}
