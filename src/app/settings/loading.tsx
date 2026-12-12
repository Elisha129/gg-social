import { Sk, SkeletonPage, SkHeadline } from "@/components/skeleton/Skeleton";

export default function SettingsLoading() {
  return (
    <SkeletonPage label="settings" className="mx-auto max-w-6xl">
      <SkHeadline eyebrow="Settings · your player card">
        Edit <span className="text-holo">card.</span>
      </SkHeadline>
      <Sk className="mt-6 h-12 w-full rounded-full" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="glass space-y-3 rounded-[28px] p-6">
              <Sk className="h-3 w-28" />
              <Sk className="h-11 w-full rounded-full" />
              <Sk className="h-11 w-full rounded-full" />
            </div>
          ))}
        </div>
        <Sk className="hidden h-[520px] rounded-[28px] lg:block" />
      </div>
    </SkeletonPage>
  );
}
