import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PROFILE_LITE } from "@/lib/data";
import { compact, num } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import {
  addWord, dismissFlag, hideContent, lock, removeWord, setStatus, setVerified,
} from "./actions";
import { CONTROL_COOKIE, passKey } from "./key";
import { Gate } from "./Gate";

export const metadata: Metadata = { title: "Control", robots: { index: false, follow: false } };

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "flags", label: "Flags" },
  { key: "pro", label: "PRO" },
  { key: "players", label: "Players" },
  { key: "words", label: "Words" },
] as const;
type Tab = (typeof TABS)[number]["key"];

type Stats = Record<string, number>;
type Flag = {
  id: number; profile_id: string; source: string; target_type: string; target_id: string;
  excerpt: string | null; matched_words: string[] | null; reason: string | null; created_at: string;
};
type Candidate = {
  profile_id: string; username: string; display_name: string; followers: number;
  gg_received: number; content_count: number; has_request: boolean;
};
type PlayerRow = ProfileLite & { status: string; suspended_until: string | null; status_reason: string | null };

/** Hidden admin panel. Not linked anywhere; anyone who is not an admin gets a plain 404. */
export default async function ControlPage({ searchParams }: PageProps<"/control">) {
  const me = await getUserId();
  if (!me) notFound();
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) notFound();

  // Second lock: a passcode of its own, set as ADMIN_PASSCODE on the server.
  if (process.env.ADMIN_PASSCODE) {
    const ok = (await cookies()).get(CONTROL_COOKIE)?.value === passKey(me);
    if (!ok) return <Gate />;
  }

  const sp = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "overview";
  const q = typeof sp.q === "string" ? sp.q.replace(/[^a-z0-9_ ]/gi, "").slice(0, 30) : "";
  const { data: stats } = await supabase.rpc("admin_stats");
  const s = (stats ?? {}) as Stats;
  const badge: Partial<Record<Tab, number>> = { flags: s.flags_open, pro: s.verification_pending };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2.5 font-mono text-xs font-bold tracking-[0.2em] text-cyan uppercase">
            <span className="live-dot size-2 rounded-full bg-cyan shadow-[0_0_12px_#19e6ff]" />
            Admin · restricted
          </p>
          <h1 className="type-poster mt-2 text-7xl sm:text-[120px]">
            Control <span className="text-holo">room.</span>
          </h1>
        </div>
        <form action={lock}>
          <button className="btn-ghost min-h-10 px-5 text-xs">Lock & exit</button>
        </form>
      </div>

      <nav className="mt-8 flex flex-wrap gap-1 rounded-[26px] bg-void/50 p-1.5 ring-1 ring-frost/10 backdrop-blur-xl sm:inline-flex sm:rounded-full" aria-label="Control sections">
        {TABS.map((t) => (
          <Link key={t.key} href={`/control?tab=${t.key}`} aria-current={tab === t.key ? "page" : undefined} className={`press flex shrink-0 items-center gap-2 rounded-full px-4 py-2 sm:px-5 font-display text-sm font-black tracking-[0.1em] uppercase ${tab === t.key ? "bg-frost text-void" : "text-muted hover:text-frost"}`}>
            {t.label}
            {!!badge[t.key] && (
              <span className="num rounded-full bg-pink px-1.5 text-[11px] text-white shadow-[0_0_14px_rgb(255_46_136/.6)]">{badge[t.key]}</span>
            )}
          </Link>
        ))}
      </nav>

      <div className="mt-8">
        {tab === "overview" && <Overview s={s} />}
        {tab === "flags" && <Flags />}
        {tab === "pro" && <Pro />}
        {tab === "players" && <Players q={q} />}
        {tab === "words" && <Words />}
      </div>
    </div>
  );
}

