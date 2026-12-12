import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { safeNextPath } from "@/lib/safe-next";
import { OAuthButtons } from "@/components/ux/OAuthButtons";
import { getUserId } from "@/lib/supabase/server";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next, "/feed");
  // Already signed in: never show the login form (it reads as "you were logged out").
  if (await getUserId()) redirect(next.startsWith("/login") ? "/feed" : next);
  const confirmed = sp.confirmed === "1";
  return (
    <AuthShell eyebrow="Welcome back" title="Back in" accent="the game." panel>
      {confirmed && (
        <p role="status" className="mb-6 rounded-2xl bg-cyan/10 px-4 py-3 text-sm text-cyan ring-1 ring-cyan/30">
          Email confirmed. Log in to finish.
        </p>
      )}
      <div className="mb-6">
        <OAuthButtons next={next} />
      </div>
      <LoginForm next={next} />
    </AuthShell>
  );
}
