import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <AuthShell
      eyebrow="New player"
      title="Your player" accent="card."
      panel
      lead="Takes a minute. Add your platforms and games right after."
    >
      <SignupForm />
    </AuthShell>
  );
}
