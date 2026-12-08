import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AuthShell } from "@/components/AuthShell";
import { AGE_BLOCK_COOKIE } from "@/lib/setup";
import { SignupForm, TooYoung } from "./SignupForm";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignupPage() {
  const blocked = Boolean((await cookies()).get(AGE_BLOCK_COOKIE));
  return (
    <AuthShell
      eyebrow="New player"
      title="Your player" accent="card."
      panel
      lead="Email and password now. Your tag, face, games and score come next, live on your card."
    >
      {blocked ? <TooYoung /> : <SignupForm />}
    </AuthShell>
  );
}
