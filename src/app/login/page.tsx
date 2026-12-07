import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/feed";
  const confirmFailed = sp.error === "confirm";
  return (
    <div className="mx-auto max-w-md space-y-6 py-6">
      <h1 className="font-display text-4xl font-black italic">Log in</h1>
      {confirmFailed && (
        <p className="panel text-sm">That confirmation link did not work. Log in, or sign up again.</p>
      )}
      <LoginForm next={next} />
    </div>
  );
}
