"use client";

import { useOptimistic, useTransition } from "react";
import { toggleFollow } from "@/app/actions";

export function FollowButton({
  targetId,
  following,
  followsMe,
}: {
  targetId: string;
  following: boolean;
  followsMe: boolean;
}) {
  const [on, setOn] = useOptimistic(following);
  const [pending, startTransition] = useTransition();
  const label = on ? (followsMe ? "Friends · Unfollow" : "Following · Unfollow") : followsMe ? "Follow back" : "Follow";

  return (
    <button
      type="button"
      disabled={pending}
      className={on ? "btn-ghost" : "btn-primary"}
      onClick={() =>
        startTransition(async () => {
          setOn(!on);
          await toggleFollow(targetId, !on);
        })
      }
    >
      {label}
    </button>
  );
}
