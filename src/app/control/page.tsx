import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { PROFILE_LITE, STATUS_REASON } from "@/lib/data";
import { compact, num } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";
import { REPORT_CATEGORIES } from "@/app/report/categories";
import {
  addWord, dismissFlag, hideContent, lock, removeWord, setVerified, setVerifiedMany, updateDropSettings,
} from "./actions";
import { FlagHotkeys } from "./Hotkeys";

/** Flagged words in the excerpt get a highlight, so the reason for an auto flag is visible at a glance. */
function highlight(text: string, words: string[] | null) {
  const list = (words ?? []).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!list.length) return text;
  const re = new RegExp(`(${list.join("|")})`, "gi");
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-pink/30 px-0.5 text-frost">{part}</mark> : part));
}
import { DailyBars, NamedBars } from "./Charts";
import { CONTROL_COOKIE, passKey } from "./key";
import { Gate } from "./Gate";
import {
  Empty, PlayerActions, SMALL, StatusPill, TONE, Who, date, dateTime, effectiveStatus, profilesById, withReason, type PlayerRow,
} from "./ui";

export const metadata: Metadata = { title: "Control", robots: { index: false, follow: false } };

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "flags", label: "Flags" },
  { key: "pro", label: "PRO" },
  { key: "players", label: "Players" },
  { key: "audit", label: "Audit" },
  { key: "drops", label: "Drops" },
  { key: "words", label: "Words" },
] as const;
type Tab = (typeof TABS)[number]["key"];

type Stats = Record<string, number> & { series_days?: string[]; series_signups?: number[]; series_content?: number[]; series_gg?: number[]; series_flags?: number[] };
type Flag = {
  id: number; profile_id: string; source: string; target_type: string; target_id: string; category: string | null;
  excerpt: string | null; matched_words: string[] | null; reason: string | null; reporter_id: string | null; created_at: string;
};
type Candidate = {
  profile_id: string; username: string; display_name: string; followers: number;
  gg_received: number; content_count: number; has_request: boolean;
};
type Action = {
  id: number; admin_id: string | null; profile_id: string | null; action: string; reason: string | null;
  flag_id: number | null; details: Record<string, unknown> | null; created_at: string;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORY = Object.fromEntries(REPORT_CATEGORIES.map((c) => [c.id, c.label])) as Record<string, string>;
const KIND: Record<string, string> = { post: "POST", gp: "GP", story: "Story", comment: "Comment", profile: "Profile", question: "Question", answer: "Answer" };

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
  const filter = typeof sp.filter === "string" && ["suspended", "banned", "pro"].includes(sp.filter) ? sp.filter : "";
  const player = typeof sp.player === "string" && UUID_RE.test(sp.player) ? sp.player : "";
  const note = typeof sp.note === "string" ? sp.note.slice(0, 120) : "";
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

      <nav className="no-scrollbar mt-8 flex gap-1 overflow-x-auto rounded-full bg-void/50 p-1.5 ring-1 ring-frost/10 backdrop-blur-xl sm:inline-flex" aria-label="Control sections">
        {TABS.map((t) => (
          <Link key={t.key} href={`/control?tab=${t.key}`} aria-current={tab === t.key ? "page" : undefined} className={`press flex shrink-0 items-center gap-2 rounded-full px-4 py-2 sm:px-5 font-display text-sm font-black tracking-[0.1em] uppercase ${tab === t.key ? "bg-frost text-void" : "text-muted hover:text-frost"}`}>
            {t.label}
            {!!badge[t.key] && (
              <span className="num rounded-full bg-pink px-1.5 text-[11px] text-white shadow-[0_0_14px_rgb(255_46_136/.6)]">{badge[t.key]}</span>
            )}
          </Link>
        ))}
      </nav>

      {note && (
        <p role="status" className="mt-5 inline-flex items-center gap-2 rounded-full bg-cyan/10 px-4 py-2 text-sm text-cyan ring-1 ring-cyan/30">
          {note}
        </p>
      )}

      <div className="mt-8">
        {tab === "overview" && <Overview s={s} />}
        {tab === "flags" && <Flags />}
        {tab === "pro" && <Pro />}
        {tab === "players" && <Players q={q} filter={filter} />}
        {tab === "audit" && <Audit player={player} />}
        {tab === "drops" && <Drops />}
        {tab === "words" && <Words />}
      </div>
    </div>
  );
}

