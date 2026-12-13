import Link from "next/link";
import { Suspense } from "react";
import { countPingsToday } from "@/lib/data";
import { countUnseenDrops } from "@/lib/loadout";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { signOut } from "@/app/actions";
import { Dock } from "./Dock";
import { LinkPending } from "./LinkPending";
import { Logo } from "./Logo";
import { PingBanner } from "./ux/PingBanner";

const NAV = "press relative flex h-10 items-center gap-2 rounded-full px-3 font-display text-sm font-black tracking-[0.08em] uppercase hover:bg-raised";

/**
 * Signed in: slim top bar (logo + Pings) and the floating dock. Signed out: logo + auth links.
 * Only the cheap profile read (the dock avatar) blocks the page; the Pings count and the
 * drop badge stream in behind Suspense so they never hold up the page or a server action.
 */
export async function Header() {
  const userId = await getUserId();

  if (!userId) {
    return (
      <header className="sticky top-0 z-30 border-b border-line/60 bg-void/60 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link href="/" className="shrink-0" aria-label="GG home">
            <Logo className="h-8 w-auto" />
          </Link>
          <nav className="ms-auto flex gap-2">
            <Link href="/login" className="btn-ghost min-h-10 px-5 text-xs">
              Log in
            </Link>
            <Link href="/signup" className="btn-primary min-h-10 px-5 text-xs">
              Sign up
            </Link>
          </nav>
        </div>
      </header>
    );
  }

  const supabase = await createClient();
  const { data: me } = await supabase.from("profiles").select("id, username, display_name, avatar_url, is_verified").eq("id", userId).single<ProfileLite>();

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-frost/[.06] bg-void/60 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link href="/feed" className="shrink-0" aria-label="GG home">
            <Logo className="h-7 w-auto" />
          </Link>
          <nav className="ms-auto flex items-center gap-1" aria-label="Account">
            <Link href="/pings" className={NAV}>
              Pings
              <Suspense fallback={<span aria-hidden className="sk count-pending" />}>
                <PingsCount userId={userId} />
              </Suspense>
              <LinkPending />
            </Link>
            <Suspense fallback={<LockerLink unseen={0} />}>
              <LockerBadge userId={userId} />
            </Suspense>
            <Link href="/settings" className={`${NAV} hidden text-muted hover:text-frost sm:flex`}>
              Settings
              <LinkPending />
            </Link>
            <form action={signOut}>
              <button aria-label="Log out" title="Log out" className={`${NAV} text-muted hover:text-frost`}>
                <svg viewBox="0 0 20 20" className="size-4" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M13 14l4-4-4-4M17 10H8" />
                </svg>
                <span className="hidden sm:inline">Log out</span>
              </button>
            </form>
          </nav>
        </div>
      </header>
      <Dock me={me ?? null} />
      <PingBanner />
    </>
  );
}

async function PingsCount({ userId }: { userId: string }) {
  const fresh = await countPingsToday(await createClient(), userId);
  return fresh > 0 ? (
    <span className="num rise grid h-6 min-w-6 place-items-center rounded-full bg-cyan px-1.5 text-xs text-void shadow-[0_0_14px_rgb(25_230_255/.6)]">
      {fresh}
      <span className="sr-only"> new today</span>
    </span>
  ) : (
    <span className="num text-sm text-muted">
      0<span className="sr-only"> new today</span>
    </span>
  );
}

async function LockerBadge({ userId }: { userId: string }) {
  return <LockerLink unseen={await countUnseenDrops(await createClient(), userId)} />;
}

function LockerLink({ unseen }: { unseen: number }) {
  return (
    <Link
      href="/locker"
      aria-label={unseen ? `Locker, ${unseen} new drop${unseen > 1 ? "s" : ""}` : "Locker"}
      className={`${NAV} ${unseen ? "text-frost" : "text-muted hover:text-frost"}`}
    >
      {unseen ? (
        <>
          <span className="live-dot size-2 rounded-full bg-pink shadow-[0_0_12px_rgb(255_46_136/.9)]" />
          New drop
        </>
      ) : (
        "Locker"
      )}
      <LinkPending />
    </Link>
  );
}
