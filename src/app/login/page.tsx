import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/feed";
  const confirmed = sp.confirmed === "1";
  return (
    <AuthShell eyebrow="Welcome back" title={<>Log<br />in</>}>
      {confirmed && (
        <p role="status" className="border-l-2 border-cyan pl-4 text-sm">
          Email confirmed. Log in to finish.
        </p>
      )}
      <LoginForm next={next} />
    </AuthShell>
  );
}
