import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { goOffAir } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { OnAirPlayer } from "@/components/OnAir";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PROFILE_LITE } from "@/lib/data";
import { ago } from "@/lib/format";
import { isOnAir, onAirCutoff, parseStream } from "@/lib/onair";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { GoLiveForm } from "./GoLiveForm";

export const metadata: Metadata = { title: "On Air" };

type Live = ProfileLite & { on_air_url: string; on_air_title: string | null; on_air_since: string };

export default async function OnAirPage() {
  const me = await getUserId();
  const supabase = await createClient();
  const [{ data: rows }, { data: mine }] = await Promise.all([
    supabase.from("profiles").select(`${PROFILE_LITE}, on_air_url, on_air_title, on_air_since`).gt("on_air_since", onAirCutoff()).not("on_air_url", "is", null).order("on_air_since", { ascending: false }).limit(40),
    me ? supabase.from("profiles").select("on_air_url, on_air_title, on_air_since").eq("id", me).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const live = ((rows ?? []) as Live[]).filter((p) => p.id !== me);
  const meLive = mine && isOnAir(mine.on_air_since) && mine.on_air_url;

  return (
    <div className="mx-auto max-w-5xl">
      <p className="flex items-center gap-2.5 font-mono text-xs font-bold tracking-[0.2em] text-pink uppercase">
        <span className="live-dot size-2 rounded-full bg-pink shadow-[0_0_12px_#ff2e88]" />
        {live.length ? `${live.length} live now` : "Live streams"}
      </p>
      <h1 className="type-poster mt-1.5 text-[44px] sm:mt-2 sm:text-[112px]">
        On <span className="text-holo">air.</span>
      </h1>

      {me && (
        <section data-spot className="glass mt-8 rounded-[28px] p-6 sm:p-8">
          {meLive ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-3">
                  <span className="onair-tag">On air</span>
                  <span className="text-sm text-muted">since {ago(mine.on_air_since!)} · ends by itself after 12 hours</span>
                </p>
                <form action={goOffAir}>
                  <button className="btn-ghost min-h-10 px-5 text-xs">End stream</button>
                </form>
              </div>
              <OnAirPlayer url={mine.on_air_url!} title={mine.on_air_title} since={mine.on_air_since!} />
            </div>
          ) : (
            <>
              <p className="eyebrow">Go live</p>
              <h2 className="type-poster mt-1 mb-6 text-5xl">Your stream, on GG.</h2>
              <GoLiveForm url={mine?.on_air_url ?? ""} title={mine?.on_air_title ?? ""} />
            </>
          )}
        </section>
      )}

      <section className="mt-12">
        <p className="eyebrow mb-4">Live now</p>
        {live.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((p, i) => {
              const s = parseStream(p.on_air_url);
              return (
                <li key={p.id} style={{ "--i": i } as React.CSSProperties} className="reveal">
                  <Link href={`/u/${p.username}`} data-spot className="glass press group block overflow-hidden rounded-[28px]">
                    <div className="relative grid aspect-video place-items-center bg-[radial-gradient(70%_90%_at_50%_30%,rgb(255_46_136/.35),rgb(139_61_255/.2)_50%,transparent_80%)]">
                      <Avatar profile={p} size="xl" ring="story" />
                      <span className="onair-tag absolute top-3 left-3">On air</span>
                      <span className="absolute right-3 bottom-3 rounded-full bg-void/60 px-3 py-1 font-mono text-[10px] tracking-[0.15em] text-frost/85 uppercase backdrop-blur-md">
                        {s?.platform ?? "Stream"} · {ago(p.on_air_since)}
                      </span>
                    </div>
                    <div className="px-5 py-4">
                      <p className="truncate font-semibold text-frost group-hover:text-holo">{p.on_air_title ?? "Live now"}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-xs text-muted">
                        {p.display_name}
                        {p.is_verified && <VerifiedBadge />}
                        <span>@{p.username}</span>
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon="gp"
            title="Nobody's on air."
            body={me ? "Live streams from Twitch, YouTube and Kick land here. Paste your link above to be the first." : "Live streams from Twitch, YouTube and Kick land here while players are live."}
            action={me ? undefined : { href: "/signup", label: "Create your player card" }}
          />
        )}
      </section>
    </div>
  );
}
