import { Sk, SkeletonPage, SkRow } from "@/components/skeleton/Skeleton";

export default function PostLoading() {
  return (
    <SkeletonPage label="post" className="mx-auto max-w-2xl space-y-4">
      <Sk className="h-4 w-28" />
      <div className="glass flex gap-3.5 rounded-[22px] p-5">
        <Sk round className="size-11 shrink-0" />
        <div className="flex-1 space-y-2.5">
          <Sk className="h-4 w-1/2" />
          <Sk className="h-3.5 w-full" />
          <Sk className="h-3.5 w-4/5" />
          <Sk className="mt-3 h-48 w-full rounded-2xl" />
        </div>
      </div>
      <Sk className="h-3 w-20" />
      {Array.from({ length: 3 }, (_, i) => (
        <SkRow key={i} trailing={false} />
      ))}
    </SkeletonPage>
  );
}
