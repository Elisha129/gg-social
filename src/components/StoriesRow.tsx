import Link from "next/link";
import type { ProfileLite } from "@/lib/types";
import { Avatar } from "./Avatar";

/** Stories tray: circles, Cyan ring = new, Line ring = seen. Your own first with a "+". */
export function StoriesRow({ me, people }: { me: ProfileLite | null; people: { profile: ProfileLite; seen: boolean }[] }) {
  return (
    <div className="no-scrollbar -mx-4 flex snap-x gap-5 overflow-x-auto px-4 pt-2 pb-4 sm:mx-0 sm:px-5">
      <div className="flex w-[68px] shrink-0 snap-start flex-col items-center gap-2">
        <span className="relative">
          <Avatar profile={me} size="lg" ring="seen" />
          <span
            aria-hidden
            className="absolute -right-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full border-2 border-void bg-frost text-void"
          >
            <svg viewBox="0 0 24 24" className="size-3.5">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" />
            </svg>
          </span>
        </span>
        <span className="w-full truncate text-center text-[11px] text-muted">Your story</span>
      </div>
      {people.map(({ profile, seen }) => (
        <Link
          key={profile.id}
          href={`/u/${profile.username}`}
          className="press flex w-[68px] shrink-0 snap-start flex-col items-center gap-2"
        >
          <Avatar profile={profile} size="lg" ring={seen ? "seen" : "story"} />
          <span className={`w-full truncate text-center text-[11px] ${seen ? "text-muted" : "text-frost"}`}>{profile.username}</span>
        </Link>
      ))}
    </div>
  );
}
