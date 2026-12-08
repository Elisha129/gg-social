import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Reset password" };

export default async function ForgotPage({ searchParams }: PageProps<"/login/forgot">) {
  const expired = (await searchParams).expired === "1";
  return (
    <AuthShell eyebrow="Password reset" title="Locked" accent="out?" panel lead="We'll email you a link to set a new password.">
      {expired && (
        <p role="status" className="mb-6 rounded-2xl bg-pink/10 px-4 py-3 text-sm ring-1 ring-pink/40">
          That reset link has expired or was opened on another device. Ask for a new one.
        </p>
      )}
      <ForgotForm />
    </AuthShell>
  );
}