// --- Overview ----------------------------------------------------------------

function Overview({ s }: { s: Stats }) {
  const v = (k: string) => Number(s[k] ?? 0);
  const days = s.series_days ?? [];
  const groups: { title: string; hero: [string, number]; rows: [string, number][]; alert?: boolean }[] = [
    { title: "Players", hero: ["Total", v("users_total")], rows: [["New · today", v("users_new_24h")], ["New · 7d", v("users_new_7d")], ["Active · 7d", v("users_active_7d")]] },
    { title: "Live now", hero: ["ON AIR", v("on_air_now")], rows: [["Stories live", v("stories_live")], ["gg · 24h", v("gg_24h")], ["gg given", v("gg_total")]] },
    { title: "Safety", hero: ["Open flags", v("flags_open")], rows: [["Reports", v("flags_open_reports")], ["Suspended", v("users_suspended")], ["Banned", v("users_banned")]], alert: v("flags_open") > 0 },
    { title: "PRO tag", hero: ["Pending", v("verification_pending")], rows: [["PRO players", v("users_verified")], ["Mod actions · 7d", v("actions_7d")]] },
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {groups.map((g, i) => (
          <section key={g.title} data-spot style={{ "--i": i } as React.CSSProperties} className="glass reveal rounded-[28px] p-6 sm:p-7">
            <p className="eyebrow">{g.title}</p>
            <p className="mt-3 flex items-baseline gap-3">
              <span className={`num text-6xl sm:text-7xl ${g.alert ? "text-pink" : "text-frost"}`}>{compact(g.hero[1])}</span>
              <span className="font-mono text-xs text-muted uppercase">{g.hero[0]}</span>
            </p>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-frost/10 pt-4">
              {g.rows.map(([k, n]) => (
                <div key={k}>
                  <dt className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">{k}</dt>
                  <dd className="num mt-1 text-xl text-cyan">{num(n)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <section data-spot className="glass rounded-[28px] p-6 sm:p-7">
          <p className="eyebrow">Content by kind · all time</p>
          <div className="mt-5">
            <NamedBars rows={[
              { label: "POST's", value: v("posts_total") },
              { label: "GP's", value: v("gps_total") },
              { label: "Stories", value: v("stories_total") },
              { label: "Comments", value: v("comments_total") },
            ]} />
          </div>
          <p className="eyebrow mt-6">Last 24h</p>
          <div className="mt-3">
            <NamedBars rows={[
              { label: "POST's", value: v("posts_24h") },
              { label: "GP's", value: v("gps_24h") },
              { label: "Stories", value: v("stories_24h") },
              { label: "Comments", value: v("comments_24h") },
            ]} />
          </div>
        </section>
        <section data-spot className="glass rounded-[28px] p-6 sm:p-7">
          <p className="eyebrow">Trends</p>
          {days.length ? (
            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              <DailyBars label="Sign-ups" values={s.series_signups ?? []} days={days} />
              <DailyBars label="New content" values={s.series_content ?? []} days={days} />
              <DailyBars label="gg given" values={s.series_gg ?? []} days={days} />
              <DailyBars label="Flags" values={s.series_flags ?? []} days={days} />
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">Trends appear after migration 0007 is applied.</p>
          )}
        </section>
      </div>
    </div>
  );
}

// --- Flags -------------------------------------------------------------------

async function Flags() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("moderation_flags")
    .select("*")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(50);
  const flags = (data ?? []) as Flag[];
  if (!flags.length) return <Empty line="No open flags. All clean." />;
  const ids = flags.map((f) => f.profile_id);
  const answerIds = flags.filter((f) => f.target_type === "answer").map((f) => Number(f.target_id)).filter(Number.isInteger);
  const [people, reporters, { data: history }, { data: answerRows }] = await Promise.all([
    profilesById<PlayerRow>(ids, `, status, suspended_until, ${STATUS_REASON}`),
    profilesById(flags.map((f) => f.reporter_id ?? "")),
    supabase.from("moderation_actions").select("profile_id, action").in("profile_id", [...new Set(ids)]).in("action", ["suspend", "ban", "hide_content"]),
    answerIds.length ? supabase.from("expert_answers").select("id, question_id").in("id", answerIds) : Promise.resolve({ data: [] }),
  ]);
  const questionOf = new Map(((answerRows ?? []) as { id: number; question_id: number }[]).map((a) => [String(a.id), a.question_id]));
  const strikes = new Map<string, number>();
  for (const h of (history ?? []) as { profile_id: string }[]) strikes.set(h.profile_id, (strikes.get(h.profile_id) ?? 0) + 1);

  return (
    <>
    <FlagHotkeys />
    <ul className="space-y-3">
      {flags.map((f) => {
        const p = people.get(f.profile_id);
        const r = f.reporter_id ? reporters.get(f.reporter_id) : undefined;
        const n = strikes.get(f.profile_id) ?? 0;
        const contentHref = ["post", "gp", "story"].includes(f.target_type)
          ? `/post/${f.target_id}`
          : f.target_type === "question"
            ? `/ask/${f.target_id}`
            : f.target_type === "answer" && questionOf.has(f.target_id)
              ? `/ask/${questionOf.get(f.target_id)}`
              : f.target_type === "profile" && p
                ? `/u/${p.username}`
                : null;
        return (
          <li key={f.id} data-flag data-spot className="glass rounded-[24px] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Who p={p} />
              <span className="flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-[0.15em] text-muted uppercase">
                {p && <StatusPill p={p} />}
                <span className={n ? "text-pink" : ""}>{n} prior {n === 1 ? "action" : "actions"}</span>
                · {f.source === "auto" ? "Auto" : "Report"} · {KIND[f.target_type] ?? f.target_type} · {dateTime(f.created_at)}
              </span>
            </div>
            {f.excerpt && (
              <blockquote className="mt-4 rounded-2xl border-l-2 border-pink bg-abyss/60 px-4 py-3 break-words whitespace-pre-wrap text-frost/90" dir="auto">{highlight(f.excerpt, f.matched_words)}</blockquote>
            )}
            <p className="mt-3 flex flex-wrap items-center gap-2">
              {f.category && <span className="rounded-full bg-cyan/10 px-3 py-1 font-mono text-xs text-cyan ring-1 ring-cyan/30">{CATEGORY[f.category] ?? f.category}</span>}
              {f.matched_words?.map((w) => (
                <span key={w} className="rounded-full bg-pink/15 px-3 py-1 font-mono text-xs text-pink ring-1 ring-pink/40">{w}</span>
              ))}
              {f.reason && <span className="text-sm text-frost/80" dir="auto">“{f.reason}”</span>}
              {r && <span className="text-xs text-muted">reported by @{r.username}</span>}
              {contentHref && <Link href={contentHref} data-key="o" className="ms-auto text-xs text-muted underline hover:text-frost">Open</Link>}
            </p>
            <div className="mt-4 flex flex-wrap items-start gap-2">
              {f.target_type !== "profile" && (
                <form action={hideContent}>
                  <input type="hidden" name="type" value={f.target_type} />
                  <input type="hidden" name="id" value={f.target_id} />
                  <input type="hidden" name="flag" value={f.id} />
                  <input type="hidden" name="reason" value={f.category ? `Report: ${CATEGORY[f.category] ?? f.category}` : "Flag review"} />
                  <button data-key="h" className={`${SMALL} bg-frost text-void`}>Hide {KIND[f.target_type] ?? f.target_type}</button>
                </form>
              )}
              <form action={dismissFlag}>
                <input type="hidden" name="flag" value={f.id} />
                <button data-key="d" className={`${SMALL} ${TONE.quiet}`}>Dismiss</button>
              </form>
              {p && (
                <div className="basis-full">
                  <PlayerActions p={p} tab="flags" flag={f.id} defaultReason={f.category ? CATEGORY[f.category] ?? "" : f.matched_words?.length ? "Bad language" : ""} />
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
    </>
  );
}

// --- PRO ---------------------------------------------------------------------

async function Pro() {
  const supabase = await createClient();
  const [{ data: reqs }, { data: cands }] = await Promise.all([
    supabase.from("verification_requests").select("*").eq("status", "pending").order("created_at"),
    supabase.rpc("admin_verification_candidates", { lim: 20 }),
  ]);
  const requests = (reqs ?? []) as { id: number; profile_id: string; note: string | null; link?: string | null; created_at: string }[];
  const candidates = ((cands ?? []) as Candidate[]).filter((c) => !c.has_request);
  const people = await profilesById(requests.map((r) => r.profile_id));
  const stat = new Map(((cands ?? []) as Candidate[]).map((c) => [c.profile_id, c]));

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="eyebrow">Requests · {requests.length}</p>
          {requests.length > 1 && (
            <form id="pro-bulk" action={setVerifiedMany}>
              <button className={`${SMALL} ${TONE.cyan}`}>Give PRO to ticked</button>
            </form>
          )}
        </div>
        {requests.length ? (
          <ul className="space-y-3">
            {requests.map((r) => {
              const c = stat.get(r.profile_id);
              return (
                <li key={r.id} data-spot className="glass rounded-[24px] p-5">
                  <div className="flex items-center justify-between gap-3">
                    {requests.length > 1 && (
                      <input type="checkbox" name="pick" value={`${r.profile_id}:${r.id}`} form="pro-bulk" aria-label="Tick for bulk PRO" className="size-5 shrink-0 accent-[#19e6ff]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <Who p={people.get(r.profile_id)} />
                    </div>
                    <span className="font-mono text-[11px] text-muted">{date(r.created_at)}</span>
                  </div>
                  {c && (
                    <p className="mt-3 font-mono text-xs text-muted">
                      {compact(c.followers)} followers · {compact(c.gg_received)} gg · {c.content_count} posts
                    </p>
                  )}
                  {r.note && <p className="mt-3 text-sm break-words text-frost/85" dir="auto">{r.note}</p>}
                  {r.link && (
                    <a href={r.link} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 block truncate font-mono text-xs text-cyan underline">
                      {r.link}
                    </a>
                  )}
                  <form action={setVerified} className="mt-4 flex flex-wrap gap-2">
                    <input type="hidden" name="target" value={r.profile_id} />
                    <input type="hidden" name="request" value={r.id} />
                    <input type="hidden" name="tab" value="pro" />
                    <input name="note" maxLength={300} placeholder="Note (optional)" aria-label="Decision note" className="h-10 min-w-0 flex-1 rounded-full bg-void/60 px-4 text-sm ring-1 ring-frost/15 focus:ring-cyan focus:outline-none" />
                    <button name="verified" value="1" className={`${SMALL} ${TONE.cyan}`}>Give PRO</button>
                    <button name="verified" value="0" className={`${SMALL} ${TONE.quiet}`}>Reject</button>
                  </form>
                </li>
              );
            })}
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
                <form action={setVerified}>
                  <input type="hidden" name="target" value={c.profile_id} />
                  <input type="hidden" name="verified" value="1" />
                  <input type="hidden" name="tab" value="pro" />
                  <button className={`${SMALL} ${TONE.cyan}`}>PRO</button>
                </form>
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

// --- Players -----------------------------------------------------------------

async function Players({ q, filter }: { q: string; filter: string }) {
  const supabase = await createClient();
  let query = supabase.from("profiles").select(`${PROFILE_LITE}, status, suspended_until, created_at, ${STATUS_REASON}`).limit(50);
  if (q) query = query.or(`username.ilike.*${q}*,display_name.ilike.*${q}*`);
  if (filter === "suspended" || filter === "banned") query = query.eq("status", filter);
  if (filter === "pro") query = query.eq("is_verified", true);
  query = q ? query.order("username") : query.order("created_at", { ascending: false });
  const { data } = await query;
  const players = ((data ?? []) as unknown as PlayerRow[]).map(withReason);
  const chips = [["", "All"], ["suspended", "Suspended"], ["banned", "Banned"], ["pro", "PRO"]] as const;
  const href = (f: string) => `/control?tab=players${q ? `&q=${encodeURIComponent(q)}` : ""}${f ? `&filter=${f}` : ""}`;

  return (
    <>
      <form className="mb-4">
        <input type="hidden" name="tab" value="players" />
        {filter && <input type="hidden" name="filter" value={filter} />}
        <label data-spot className="glass flex h-14 items-center gap-3 rounded-full px-6 focus-within:shadow-[0_0_0_2px_var(--color-cyan),0_0_30px_rgb(25_230_255/.3)]">
          <input name="q" defaultValue={q} placeholder="Find a player by G TOKEN or name" aria-label="Find a player" className="h-full flex-1 bg-transparent text-frost placeholder:text-muted/70 focus:outline-none" />
        </label>
      </form>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter players">
        {chips.map(([f, label]) => (
          <Link key={label} href={href(f)} aria-current={filter === f ? "true" : undefined} className={`${SMALL} ${filter === f ? "bg-frost text-void" : TONE.ghost}`}>{label}</Link>
        ))}
      </div>
      <p className="eyebrow mb-3">{q ? `Results · ${players.length}` : filter ? `${chips.find((c) => c[0] === filter)?.[1]} · ${players.length}` : "Newest players"}</p>
      {players.length ? (
        <ul className="glass divide-y divide-frost/10 rounded-[24px]">
          {players.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <Who p={p} />
              <div className="flex flex-wrap items-center gap-3">
                {p.created_at && <span className="font-mono text-[11px] text-muted">Joined {date(p.created_at)}</span>}
                <StatusPill p={p} />
              </div>
              {effectiveStatus(p) !== "active" && p.status_reason && (
                <p className="basis-full text-sm text-muted">Reason: <span className="text-frost/85">{p.status_reason}</span></p>
              )}
              <PlayerActions p={p} tab="players" q={q} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty line={q ? `Nobody matches "${q}".` : "Nobody here."} />
      )}
    </>
  );
}

// --- Audit -------------------------------------------------------------------

const ACTION_LABEL: Record<string, string> = {
  suspend: "Suspended", unsuspend: "Unsuspended", ban: "Banned", unban: "Unbanned", verify: "Gave PRO", unverify: "Removed PRO",
  reject_pro: "Rejected PRO request", hide_content: "Hid content", restore_content: "Restored content", dismiss_flag: "Dismissed flag",
  drop_settings: "Changed drop settings",
};

function detailLine(a: Action) {
  const d = a.details ?? {};
  if (a.action === "suspend" && typeof d.until === "string") return `until ${date(d.until)}`;
  if (a.action === "drop_settings") {
    const after = d.after as { gg_per_drop?: number; weights?: Record<string, number> } | undefined;
    if (after) return `${after.gg_per_drop} gg per drop · ${Object.entries(after.weights ?? {}).map(([k, w]) => `${k} ${w}%`).join(" / ")}`;
  }
  if (a.action === "hide_content" || a.action === "restore_content") return `${KIND[String(d.type)] ?? "Content"} #${String(d.id ?? "")}`;
  return "";
}

async function Audit({ player }: { player: string }) {
  const supabase = await createClient();
  let query = supabase.from("moderation_actions").select("*").order("created_at", { ascending: false }).limit(100);
  if (player) query = query.eq("profile_id", player);
  const { data } = await query;
  const actions = (data ?? []) as Action[];
  const people = await profilesById(actions.flatMap((a) => [a.admin_id ?? "", a.profile_id ?? ""]));
  const who = player ? people.get(player) : undefined;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">{player ? `History · @${who?.username ?? "player"}` : "Every admin action · latest 100"}</p>
        {player && <Link href="/control?tab=audit" className={`${SMALL} ${TONE.quiet}`}>Show all</Link>}
      </div>
      {actions.length ? (
        <ol className="glass divide-y divide-frost/10 overflow-hidden rounded-[24px]">
          {actions.map((a) => {
            const target = a.profile_id ? people.get(a.profile_id) : undefined;
            const admin = a.admin_id ? people.get(a.admin_id) : undefined;
            const extra = detailLine(a);
            const tone = ["ban", "suspend", "hide_content"].includes(a.action) ? "text-pink" : ["verify", "unban", "unsuspend", "restore_content"].includes(a.action) ? "text-cyan" : "text-frost";
            return (
              <li key={a.id} className="grid gap-1 px-5 py-4 sm:grid-cols-[9rem_1fr_auto] sm:items-baseline sm:gap-4">
                <span className="font-mono text-[11px] text-muted">{dateTime(a.created_at)}</span>
                <span className="min-w-0">
                  <span className={`font-display text-sm font-black tracking-wide uppercase ${tone}`}>{ACTION_LABEL[a.action] ?? a.action}</span>
                  {target && (
                    <Link href={`/control?tab=audit&player=${target.id}`} className="ms-2 font-mono text-xs text-frost hover:underline">@{target.username}</Link>
                  )}
                  {extra && <span className="ms-2 font-mono text-xs text-muted">{extra}</span>}
                  {a.reason && <span className="mt-0.5 block text-sm text-frost/80" dir="auto">{a.reason}</span>}
                </span>
                <span className="font-mono text-[11px] text-muted">by @{admin?.username ?? "system"}</span>
              </li>
            );
          })}
        </ol>
      ) : (
        <Empty line="No admin actions yet." />
      )}
    </>
  );
}

// --- Drops -------------------------------------------------------------------

async function Drops() {
  const supabase = await createClient();
  const [{ data: settings }, { data: rar }] = await Promise.all([
    supabase.from("drop_settings").select("gg_per_drop").maybeSingle(),
    supabase.from("rarities").select("id, name, weight, sort").order("sort"),
  ]);
  const rarities = (rar ?? []) as { id: string; name: string; weight: number; sort: number }[];
  const gg = (settings as { gg_per_drop: number } | null)?.gg_per_drop ?? 25;
  if (!rarities.length) return <Empty line="Drop settings are not set up in the database yet." />;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <form action={updateDropSettings} data-spot className="glass rounded-[28px] p-6 sm:p-8">
        <p className="eyebrow">Drop settings</p>
        <p className="mt-2 max-w-md text-sm text-muted">
          A player earns one drop for every set number of gg received. Each drop rolls a rarity with these odds.
          Changes apply to the next drop and are written to the audit log.
        </p>
        <label className="mt-6 block space-y-2">
          <span className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">gg per drop</span>
          <input name="gg_per_drop" type="number" min={1} max={10000} step={1} required defaultValue={gg} className="field-line num w-40 text-2xl" />
        </label>
        <fieldset className="mt-6 grid gap-3">
          <legend className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">Rarity odds (must add up to 100%)</legend>
          {rarities.map((r) => (
            <label key={r.id} className="flex items-center gap-3">
              <span className="w-32 font-display text-sm font-black tracking-wide uppercase">{r.name}</span>
              <input name={`w_${r.id}`} type="number" min={0} max={100} step={0.01} required defaultValue={Number(r.weight)} aria-label={`${r.name} odds in percent`} className="field-line num w-28 text-lg" />
              <span className="font-mono text-sm text-muted">%</span>
            </label>
          ))}
        </fieldset>
        <button className="btn-primary mt-7">Save drop settings</button>
      </form>
      <section data-spot className="glass rounded-[28px] p-6 sm:p-8">
        <p className="eyebrow">Live odds</p>
        <p className="mt-3 flex items-baseline gap-3">
          <span className="num text-6xl text-frost">{gg}</span>
          <span className="font-mono text-xs text-muted uppercase">gg per drop</span>
        </p>
        <div className="mt-6">
          <NamedBars rows={rarities.map((r) => ({ label: r.name, value: Number(r.weight) }))} suffix="%" />
        </div>
      </section>
    </div>
  );
}

// --- Words -------------------------------------------------------------------

async function Words() {
  const supabase = await createClient();
  const { data } = await supabase.from("banned_words").select("word").order("word");
  const words = (data ?? []) as { word: string }[];
  return (
    <section data-spot className="glass rounded-[28px] p-6 sm:p-8">
      <p className="eyebrow">Flag list · {words.length}</p>
      <p className="mt-2 max-w-lg text-sm text-muted">Posts and comments with these words are flagged for review. Nothing is hidden or suspended automatically.</p>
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
