import { Sk, SkeletonPage, SkHeadline } from "@/components/skeleton/Skeleton";

export default function OnAirLoading() {
  return (
    <SkeletonPage label="On Air" className="mx-auto max-w-4xl">
      <SkHeadline eyebrow="Live now">On air</SkHeadline>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Sk key={i} className="aspect-video w-full rounded-[22px]" />
        ))}
      </div>
    </SkeletonPage>
  );
}
