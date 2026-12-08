import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/feed";
  const confirmed = sp.confirmed === "1";
  return (
    <AuthShell eyebrow="Welcome back" title="Back in" accent="the game." panel>
      {confirmed && (
        <p role="status" className="mb-6 rounded-2xl bg-cyan/10 px-4 py-3 text-sm text-cyan ring-1 ring-cyan/30">
          Email confirmed. Log in to finish.
        </p>
      )}
      <LoginForm next={next} />
    </AuthShell>
  );
}
