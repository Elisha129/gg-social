import Link from "next/link";
import { headers } from "next/headers";
import { signOut } from "@/app/actions";
import { STATUS_REASON, statusReason } from "@/lib/data";
import { APPEALS_EMAIL } from "@/lib/policy";
import { createClient, getUserId } from "@/lib/supabase/server";

/** Paths a suspended or banned player can still open. */
const OPEN_WHILE_BLOCKED = ["/guidelines", "/login", "/signup", "/auth"];

const inFuture = (iso: string) => new Date(iso).getTime() > Date.now();

type Standing = { status: string; reason: string | null; until: string | null; blocked: boolean };

/**
 * Suspended and banned players see a clear blocked screen instead of the app.
 * Posting is also blocked in the database (RLS, migration 0007); this screen is the friendly half.
 */
export async function AccountGate({ children }: { children: React.ReactNode }) {
  const me = await getUserId();
  if (!me) return children;
  const path = (await headers()).get("x-gg-path") ?? "";
  if (OPEN_WHILE_BLOCKED.some((p) => path === p || path.startsWith(p + "/"))) return children;

  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select(`status, suspended_until, ${STATUS_REASON}`).eq("id", me).maybeSingle();
  if (!data || data.status === "active") return children;
  const until = data.suspended_until as string | null;
  const standing: Standing = {
    status: data.status,
    reason: statusReason(data),
    until,
    blocked: data.status === "banned" || !until || inFuture(until),
  };
  if (!standing.blocked) return children;
  return <Blocked s={standing} />;
}

function Blocked({ s }: { s: Standing }) {
  const banned = s.status === "banned";
  return (
    <div className="mx-auto grid min-h-[70svh] max-w-lg place-items-center">
      <section data-spot className="glass w-full rounded-[28px] p-8 shadow-[0_30px_80px_-30px_rgb(255_46_136/.45)]" aria-labelledby="blocked-title">
        <p className="flex items-center gap-2.5 font-mono text-xs font-bold tracking-[0.2em] text-pink uppercase">
          <span className="size-2 rounded-full bg-pink shadow-[0_0_12px_#ff2e88]" />
          {banned ? "Account banned" : "Account suspended"}
        </p>
        <h1 id="blocked-title" className="type-poster mt-3 text-5xl sm:text-6xl">
          {banned ? "You're out." : "Time out."}
        </h1>
        <p className="mt-4 text-frost/90">
          {banned
            ? "Your account was permanently banned for breaking the GG community guidelines. You can't post, comment, give gg or follow."
            : "Your account is suspended for breaking the GG community guidelines. While it lasts you can't post, comment, give gg or follow."}
        </p>
        <dl className="mt-5 grid gap-3 border-t border-frost/10 pt-4 text-sm">
          {s.reason && (
            <div>
              <dt className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">Reason</dt>
              <dd className="mt-1 text-frost">{s.reason}</dd>
            </div>
          )}
          {!banned && (
            <div>
              <dt className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">Ends</dt>
              <dd className="num mt-1 text-cyan">
                {s.until ? new Date(s.until).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Until reviewed"}
              </dd>
            </div>
          )}
        </dl>
        <p className="mt-5 text-sm text-muted">
          Think we got it wrong? Email <a href={`mailto:${APPEALS_EMAIL}`} className="text-frost underline">{APPEALS_EMAIL}</a> with
          your G TOKEN. A different person on the team reviews every appeal.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/guidelines" className="btn-ghost flex-1">Read the guidelines</Link>
          <form action={signOut} className="flex-1">
            <button className="btn-primary w-full">Log out</button>
          </form>
        </div>
      </section>
    </div>
  );
}
