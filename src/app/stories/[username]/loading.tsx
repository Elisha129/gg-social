import { Sk, SkeletonPage } from "@/components/skeleton/Skeleton";

export default function StoryLoading() {
  return (
    <SkeletonPage label="story" className="fixed inset-0 z-50 grid place-items-center bg-void">
      <Sk className="aspect-[9/16] h-[86vh] max-w-full rounded-[28px]" />
    </SkeletonPage>
  );
}
