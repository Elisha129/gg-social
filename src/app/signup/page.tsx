import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserId } from "@/lib/supabase/server";
import { AuthShell } from "@/components/AuthShell";
import { AGE_BLOCK_COOKIE } from "@/lib/setup";
import { countryOptions } from "@/lib/countries";
import { SignupForm, TooYoung } from "./SignupForm";
import { OAuthButtons } from "@/components/ux/OAuthButtons";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignupPage() {
  // Already signed in: no second account by accident.
  if (await getUserId()) redirect("/feed");
  const blocked = Boolean((await cookies()).get(AGE_BLOCK_COOKIE));
  return (
    <AuthShell
      eyebrow="New player"
      title="Your player" accent="card."
      panel
      lead="Your name, tag and country now. Your face, games and score come next, live on your card."
    >
      {blocked ? (
        <TooYoung />
      ) : (
        <>
          <div className="mb-6">
            <OAuthButtons next="/setup" verb="Sign up" />
          </div>
          <SignupForm countries={countryOptions()} />
        </>
      )}
    </AuthShell>
  );
}
