"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient, getUserId } from "@/lib/supabase/server";
import { CONTROL_COOKIE, passKey } from "./key";

/**
 * Throws a 404 unless the caller is a signed-in admin. The panel stays invisible to everyone else.
 * When ADMIN_PASSCODE is set, the passcode cookie (signed to this account) is required too, so a
 * stolen session alone cannot call admin actions. Every RPC also re-checks is_admin() in the database.
 */
async function requireAdmin({ passcode = true } = {}) {
  const me = await getUserId();
  if (!me) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  if (!data) notFound();
  if (passcode && process.env.ADMIN_PASSCODE) {
    const ok = (await cookies()).get(CONTROL_COOKIE)?.value === passKey(me);
    if (!ok) redirect("/control");
  }
  return { me, supabase };
}

const TABS = new Set(["overview", "flags", "pro", "players", "audit", "drops", "words"]);

/** Back to the tab with a one-line result. `extra` keeps search params such as the player query. */
function back(tab: string, note?: string, extra?: Record<string, string>): never {
  const t = TABS.has(tab) ? tab : "overview";
  const sp = new URLSearchParams({ tab: t, ...extra });
  if (note) sp.set("note", note.slice(0, 120));
  revalidatePath("/control");
  redirect(`/control?${sp}`);
}

