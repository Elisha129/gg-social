"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, getUserId } from "@/lib/supabase/server";

export type AccountState = { ok?: boolean; error?: string; message?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function me() {
  const id = await getUserId();
  if (!id) redirect("/login");
  return id;
}

// --- Block --------------------------------------------------------------------

export async function blockPlayer(targetId: string, username: string): Promise<AccountState> {
  const id = await me();
  if (!UUID_RE.test(targetId) || targetId === id) return { error: "Can't block this player." };
  const supabase = await createClient();
  const { error } = await supabase.from("user_blocks").upsert({ blocker_id: id, blocked_id: targetId }, { ignoreDuplicates: true });
  if (error) {
    console.error("blockPlayer", error.code, error.message);
    return { error: "Could not block. Try again." };
  }
  revalidatePath(`/u/${username}`);
  revalidatePath("/feed");
  return { ok: true };
}

export async function unblockPlayer(targetId: string, username?: string): Promise<AccountState> {
  const id = await me();
  if (!UUID_RE.test(targetId)) return { error: "Unknown player." };
  const supabase = await createClient();
  const { error } = await supabase.from("user_blocks").delete().eq("blocker_id", id).eq("blocked_id", targetId);
  if (error) return { error: "Could not unblock. Try again." };
  if (username) revalidatePath(`/u/${username}`);
  revalidatePath("/settings");
  revalidatePath("/feed");
  return { ok: true };
}

// --- Posts --------------------------------------------------------------------

export async function editPost(postId: number, body: string): Promise<AccountState> {
  await me();
  const text = body.trim();
  if (!text) return { error: "Write something first." };
  if (text.length > 1000) return { error: "Max 1,000 characters." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("edit_post", { p_post: postId, p_body: text });
  if (error) {
    console.error("editPost", error.code, error.message);
    return { error: error.code === "42501" ? "You can only edit your own posts." : "Could not save. Try again." };
  }
  revalidatePath("/feed");
  revalidatePath(`/post/${postId}`);
  return { ok: true };
}

// --- Pings --------------------------------------------------------------------

export async function markPingsSeen() {
  const id = await getUserId();
  if (!id) return;
  const supabase = await createClient();
  await supabase.rpc("mark_pings_seen");
  revalidatePath("/", "layout");
}

// --- Account ------------------------------------------------------------------

export async function changePassword(_: AccountState, form: FormData): Promise<AccountState> {
  await me();
  const current = String(form.get("current") ?? "");
  const password = String(form.get("password") ?? "");
  const again = String(form.get("confirm") ?? "");
  if (password.length < 8) return { error: "New password needs at least 8 characters." };
  if (password !== again) return { error: "The two new passwords don't match." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email) return { error: "Log in again, then try." };
  // Check the current password first, so a borrowed unlocked phone can't take the account.
  const check = await supabase.auth.signInWithPassword({ email, password: current });
  if (check.error) return { error: "Your current password is wrong." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "That's your current password. Pick a new one." };
    if (error.code === "weak_password") return { error: "Pick a stronger password." };
    console.error("changePassword", error.code, error.message);
    return { error: "Could not change the password. Try again." };
  }
  return { ok: true, message: "Password changed." };
}

export async function changeEmail(_: AccountState, form: FormData): Promise<AccountState> {
  await me();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "That doesn't look like an email address." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ email });
  if (error) {
    console.error("changeEmail", error.code, error.message);
    if (error.code === "email_exists") return { error: "Another account already uses that email." };
    return { error: "Could not change the email. Try again." };
  }
  return { ok: true, message: `Check ${email} (and your current inbox) for a link to confirm the change.` };
}

/** Deletes the account for good: auth user (profile and content cascade) and uploaded files. */
export async function deleteAccount(_: AccountState, form: FormData): Promise<AccountState> {
  const id = await me();
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("username").eq("id", id).single();
  const typed = String(form.get("token") ?? "").trim().toLowerCase().replace(/^@/, "");
  if (!profile || typed !== profile.username) return { error: `Type your G TOKEN (${profile?.username ?? ""}) to confirm.` };
  const admin = createAdminClient();
  if (!admin) return { error: "Account deletion isn't available right now. Write to support and we'll delete it within 30 days." };
  // Files first (avatars, media), then the user: everything in public tables cascades from auth.users.
  for (const bucket of ["avatars", "media"]) {
    // Files live under <user id>/ (media one level deeper: <user id>/<kind>/<file>).
    const paths: string[] = [];
    const walk = async (dir: string, depth: number) => {
      const { data } = await admin.storage.from(bucket).list(dir, { limit: 1000 });
      for (const f of data ?? []) {
        if (f.id) paths.push(`${dir}/${f.name}`);
        else if (depth < 2) await walk(`${dir}/${f.name}`, depth + 1);
      }
    };
    await walk(id, 0);
    for (let i = 0; i < paths.length; i += 500) await admin.storage.from(bucket).remove(paths.slice(i, i + 500));
  }
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) {
    console.error("deleteAccount", error.code, error.message);
    return { error: "Could not delete the account. Try again, or write to support." };
  }
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}
