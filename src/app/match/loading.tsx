import { SkeletonPage, SkHeadline, SkRow, Sk } from "@/components/skeleton/Skeleton";

export default function MatchLoading() {
  return (
    <SkeletonPage label="matches" className="mx-auto max-w-4xl">
      <SkHeadline eyebrow="Rivals · teammates">
        Match <span className="text-holo">up.</span>
      </SkHeadline>
      <Sk className="mt-4 h-4 w-3/4 max-w-prose" />
      {[0, 1].map((s) => (
        <section key={s} className="mt-12">
          <Sk className="h-10 w-48" />
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <SkRow key={i} />
            ))}
          </div>
        </section>
      ))}
    </SkeletonPage>
  );
}
