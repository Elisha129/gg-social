"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Link a Steam account and sync hours and achievements for the GG score. */
export function SteamLink({ steamId, syncedAt }: { steamId: string | null; syncedAt: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const run = (method: "POST" | "DELETE", url: string, body?: object) =>
    start(async () => {
      setMsg(null);
      try {
        const res = await fetch(url, {
          method,
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string; games?: number; achievements?: number };
        if (!res.ok) return setMsg({ ok: false, text: data.error ?? "Something went wrong. Try again." });
        setMsg({
          ok: true,
          text: method === "DELETE" ? "Steam unlinked. Your Steam data was deleted." : `Synced ${data.games ?? 0} games and ${data.achievements ?? 0} achievements.`,
        });
        setValue("");
        router.refresh();
      } catch {
        setMsg({ ok: false, text: "No connection. Try again." });
      }
    });

  return (
    <section data-spot data-keywords="steam sync link import score hours achievements" className="glass space-y-4 rounded-[28px] p-5 sm:p-6" aria-labelledby="steam-h">
      <div className="flex items-baseline justify-between">
        <h2 id="steam-h" className="eyebrow">
          Steam
        </h2>
        {steamId && <span className="num text-xs text-cyan">LINKED</span>}
      </div>
      <p className="text-sm text-muted">
        Your GG score comes from your Steam achievements: rarer unlocks count more, and it is compared with other players of the same game. We read
        your games, hours and achievements only. Your Steam game details must be public.
      </p>

      {steamId ? (
        <div className="space-y-3">
          <p className="font-mono text-sm">
            {steamId}
            {syncedAt && <span className="text-muted"> · last sync {new Date(syncedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={() => run("POST", "/api/steam/sync")} className="btn-primary">
              {pending ? "Syncing" : "Sync now"}
            </button>
            <button type="button" disabled={pending} onClick={() => run("DELETE", "/api/steam/link")} className="btn-ghost">
              Unlink and delete Steam data
            </button>
          </div>
        </div>
      ) : (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) run("POST", "/api/steam/link", { steam: value });
          }}
        >
          <label className="sr-only" htmlFor="steam-input">
            Steam ID64 or profile link
          </label>
          <input
            id="steam-input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="7656119... or steamcommunity.com/id/yourname"
            autoComplete="off"
            className="field-line flex-1"
          />
          <button type="submit" disabled={pending || !value.trim()} className="btn-primary">
            {pending ? "Linking" : "Link Steam"}
          </button>
        </form>
      )}

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`rounded-full px-4 py-2 text-sm ${msg.ok ? "bg-cyan/10 text-cyan" : "bg-pink/15 text-pink"}`}>
          {msg.text}
        </p>
      )}
    </section>
  );
}
