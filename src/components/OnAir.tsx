"use client";

import { useSyncExternalStore } from "react";
import { parseStream } from "@/lib/onair";
import { ago } from "@/lib/format";

const subscribe = () => () => {};

/** The stream itself, inside GG. Twitch needs this site's host name, so it renders on the client. */
export function OnAirPlayer({ url, title, since }: { url: string; title: string | null; since: string }) {
  const host = useSyncExternalStore(subscribe, () => window.location.hostname, () => null);
  const stream = parseStream(url, host ?? "localhost");
  if (!stream) return null;

  return (
    <section className="relative overflow-hidden rounded-[28px] ring-1 ring-pink/40 shadow-[0_30px_90px_-30px_rgb(255_46_136/.55)]">
      <div className="relative aspect-video bg-abyss">
        {stream.embed && host ? (
          <iframe
            src={stream.embed}
            title={title ?? `${stream.channel} on ${stream.platform}`}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full"
          />
        ) : (
          <a href={stream.url} target="_blank" rel="noopener noreferrer" className="absolute inset-0 grid place-items-center bg-[radial-gradient(60%_80%_at_50%_40%,rgb(255_46_136/.25),transparent_70%)]">
            <span className="btn-primary">Watch on {stream.platform}</span>
          </a>
        )}
        <span className="onair-tag pointer-events-none absolute top-4 left-4">On air</span>
      </div>
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-none px-5 py-4">
        <div className="min-w-0">
          <p className="truncate font-semibold text-frost">{title ?? "Live now"}</p>
          <p className="font-mono text-xs text-muted">
            {stream.platform} · {stream.channel} · live {ago(since)}
          </p>
        </div>
        <a href={stream.url} target="_blank" rel="noopener noreferrer" className="eyebrow hover:text-frost">
          Open on {stream.platform} ↗
        </a>
      </div>
    </section>
  );
}
