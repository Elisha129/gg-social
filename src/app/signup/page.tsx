import type { Metadata } from "next";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <div className="mx-auto max-w-md space-y-6 py-6">
      <div className="space-y-2">
        <h1 className="font-display text-4xl font-black italic">Create your player card</h1>
        <p className="text-muted">Takes a minute. You can add platforms and games right after.</p>
      </div>
      <SignupForm />
    </div>
  );
}
