"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ago } from "@/lib/format";
import { toast } from "@/lib/toast";

/**
 * Steam sync status right where the score is: "Synced 3h ago · Sync now". One tap re-syncs
 * and the score refreshes, no trip to Settings.
 */
export function SyncChip({ syncedAt }: { syncedAt: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [at, setAt] = useState(syncedAt);
  const [now] = useState(() => Date.now());
  const stale = !at || now - new Date(at).getTime() > 3 * 86_400_000;
  return (
    <p className={`flex items-center gap-2 font-mono text-[11px] ${stale ? "text-frost" : "text-muted"}`}>
      <span className={`size-1.5 rounded-full ${pending ? "live-dot bg-cyan" : stale ? "bg-pink" : "bg-cyan"}`} aria-hidden />
      <span suppressHydrationWarning>{pending ? "Syncing Steam…" : at ? `Steam synced ${ago(at)} ago` : "Steam not synced yet"}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              const res = await fetch("/api/steam/sync", { method: "POST" });
              const data = (await res.json().catch(() => ({}))) as { error?: string; games?: number; achievements?: number };
              if (!res.ok) {
                toast({ text: data.error ?? "Sync failed. Try again in a minute.", tone: "error", action: { label: "Settings", run: () => router.push("/settings#steam-h") } });
                return;
              }
              setAt(new Date().toISOString());
              toast({ text: `Synced ${data.games ?? 0} games and ${data.achievements ?? 0} achievements` });
              router.refresh();
            } catch {
              toast({ text: "No connection. Try again.", tone: "error" });
            }
          })
        }
        className="font-display text-[11px] font-black tracking-[0.1em] text-cyan uppercase hover:text-frost disabled:opacity-50"
      >
        Sync now
      </button>
    </p>
  );
}
