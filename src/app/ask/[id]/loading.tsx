import { Sk, SkeletonPage, SkRow } from "@/components/skeleton/Skeleton";

export default function QuestionLoading() {
  return (
    <SkeletonPage label="question" className="mx-auto max-w-2xl space-y-4">
      <Sk className="h-4 w-24" />
      <div className="glass space-y-3 rounded-[24px] p-6">
        <Sk className="h-3 w-32" />
        <Sk className="h-7 w-full" />
        <Sk className="h-7 w-3/4" />
      </div>
      {Array.from({ length: 4 }, (_, i) => (
        <SkRow key={i} trailing={false} />
      ))}
    </SkeletonPage>
  );
}