function Overview({ s }: { s: Stats }) {
  const groups: { title: string; hero: [string, number]; rows: [string, number][] }[] = [
    { title: "Players", hero: ["Total", s.users_total], rows: [["New · 7d", s.users_new_7d], ["Active · 7d", s.users_active_7d], ["PRO", s.users_verified]] },
    { title: "Content · 24h", hero: ["Posts", s.posts_24h], rows: [["GP's", s.gps_24h], ["Stories", s.stories_24h], ["Comments", s.comments_24h]] },
    { title: "All time", hero: ["Posts", s.posts_total], rows: [["GP's", s.gps_total], ["Stories live", s.stories_live]] },
    { title: "Safety", hero: ["Open flags", s.flags_open], rows: [["Suspended", s.users_suspended], ["Banned", s.users_banned], ["PRO requests", s.verification_pending]] },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {groups.map((g, i) => (
        <section key={g.title} data-spot style={{ "--i": i } as React.CSSProperties} className="glass reveal rounded-[28px] p-6 sm:p-7">
          <p className="eyebrow">{g.title}</p>
          <p className="mt-3 flex items-baseline gap-3">
            <span className={`num text-6xl sm:text-7xl ${i === 3 && g.hero[1] ? "text-pink" : "text-frost"}`}>{compact(g.hero[1] ?? 0)}</span>
            <span className="font-mono text-xs text-muted uppercase">{g.hero[0]}</span>
          </p>
          <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-frost/10 pt-4">
            {g.rows.map(([k, v]) => (
              <div key={k}>
                <dt className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">{k}</dt>
                <dd className="num mt-1 text-xl text-cyan">{num(v ?? 0)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

async function profilesById(ids: string[]) {
  if (!ids.length) return new Map<string, ProfileLite>();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select(PROFILE_LITE).in("id", ids);
  return new Map(((data ?? []) as ProfileLite[]).map((p) => [p.id, p]));
}

function Who({ p }: { p?: ProfileLite }) {
  if (!p) return <span className="text-muted">Unknown player</span>;
  return (
    <Link href={`/u/${p.username}`} className="flex min-w-0 items-center gap-3">
      <Avatar profile={p} size="md" />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 truncate font-semibold text-frost">
          {p.display_name}
          {p.is_verified && <VerifiedBadge />}
        </span>
        <span className="block truncate font-mono text-xs text-muted">@{p.username}</span>
      </span>
    </Link>
  );
}

const SMALL = "press rounded-full px-4 py-2 font-display text-[11px] font-black tracking-[0.1em] uppercase";

async function Flags() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("moderation_flags")
    .select("id, profile_id, source, target_type, target_id, excerpt, matched_words, reason, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(50);
  const flags = (data ?? []) as Flag[];
  if (!flags.length) return <Empty line="No open flags. All clean." />;
  const people = await profilesById([...new Set(flags.map((f) => f.profile_id))]);

  return (
    <ul className="space-y-3">
      {flags.map((f) => (
        <li key={f.id} data-spot className="glass rounded-[24px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Who p={people.get(f.profile_id)} />
            <span className="font-mono text-[11px] tracking-[0.15em] text-muted uppercase">
              {f.source === "auto" ? "Auto" : "Report"} · {f.target_type} · {new Date(f.created_at).toLocaleDateString("en-GB")}
            </span>
          </div>
          {f.excerpt && (
            <blockquote className="mt-4 rounded-2xl border-l-2 border-pink bg-abyss/60 px-4 py-3 text-frost/90">{f.excerpt}</blockquote>
          )}
          {(f.matched_words?.length || f.reason) && (
            <p className="mt-3 flex flex-wrap gap-2">
              {f.matched_words?.map((w) => (
                <span key={w} className="rounded-full bg-pink/15 px-3 py-1 font-mono text-xs text-pink ring-1 ring-pink/40">{w}</span>
              ))}
              {f.reason && <span className="text-sm text-muted">{f.reason}</span>}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {f.target_type !== "profile" && (
              <form action={hideContent}>
                <input type="hidden" name="type" value={f.target_type} />
                <input type="hidden" name="id" value={f.target_id} />
                <input type="hidden" name="flag" value={f.id} />
                <button className={`${SMALL} bg-frost text-void`}>Hide {f.target_type}</button>
              </form>
            )}
            <StatusForm target={f.profile_id} flag={f.id} tab="flags" status="suspended" days={7} label="Suspend 7d" tone="ghost" />
            <StatusForm target={f.profile_id} flag={f.id} tab="flags" status="banned" label="Ban" tone="danger" />
            <form action={dismissFlag}>
              <input type="hidden" name="flag" value={f.id} />
              <button className={`${SMALL} text-muted hover:text-frost`}>Dismiss</button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}

function StatusForm({ target, status, label, tone, tab, flag, days }: {
  target: string; status: string; label: string; tone: "ghost" | "danger" | "cyan"; tab: string; flag?: number; days?: number;
}) {
  const cls = {
    ghost: "bg-frost/10 text-frost ring-1 ring-inset ring-frost/15",
    danger: "bg-pink/15 text-pink ring-1 ring-inset ring-pink/40",
    cyan: "bg-cyan/15 text-cyan ring-1 ring-inset ring-cyan/40",
  }[tone];
  return (
    <form action={setStatus}>
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="tab" value={tab} />
      {flag && <input type="hidden" name="flag" value={flag} />}
      {days && <input type="hidden" name="days" value={days} />}
      <input type="hidden" name="reason" value={status === "active" ? "" : "Bad language"} />
      <button className={`${SMALL} ${cls}`}>{label}</button>
    </form>
  );
}

async function Pro() {
  const supabase = await createClient();
  const [{ data: reqs }, { data: cands }] = await Promise.all([
    supabase.from("verification_requests").select("id, profile_id, note, created_at").eq("status", "pending").order("created_at"),
    supabase.rpc("admin_verification_candidates", { lim: 20 }),
  ]);
  const requests = (reqs ?? []) as { id: number; profile_id: string; note: string | null; created_at: string }[];
  const candidates = ((cands ?? []) as Candidate[]).filter((c) => !c.has_request);
  const people = await profilesById(requests.map((r) => r.profile_id));

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section>
        <p className="eyebrow mb-3">Requests · {requests.length}</p>
        {requests.length ? (
          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.id} data-spot className="glass rounded-[24px] p-5">
                <Who p={people.get(r.profile_id)} />
                {r.note && <p className="mt-3 text-sm text-frost/80">{r.note}</p>}
                <div className="mt-4 flex gap-2">
                  <VerifyForm target={r.profile_id} request={r.id} verified label="Give PRO" />
                  <VerifyForm target={r.profile_id} request={r.id} verified={false} label="Reject" />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty line="No pending requests." />
        )}
      </section>
      <section>
        <p className="eyebrow mb-3">Top candidates</p>
        {candidates.length ? (
          <ol className="glass divide-y divide-frost/10 overflow-hidden rounded-[24px]">
            {candidates.map((c, i) => (
              <li key={c.profile_id} className="flex items-center gap-4 px-5 py-4">
                <span className="num w-6 text-muted">{i + 1}</span>
                <Link href={`/u/${c.username}`} className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-frost">{c.display_name}</span>
                  <span className="block truncate font-mono text-xs text-muted">
                    {compact(c.followers)} followers · {compact(c.gg_received)} gg · {c.content_count} posts
                  </span>
                </Link>
                <VerifyForm target={c.profile_id} verified label="PRO" />
              </li>
            ))}
          </ol>
        ) : (
          <Empty line="No candidates yet." />
        )}
      </section>
    </div>
  );
}

function VerifyForm({ target, request, verified, label }: { target: string; request?: number; verified: boolean; label: string }) {
  return (
    <form action={setVerified}>
      <input type="hidden" name="target" value={target} />
      {request && <input type="hidden" name="request" value={request} />}
      <input type="hidden" name="verified" value={verified ? "1" : "0"} />
      <button className={`${SMALL} ${verified ? "bg-cyan/15 text-cyan ring-1 ring-inset ring-cyan/40" : "text-muted hover:text-frost"}`}>{label}</button>
    </form>
  );
}

async function Players({ q }: { q: string }) {
  const supabase = await createClient();
  let query = supabase.from("profiles").select(`${PROFILE_LITE}, status, suspended_until, status_reason`).limit(40);
  query = q
    ? query.or(`username.ilike.*${q}*,display_name.ilike.*${q}*`).order("username")
    : query.neq("status", "active").order("updated_at", { ascending: false });
  const { data } = await query;
  const players = (data ?? []) as PlayerRow[];

  return (
    <>
      <form className="mb-5">
        <input type="hidden" name="tab" value="players" />
        <label data-spot className="glass flex h-14 items-center gap-3 rounded-full px-6 focus-within:shadow-[0_0_0_2px_var(--color-cyan),0_0_30px_rgb(25_230_255/.3)]">
          <input name="q" defaultValue={q} placeholder="Find a player by G Token or name" aria-label="Find a player" className="h-full flex-1 bg-transparent text-frost placeholder:text-muted/70 focus:outline-none" />
        </label>
      </form>
      <p className="eyebrow mb-3">{q ? `Results · ${players.length}` : "Suspended and banned"}</p>
      {players.length ? (
        <ul className="glass divide-y divide-frost/10 overflow-hidden rounded-[24px]">
          {players.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <Who p={p} />
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill p={p} />
                {p.status === "active" ? (
                  <>
                    <StatusForm target={p.id} tab="players" status="suspended" days={7} label="Suspend 7d" tone="ghost" />
                    <StatusForm target={p.id} tab="players" status="banned" label="Ban" tone="danger" />
                  </>
                ) : (
                  <StatusForm target={p.id} tab="players" status="active" label={p.status === "banned" ? "Unban" : "Unsuspend"} tone="cyan" />
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty line={q ? `Nobody matches "${q}".` : "Nobody is suspended or banned."} />
      )}
    </>
  );
}

function StatusPill({ p }: { p: PlayerRow }) {
  if (p.status === "active") return <span className="font-mono text-[11px] text-muted uppercase">Active</span>;
  const until = p.suspended_until ? ` · until ${new Date(p.suspended_until).toLocaleDateString("en-GB")}` : "";
  return (
    <span className={`rounded-full px-3 py-1 font-mono text-[11px] uppercase ring-1 ${p.status === "banned" ? "bg-pink/15 text-pink ring-pink/40" : "bg-frost/10 text-frost ring-frost/20"}`}>
      {p.status}{p.status === "suspended" ? until : ""}
    </span>
  );
}

async function Words() {
  const supabase = await createClient();
  const { data } = await supabase.from("banned_words").select("word").order("word");
  const words = (data ?? []) as { word: string }[];
  return (
    <section data-spot className="glass rounded-[28px] p-6 sm:p-8">
      <p className="eyebrow">Flag list · {words.length}</p>
      <p className="mt-2 max-w-lg text-sm text-muted">Posts and comments with these words are flagged for review. Nothing is hidden automatically.</p>
      <form action={addWord} className="mt-5 flex gap-2">
        <input name="word" required minLength={2} maxLength={40} pattern="[A-Za-z0-9 ]+" placeholder="Add a word" aria-label="Word to flag" className="field-line flex-1" />
        <button className="btn-primary min-h-13">Add</button>
      </form>
      {words.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2">
          {words.map((w) => (
            <li key={w.word}>
              <form action={removeWord} className="flex items-center gap-1 rounded-full bg-abyss/60 py-1 pr-1 pl-4 ring-1 ring-frost/10">
                <input type="hidden" name="word" value={w.word} />
                <span className="font-mono text-sm text-frost">{w.word}</span>
                <button aria-label={`Remove ${w.word}`} className="press grid size-7 place-items-center rounded-full text-muted hover:bg-pink/20 hover:text-pink">×</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Empty({ line }: { line: string }) {
  return <p className="glass rounded-[24px] px-6 py-10 text-center text-muted">{line}</p>;
}
