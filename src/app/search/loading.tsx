import { Sk, SkeletonPage, SkHeadline, SkRow, SkTabs } from "@/components/skeleton/Skeleton";

export default function SearchLoading() {
  return (
    <SkeletonPage label="Find" className="mx-auto max-w-3xl">
      <SkHeadline eyebrow="Players · games · ranks">
        Find <span className="text-holo">yours.</span>
      </SkHeadline>
      <div className="glass mt-6 flex h-16 items-center gap-3 rounded-full px-6">
        <Sk round className="size-5" />
        <Sk className="h-4 w-40" />
      </div>
      <div className="mt-6">
        <SkTabs n={3} />
      </div>
      <Sk className="mt-6 mb-2 h-3 w-24" />
      <div className="grid gap-2 sm:grid-cols-2">
        {Array.from({ length: 8 }, (_, i) => (
          <SkRow key={i} />
        ))}
      </div>
    </SkeletonPage>
  );
}
