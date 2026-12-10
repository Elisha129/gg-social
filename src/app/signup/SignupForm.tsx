"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { checkSignupToken, signUp, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const LABEL = "mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase";

/** Kind stop for under-13s. Nothing they typed is stored. */
export function TooYoung() {
  return (
    <div role="status" className="space-y-3 border-l-2 border-cyan pl-4">
      <p className="cap text-cyan">Not yet</p>
      <p className="text-lg">GG is for players 13 and older, so we can&apos;t make an account for you yet.</p>
      <p className="text-sm text-muted">We didn&apos;t save anything you entered. See you when you&apos;re 13!</p>
    </div>
  );
}

type TokenState = "ok" | "taken" | "reserved" | "blocked" | "invalid" | "checking" | null;
const TOKEN_HINT: Record<Exclude<TokenState, null>, string> = {
  ok: "Free. It's yours if you sign up now.",
  taken: "Taken. Try another.",
  reserved: "Reserved. Try another.",
  blocked: "Not allowed. Try another.",
  invalid: "3 to 20 characters: lowercase letters, numbers or _.",
  checking: "Checking…",
};

/**
 * Sign-up (data team's field list, 10/12/2026): display name, G TOKEN, email, password, country,
 * birth month + year (13+), one checkbox. Platforms, games, hours and genres come in setup.
 */
export function SignupForm({ countries }: { countries: { code: string; name: string }[] }) {
  const [state, action] = useActionState(signUp, {} as FormState);
  const [display, setDisplay] = useState("");
  const [token, setToken] = useState("");
  const [tokenState, setTokenState] = useState<TokenState>(null);
  const [country, setCountry] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  // Controlled, so a server error (email taken, weak password) does not wipe what was typed.
  const [email, setEmail] = useState("");
  const [accept, setAccept] = useState(false);
  // Live G TOKEN check, debounced.
  useEffect(() => {
    if (!token) return;
    let live = true;
    const t = setTimeout(async () => {
      const r = await checkSignupToken(token);
      if (live) setTokenState(r);
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [token]);
  const years = Array.from({ length: 100 }, (_, i) => new Date().getFullYear() - i);

  if (state.error === "under_13") return <TooYoung />;
  if (state.ok && state.message) {
    return (
      <div role="status" className="space-y-2 border-l-2 border-cyan pl-4">
        <p className="cap text-cyan">Almost there</p>
        <p className="text-lg">{state.message}</p>
        <p className="text-sm text-muted">Open the link on this device. Your player setup starts right after.</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className={LABEL}>Display name</span>
          <input name="display_name" required maxLength={40} autoComplete="nickname" value={display} onChange={(e) => setDisplay(e.target.value)} className="field-line" />
          <span className="mt-2 block text-xs text-muted">Big on your card. Change it any time.</span>
        </label>
        <label className="block">
          <span className={LABEL}>G TOKEN</span>
          <span className="flex items-baseline gap-1">
            <span aria-hidden className="font-mono text-muted">@</span>
            <input
              name="g_token"
              required
              minLength={3}
              maxLength={20}
              pattern="[a-z0-9_]{3,20}"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={token}
              onChange={(e) => {
                const v = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);
                setToken(v);
                setTokenState(v ? "checking" : null);
              }}
              aria-describedby="token-hint"
              className="field-line font-mono"
            />
          </span>
          <span id="token-hint" aria-live="polite" className={`mt-2 block text-xs ${tokenState === "ok" ? "text-cyan" : tokenState && tokenState !== "checking" ? "text-pink" : "text-muted"}`}>
            {tokenState ? TOKEN_HINT[tokenState] : "How players find you. Lowercase, numbers, _."}
          </span>
        </label>
      </div>
      <label className="block">
        <span className={LABEL}>Email</span>
        <input name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field-line" />
      </label>
      <label className="block">
        <span className={LABEL}>Password</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="field-line" />
        <span className="mt-2 block text-xs text-muted">At least 8 characters.</span>
      </label>
      <label className="block">
        <span className={LABEL}>Country</span>
        <select name="country" required value={country} onChange={(e) => setCountry(e.target.value)} autoComplete="country" className="field-line">
          <option value="" disabled>Pick your country</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <span className="mt-2 block text-xs text-muted">Kept private. Used for regional ranks and players near you.</span>
      </label>
      <fieldset>
        <legend className={LABEL}>Date of birth</legend>
        <div className="grid grid-cols-2 gap-3">
          <select name="birth_month" aria-label="Birth month" required value={month} onChange={(e) => setMonth(e.target.value)} className="field-line">
            <option value="" disabled>Month</option>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select name="birth_year" aria-label="Birth year" required value={year} onChange={(e) => setYear(e.target.value)} className="field-line">
            <option value="" disabled>Year</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <span className="mt-2 block text-xs text-muted">Only month and year are kept, privately. Never shown on your profile.</span>
      </fieldset>
      <label className="flex items-start gap-3 text-sm text-frost/85">
        <input name="accept" type="checkbox" required checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#19e6ff]" />
        <span>
          I agree to the <Link href="/terms" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Terms</Link> and{" "}
          <Link href="/guidelines" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Community Guidelines</Link> and have read the{" "}
          <Link href="/privacy" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Privacy Policy</Link>.
        </span>
      </label>
      {state.error && <p role="alert" className="rounded-2xl bg-pink/10 px-4 py-3 text-sm text-frost ring-1 ring-pink/40">{state.error}</p>}
      <SubmitButton pendingText="Creating..." disabled={tokenState !== null && tokenState !== "ok" && tokenState !== "checking"} className="btn-primary w-full disabled:opacity-40">
        Create player card
      </SubmitButton>
      <p className="text-sm text-muted">
        Have an account?{" "}
        <Link href="/login" className="font-bold text-cyan underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
