import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { getUserId } from "@/lib/supabase/server";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "New password" };

/** Landing of the reset email (via /auth/confirm, which signs the player in for this one step). */
export default async function NewPasswordPage() {
  const me = await getUserId();
  return (
    <AuthShell eyebrow="Password reset" title="New" accent="password." panel>
      {me ? (
        <NewPasswordForm />
      ) : (
        <div role="status" className="space-y-3">
          <p>This reset link has expired or was opened on another device.</p>
          <Link href="/login/forgot" className="btn-primary w-full">Send a new link</Link>
        </div>
      )}
    </AuthShell>
  );
}
