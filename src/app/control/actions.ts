"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient, getUserId } from "@/lib/supabase/server";
import { CONTROL_COOKIE, passKey } from "./key";

/** Throws a 404 unless the caller is a signed-in admin. The panel stays invisible to everyone else. */
async function requireAdmin() {
  const me = await getUserId();
  if (!me) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  if (!data) notFound();
  return { me, supabase };
}

function back(tab: string) {
  revalidatePath("/control");
  redirect(`/control?tab=${tab}`);
}

export type GateState = { error?: string };

export async function unlock(_: GateState, form: FormData): Promise<GateState> {
  const { me } = await requireAdmin();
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

export async function setStatus(form: FormData) {
  const { supabase } = await requireAdmin();
  const status = String(form.get("status"));
  const days = Number(form.get("days")) || 0;
  await supabase.rpc("admin_set_status", {
    target: String(form.get("target")),
    new_status: status,
    reason: String(form.get("reason") ?? "") || null,
    until: status === "suspended" && days ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
    flag: Number(form.get("flag")) || null,
  });
  back(String(form.get("tab") ?? "flags"));
}

export async function setVerified(form: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.rpc("admin_set_verified", {
    target: String(form.get("target")),
    verified: form.get("verified") === "1",
    request: Number(form.get("request")) || null,
  });
  back("pro");
}

export async function hideContent(form: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.rpc("admin_set_content_status", {
    content_type: String(form.get("type")),
    content_id: Number(form.get("id")),
    new_status: String(form.get("status") ?? "hidden"),
    reason: "Flag review",
  });
  const flag = Number(form.get("flag"));
  if (flag) await supabase.rpc("admin_dismiss_flag", { flag });
  back("flags");
}

export async function dismissFlag(form: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.rpc("admin_dismiss_flag", { flag: Number(form.get("flag")) });
  back("flags");
}

export async function addWord(form: FormData) {
  const { supabase } = await requireAdmin();
  const word = String(form.get("word") ?? "").trim().toLowerCase();
  if (word) await supabase.from("banned_words").insert({ word });
  back("words");
}

export async function removeWord(form: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("banned_words").delete().eq("word", String(form.get("word")));
  back("words");
}
