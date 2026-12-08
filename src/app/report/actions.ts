"use server";

import { revalidatePath } from "next/cache";
import { getUserId, createClient } from "@/lib/supabase/server";
import { REPORT_CATEGORIES, type ReportTarget } from "./categories";

/** Player-facing Trust & Safety actions: Report and the PRO tag request. */

export type ReportState = { ok?: boolean; error?: string; message?: string };

const TARGETS = new Set<ReportTarget>(["post", "gp", "story", "comment", "profile", "question", "answer"]);
const CATS = new Set<string>(REPORT_CATEGORIES.map((c) => c.id));
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Creates a moderation flag for admins. The database finds the owner, dedups and rate-limits. */
export async function reportContent(_: ReportState, form: FormData): Promise<ReportState> {
  if (!(await getUserId())) return { error: "Log in to report." };
  const type = String(form.get("type") ?? "") as ReportTarget;
  const id = String(form.get("id") ?? "");
  const category = String(form.get("category") ?? "");
  const note = String(form.get("note") ?? "").trim().slice(0, 500);
  if (!TARGETS.has(type)) return { error: "Something went wrong." };
  if (type === "profile" ? !UUID_RE.test(id) : !/^\d{1,18}$/.test(id)) return { error: "Something went wrong." };
  if (!CATS.has(category)) return { error: "Pick a reason." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("report_content", {
    target_type: type,
    target_id: id,
    category,
    note: note || null,
  });
  if (error) return { error: "Report not sent. Try again later." };
  switch (data as string) {
    case "ok":
    case "duplicate":
      return { ok: true, message: "Thanks. Our team will review it. The player is not told who reported." };
    case "rate_limited":
      return { error: "You have sent a lot of reports. Try again later." };
    case "self":
      return { error: "You can't report your own content." };
    case "not_found":
      return { error: "This was already removed." };
    default:
      return { error: "Report not sent. Try again later." };
  }
}

export type ProState = { ok?: boolean; error?: string; message?: string };

const PRO_MESSAGES: Record<string, string> = {
  blocked: "Your account can't send requests right now.",
  already_pro: "You already have the PRO tag.",
  bad_reason: "Tell us a bit more (at least 20 characters).",
  bad_link: "Add a link that starts with https://",
  pending: "You already have a request waiting for review.",
  cooldown: "Your last request was declined. You can ask again 30 days after it.",
};

/** Asks for the PRO tag (reason + proof link). Admins approve or reject in /control. */
export async function requestPro(_: ProState, form: FormData): Promise<ProState> {
  if (!(await getUserId())) return { error: "Log in first." };
  const reason = String(form.get("reason") ?? "").trim().slice(0, 500);
  const link = String(form.get("link") ?? "").trim().slice(0, 300);
  try {
    if (new URL(link).protocol !== "https:") return { error: PRO_MESSAGES.bad_link };
  } catch {
    return { error: PRO_MESSAGES.bad_link };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_pro", { reason, link });
  if (error) return { error: "Request not sent. Try again later." };
  if (data !== "ok") return { error: PRO_MESSAGES[data as string] ?? "Request not sent. Try again later." };
  revalidatePath("/settings");
  return { ok: true, message: "Request sent. We usually answer within a few days." };
}
