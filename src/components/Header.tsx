import Link from "next/link";
import { getPings, splitPings } from "@/lib/data";
import { countUnseenDrops } from "@/lib/loadout";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { Dock } from "./Dock";
import { Logo } from "./Logo";

/** Signed in: slim top bar (logo + Pings) and the floating dock. Signed out: logo + auth links. */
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
  const newDrops = countUnseenDrops(supabase, userId);
  const [{ data: me }, pings] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name, avatar_url, is_verified").eq("id", userId).single<ProfileLite>(),
    getPings(supabase, userId, 30),
  ]);
  const fresh = splitPings(pings).today.length;
  const unseen = await newDrops;

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-frost/[.06] bg-void/60 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link href="/feed" className="shrink-0" aria-label="GG home">
            <Logo className="h-7 w-auto" />
          </Link>
          <nav className="ms-auto flex items-center gap-1" aria-label="Account">
            <Link
              href="/pings"
              className="press flex h-10 items-center gap-2 rounded-full px-3 font-display text-sm font-black tracking-[0.08em] uppercase hover:bg-raised"
              aria-label={`Pings, ${fresh} new today`}
            >
              Pings
              {fresh > 0 ? (
                <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-cyan px-1.5 text-xs text-void shadow-[0_0_14px_rgb(25_230_255/.6)]">{fresh}</span>
              ) : (
                <span className="num text-sm text-muted">0</span>
              )}
            </Link>
            <Link
              href="/locker"
              aria-label={unseen ? `Locker, ${unseen} new drop${unseen > 1 ? "s" : ""}` : "Locker"}
              className={`press flex h-10 items-center gap-2 rounded-full px-3 font-display text-sm font-black tracking-[0.08em] uppercase hover:bg-raised ${unseen ? "text-frost" : "text-muted hover:text-frost"}`}
            >
              {unseen ? (
                <>
                  <span className="live-dot size-2 rounded-full bg-pink shadow-[0_0_12px_rgb(255_46_136/.9)]" />
                  New drop
                </>
              ) : (
                "Locker"
              )}
            </Link>
            <Link
              href="/settings"
              className="press hidden h-10 items-center rounded-full px-3 font-display text-sm font-black tracking-[0.08em] text-muted uppercase hover:bg-raised hover:text-frost sm:flex"
            >
              Settings
            </Link>
          </nav>
        </div>
      </header>
      <Dock me={me ?? null} />
    </>
  );
}
