"use client";

import { useParams } from "next/navigation";
import { ViewTransition } from "react";
import { Sk, SkeletonPage, SkPost, SkTabs } from "@/components/skeleton/Skeleton";

/**
 * Profile skeleton. A client component only to read the username from the URL:
 * the avatar placeholder carries the same view transition name as the avatar
 * that was tapped, so the avatar flies into the header slot (morph) and then
 * hands over to the real one.
 */
export default function ProfileLoading() {
  const { username } = useParams<{ username: string }>();
  const name = decodeURIComponent(username ?? "").toLowerCase();
  return (
    <SkeletonPage label={`@${name}`} className="mx-auto max-w-6xl">
      <Sk className="-mx-4 -mt-6 h-56 rounded-none sm:mx-0 sm:mt-0 sm:h-80 sm:rounded-[32px]" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="relative -mt-12 flex flex-wrap items-end gap-x-5 gap-y-4 px-1 sm:-mt-20 sm:px-6">
            <ViewTransition name={`avatar-${name}`} share="morph" default="none">
              <span className="ring-holo relative inline-grid size-24 shrink-0 rounded-full bg-surface sm:size-36" />
            </ViewTransition>
            <div className="min-w-0 flex-1 space-y-3 pb-2 sm:basis-[22rem]">
              <Sk className="h-10 w-3/4 sm:h-14" />
              <p className="font-mono text-sm text-muted">@{name}</p>
            </div>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-[auto_1fr]">
            <Sk className="size-56 justify-self-center rounded-[28px] sm:size-60" />
            <div className="grid grid-cols-3 gap-3">
              <Sk className="col-span-3 h-32 rounded-[28px]" />
              <Sk className="h-24 rounded-[28px]" />
              <Sk className="h-24 rounded-[28px]" />
              <Sk className="h-24 rounded-[28px]" />
            </div>
          </div>
          <div className="mt-12">
            <SkTabs />
            <div className="mt-4 space-y-3">
              <SkPost />
              <SkPost />
            </div>
          </div>
        </div>
        <div className="hidden pt-10 lg:block">
          <Sk className="aspect-[5/7] w-full rounded-[28px]" />
        </div>
      </div>
    </SkeletonPage>
  );
}
