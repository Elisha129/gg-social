import { Sk, SkeletonPage, SkHeadline } from "@/components/skeleton/Skeleton";

export default function AskLoading() {
  return (
    <SkeletonPage label="questions" className="mx-auto max-w-3xl">
      <SkHeadline eyebrow="Ask an Expert">
        Ask <span className="text-holo">the best.</span>
      </SkHeadline>
      <Sk className="mt-4 h-4 w-3/4" />
      <Sk className="mt-8 h-40 rounded-[28px]" />
      <div className="mt-8 flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Sk key={i} round className="h-7 w-24 shrink-0" />
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="glass space-y-2.5 rounded-[22px] p-5">
            <Sk className="h-4 w-4/5" />
            <Sk className="h-3 w-1/3 opacity-70" />
          </div>
        ))}
      </div>
    </SkeletonPage>
  );
}
