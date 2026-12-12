import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PROFILE_LITE, statusReason } from "@/lib/data";
import { SUSPEND_DAYS } from "@/lib/policy";
import { createClient } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { setStatus, setVerified } from "./actions";

export const SMALL = "press rounded-full px-4 py-2 font-display text-[11px] font-black tracking-[0.1em] uppercase";
export const TONE = {
  ghost: "bg-frost/10 text-frost ring-1 ring-inset ring-frost/15",
  danger: "bg-pink/15 text-pink ring-1 ring-inset ring-pink/40",
  cyan: "bg-cyan/15 text-cyan ring-1 ring-inset ring-cyan/40",
  quiet: "text-muted hover:text-frost",
} as const;
const FIELD = "h-10 rounded-full bg-void/60 px-4 text-sm text-frost ring-1 ring-frost/15 placeholder:text-muted/70 focus:ring-cyan focus:outline-none";

export type PlayerRow = ProfileLite & {
  status: "active" | "suspended" | "banned";
  suspended_until: string | null;
  status_reason: string | null;
  created_at?: string;
};

export const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const dateTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** A suspension whose end date passed counts as active (the database agrees, see is_active()). */
export function effectiveStatus(p: Pick<PlayerRow, "status" | "suspended_until">) {
  if (p.status === "suspended" && p.suspended_until && new Date(p.suspended_until).getTime() < Date.now()) return "active";
  return p.status;
}

/** Flattens the profile_moderation embed (migration 0009) into status_reason, when it was selected. */
export function withReason<T>(row: T): T {
  if (!row || typeof row !== "object" || !("profile_moderation" in row)) return row;
  const { profile_moderation: _drop, ...rest } = row as T & { profile_moderation: unknown };
  void _drop;
  return { ...rest, status_reason: statusReason(row) } as T;
}

export async function profilesById<T extends ProfileLite = ProfileLite>(ids: string[], extra = "") {
  const clean = [...new Set(ids.filter(Boolean))];
  if (!clean.length) return new Map<string, T>();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select(PROFILE_LITE + extra).in("id", clean);
  return new Map(((data ?? []) as unknown as T[]).map((p) => [p.id, withReason(p)]));
}

export function Who({ p, size = "md" }: { p?: ProfileLite; size?: "sm" | "md" }) {
  if (!p) return <span className="text-muted">Unknown player</span>;
  return (
    <Link href={`/u/${p.username}`} className="flex min-w-0 items-center gap-3">
      <Avatar profile={p} size={size} />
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

export function StatusPill({ p }: { p: PlayerRow }) {
  const s = effectiveStatus(p);
  if (s === "active") return <span className="font-mono text-[11px] text-muted uppercase">Active</span>;
  const until = p.suspended_until ? ` · until ${date(p.suspended_until)}` : "";
  return (
    <span title={p.status_reason ?? undefined} className={`rounded-full px-3 py-1 font-mono text-[11px] uppercase ring-1 ${s === "banned" ? "bg-pink/15 text-pink ring-pink/40" : "bg-frost/10 text-frost ring-frost/20"}`}>
      {s}{s === "suspended" ? until : ""}
    </span>
  );
}

export function Empty({ line }: { line: string }) {
  return <p className="glass rounded-[24px] px-6 py-10 text-center text-muted">{line}</p>;
}

function Hidden({ v }: { v: Record<string, string | number | undefined | null> }) {
  return (
    <>
      {Object.entries(v).map(([k, val]) => (val === undefined || val === null || val === "" ? null : <input key={k} type="hidden" name={k} value={val} />))}
    </>
  );
}

/**
 * Every enforcement action for one player: suspend (reason + days), permanent ban (reason + confirm),
 * unsuspend / unban, give or remove the PRO tag, and a link to their audit history.
 * Lives in a <details> so long lists stay scannable.
 */
export function PlayerActions({ p, tab, flag, q, defaultReason = "" }: { p: PlayerRow; tab: string; flag?: number; q?: string; defaultReason?: string }) {
  const s = effectiveStatus(p);
  const base = { target: p.id, tab, flag, q };
  return (
    <details className="group/act w-full">
      <summary className={`${SMALL} ${TONE.ghost} inline-flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden`}>
        Actions <span aria-hidden className="transition-transform group-open/act:rotate-180">▾</span>
      </summary>
      <div className="mt-3 grid gap-3 rounded-[20px] bg-abyss/60 p-4 ring-1 ring-frost/10 lg:grid-cols-2">
        {s !== "banned" && (
          <form action={setStatus} className="grid gap-2">
            <Hidden v={{ ...base, status: "suspended" }} />
            <p className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">{s === "suspended" ? "Change suspension" : "Suspend"}</p>
            <input name="reason" required minLength={3} maxLength={300} defaultValue={defaultReason} placeholder="Reason (the player sees this)" aria-label="Suspension reason" data-key="s" className={FIELD} />
            <div className="flex gap-2">
              <select name="days" defaultValue="7" aria-label="Suspension length" className={`${FIELD} flex-1`}>
                {SUSPEND_DAYS.map((d) => <option key={d} value={d}>{d} {d === 1 ? "day" : "days"}</option>)}
              </select>
              <button className={`${SMALL} ${TONE.ghost}`}>Suspend</button>
            </div>
          </form>
        )}
        {s !== "banned" && (
          <form action={setStatus} className="grid gap-2">
            <Hidden v={{ ...base, status: "banned" }} />
            <p className="font-mono text-[10px] tracking-[0.15em] text-pink uppercase">Permanent ban</p>
            <input name="reason" required minLength={3} maxLength={300} defaultValue={defaultReason} placeholder="Reason (the player sees this)" aria-label="Ban reason" className={FIELD} />
            <div className="flex items-center gap-3">
              <label className="flex flex-1 items-center gap-2 text-xs text-muted">
                <input type="checkbox" required className="accent-[#ff2e88]" /> Permanent. Hides all their content.
              </label>
              <button className={`${SMALL} ${TONE.danger}`}>Ban</button>
            </div>
          </form>
        )}
        <div className="flex flex-wrap items-center gap-2 lg:col-span-2">
          {s !== "active" && (
            <form action={setStatus}>
              <Hidden v={{ ...base, status: "active", flag: undefined }} />
              <button className={`${SMALL} ${TONE.cyan}`}>{s === "banned" ? "Unban" : "Unsuspend"}</button>
            </form>
          )}
          <form action={setVerified}>
            <Hidden v={{ target: p.id, tab, q, verified: p.is_verified ? "0" : "1" }} />
            <button className={`${SMALL} ${p.is_verified ? TONE.quiet : TONE.cyan}`}>{p.is_verified ? "Remove PRO" : "Give PRO"}</button>
          </form>
          <Link href={`/control?tab=audit&player=${p.id}`} className={`${SMALL} ${TONE.quiet} ms-auto`}>History</Link>
        </div>
      </div>
    </details>
  );
}
