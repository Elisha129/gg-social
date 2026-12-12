import { Sk, SkeletonPage } from "@/components/skeleton/Skeleton";

export default function CreateLoading() {
  return (
    <SkeletonPage label="create" className="mx-auto max-w-2xl space-y-4">
      <Sk className="h-3 w-24" />
      <Sk className="h-14 w-56" />
      <div className="flex gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Sk key={i} className="h-10 w-24 rounded-full" />
        ))}
      </div>
      <div className="glass space-y-3 rounded-[28px] p-6">
        <Sk className="h-32 w-full rounded-2xl" />
        <Sk className="h-11 w-full rounded-full" />
      </div>
    </SkeletonPage>
  );
}
