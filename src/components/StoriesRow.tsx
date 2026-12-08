import Link from "next/link";
import type { ProfileLite } from "@/lib/types";
import { Avatar } from "./Avatar";

/**
 * Stories tray: circles, holo ring = new, hairline = seen. Yours first:
 * tap the circle to watch your story, tap the "+" to add one.
 */
export function StoriesRow({
  me,
  mine = null,
  people,
}: {
  me: ProfileLite | null;
  mine?: { count: number } | null;
  people: { profile: ProfileLite; seen: boolean }[];
}) {
  const hasMine = Boolean(me && mine && mine.count > 0);
  return (
    <nav aria-label="Stories" className="no-scrollbar -mx-4 flex snap-x gap-5 overflow-x-auto px-4 pt-2 pb-4 sm:mx-0 sm:px-5">
      <div className="relative flex w-[68px] shrink-0 snap-start flex-col items-center gap-2">
        <Link
          href={hasMine ? `/stories/${me!.username}` : "/create?type=story"}
          aria-label={hasMine ? "Watch your story" : "Add to your story"}
          className="press rounded-full"
        >
          <Avatar profile={me} size="lg" ring={hasMine ? "story" : "seen"} />
        </Link>
        <Link
          href="/create?type=story"
          aria-label="Add to your story"
          className="press absolute top-[42px] -right-0.5 grid size-6 place-items-center rounded-full border-2 border-void bg-frost text-void"
        >
          <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden>
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" />
          </svg>
        </Link>
        <span className="w-full truncate text-center text-[11px] text-muted">Your story</span>
      </div>
      {people.map(({ profile, seen }) => (
        <Link
          key={profile.id}
          href={`/stories/${profile.username}`}
          aria-label={`${profile.display_name}'s story${seen ? "" : ", new"}`}
          className="press flex w-[68px] shrink-0 snap-start flex-col items-center gap-2"
        >
          <Avatar profile={profile} size="lg" ring={seen ? "seen" : "story"} />
          <span className={`w-full truncate text-center text-[11px] ${seen ? "text-muted" : "text-frost"}`}>{profile.username}</span>
        </Link>
      ))}
    </nav>
  );
}
