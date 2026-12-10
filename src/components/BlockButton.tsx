"use client";

import { useState, useTransition } from "react";
import { blockPlayer, unblockPlayer } from "@/app/account/actions";

/** Block / Unblock a player. Blocking asks once and says what it does. */
export function BlockButton({ targetId, username, blocked }: { targetId: string; username: string; blocked: boolean }) {
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const pill = "press inline-flex h-11 items-center justify-center rounded-full px-5 font-display text-xs font-black tracking-[0.1em] uppercase ring-1 ring-frost/15";
  if (blocked)
    return (
      <button type="button" disabled={pending} onClick={() => start(async () => void (await unblockPlayer(targetId, username)))} className={`${pill} text-frost hover:ring-frost/40`}>
        {pending ? "…" : "Unblock"}
      </button>
    );
  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} className={`${pill} text-muted hover:text-frost`}>
        Block
      </button>
    );
  return (
    <div role="alertdialog" aria-label={`Block @${username}?`} className="glass w-full rounded-[22px] p-4 text-sm sm:max-w-sm">
      <p className="font-bold">Block @{username}?</p>
      <p className="mt-1 text-frost/80">You stop following each other, you won&apos;t see their posts or replies, and they can&apos;t follow you, reply to you or send you an ALLY request. They aren&apos;t told.</p>
      {err && <p role="alert" className="mt-2 text-pink">{err}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => setAsking(false)} className="btn-ghost flex-1">Cancel</button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await blockPlayer(targetId, username);
              if (r.error) setErr(r.error);
              else setAsking(false);
            })
          }
          className="flex-1 rounded-full bg-pink px-4 font-bold text-void hover:bg-pink/90 disabled:opacity-50"
        >
          {pending ? "Blocking…" : "Block"}
        </button>
      </div>
    </div>
  );
}