/** Database errors become short admin-facing lines; anything unknown stays generic. */
function explain(message: string | undefined) {
  if (!message) return "Done.";
  const known = [
    "reason required", "suspension needs an end date", "cannot change your own status",
    "remove admin rights first", "no such player", "odds must add up to 100", "gg per drop out of range",
    "odds out of range", "no such content",
  ];
  const hit = known.find((k) => message.includes(k));
  return hit ? `Not saved: ${hit}.` : "Not saved. Try again.";
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (form: FormData, key: string, max = 300) => String(form.get(key) ?? "").trim().slice(0, max);
const keep = (form: FormData) => {
  const q = str(form, "q", 30);
  return q ? { q } : undefined;
};

export type GateState = { error?: string };

export async function unlock(_: GateState, form: FormData): Promise<GateState> {
  const { me } = await requireAdmin({ passcode: false });
  const code = String(form.get("code") ?? "");
  if (!process.env.ADMIN_PASSCODE || code !== process.env.ADMIN_PASSCODE) return { error: "Wrong passcode." };
  (await cookies()).set(CONTROL_COOKIE, passKey(me), {
    httpOnly: true,
    sameSite: "strict",
    secure: true,
    path: "/control",
    maxAge: 60 * 60 * 8,
  });
  redirect("/control");
}

export async function lock() {
  (await cookies()).delete({ name: CONTROL_COOKIE, path: "/control" });
  redirect("/feed");
}

/**
 * Suspend (reason + days), ban (reason, permanent), or set back to active.
 * form: target, status, reason, days, flag?, tab
 */
export async function setStatus(form: FormData) {
  const { supabase } = await requireAdmin();
  const tab = str(form, "tab", 20) || "flags";
  const target = str(form, "target", 40);
  const status = str(form, "status", 12);
  if (!UUID_RE.test(target) || !["active", "suspended", "banned"].includes(status)) back(tab, "Not saved.");
  const days = Math.min(365, Math.max(0, Math.floor(Number(form.get("days")) || 0)));
  if (status === "suspended" && !days) back(tab, "Pick how long the suspension lasts.", keep(form));
  const reason = str(form, "reason", 300);
  if (status !== "active" && reason.length < 3) back(tab, "Write a reason first.", keep(form));
  const flag = Number(form.get("flag")) || null;

  const { error } = await supabase.rpc("admin_set_status", {
    target,
    new_status: status,
    reason: reason || null,
    until: status === "suspended" ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
    flag,
  });
  const done = { active: "Player is active again.", suspended: `Suspended for ${days} days.`, banned: "Player banned." }[status];
  back(tab, error ? explain(error.message) : done, keep(form));
}

/** Grant or revoke the PRO tag, or approve / reject a request. form: target, verified (1|0), request?, note?, tab */
export async function setVerified(form: FormData) {
  const { supabase } = await requireAdmin();
  const tab = str(form, "tab", 20) || "pro";
  const target = str(form, "target", 40);
  if (!UUID_RE.test(target)) back(tab, "Not saved.");
  const verified = form.get("verified") === "1";
  const request = Number(form.get("request")) || null;
  const { error } = await supabase.rpc("admin_set_verified", {
    target,
    verified,
    request,
    note: str(form, "note", 300) || null,
  });
  const done = verified ? "PRO tag given." : request ? "Request rejected." : "PRO tag removed.";
  back(tab, error ? explain(error.message) : done, keep(form));
}

/** Bulk PRO: approve every ticked request in one go. form: pick = "<profile uuid>:<request id>" (repeated). */
export async function setVerifiedMany(form: FormData) {
  const { supabase } = await requireAdmin();
  const picks = form
    .getAll("pick")
    .map(String)
    .slice(0, 50)
    .map((v) => v.split(":"))
    .filter(([t, r]) => UUID_RE.test(t ?? "") && /^\d{1,18}$/.test(r ?? ""));
  if (!picks.length) back("pro", "Tick at least one request.");
  let ok = 0;
  let firstError: string | undefined;
  for (const [target, request] of picks) {
    const { error } = await supabase.rpc("admin_set_verified", { target, verified: true, request: Number(request), note: null });
    if (error) firstError ??= error.message;
    else ok++;
  }
  back("pro", firstError ? `${ok} of ${picks.length} given PRO. ${explain(firstError)}` : `PRO tag given to ${ok} player${ok === 1 ? "" : "s"}.`);
}

export async function hideContent(form: FormData) {
  const { supabase } = await requireAdmin();
  const type = str(form, "type", 12);
  const id = Number(form.get("id"));
  if (!["post", "gp", "story", "comment", "question", "answer"].includes(type) || !Number.isInteger(id)) back("flags", "Not saved.");
  const { error } = await supabase.rpc("admin_set_content_status", {
    content_type: type,
    content_id: id,
    new_status: str(form, "status", 10) === "visible" ? "visible" : "hidden",
    reason: str(form, "reason", 300) || "Flag review",
    flag: Number(form.get("flag")) || null,
  });
  back("flags", error ? explain(error.message) : "Content hidden.");
}

export async function dismissFlag(form: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("admin_dismiss_flag", { flag: Number(form.get("flag")) });
  back("flags", error ? explain(error.message) : "Flag dismissed.");
}

export async function addWord(form: FormData) {
  const { supabase } = await requireAdmin();
  const word = str(form, "word", 40).toLowerCase();
  if (word) await supabase.from("banned_words").insert({ word });
  back("words");
}

export async function removeWord(form: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("banned_words").delete().eq("word", str(form, "word", 40));
  back("words");
}

/** gg per drop and rarity odds. form: gg_per_drop, w_<rarity id> for each rarity. */
export async function updateDropSettings(form: FormData) {
  const { supabase } = await requireAdmin();
  const gg = Math.floor(Number(form.get("gg_per_drop")));
  const weights: Record<string, number> = {};
  for (const [k, v] of form.entries()) {
    if (k.startsWith("w_") && /^w_[a-z0-9_]{1,30}$/.test(k)) weights[k.slice(2)] = Number(v);
  }
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  if (!Number.isFinite(gg) || gg < 1) back("drops", "gg per drop must be 1 or more.");
  if (Object.values(weights).some((w) => !Number.isFinite(w) || w < 0) || Math.abs(total - 100) > 0.001) {
    back("drops", `Odds add up to ${Number.isFinite(total) ? total : "?"}%, they must add up to 100%.`);
  }
  const { error } = await supabase.rpc("admin_update_drop_settings", { gg_per_drop: gg, weights });
  back("drops", error ? explain(error.message) : "Drop settings saved.");
}
