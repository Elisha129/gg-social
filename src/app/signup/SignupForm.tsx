"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { checkSignupToken, signUp, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { birthError } from "@/lib/setup";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const LABEL = "mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase";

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
  const [password, setPassword] = useState("");
  // Server's birth-date error, kept until the player changes the month or year (then the live check takes over).
  const [birthTouched, setBirthTouched] = useState<FormState | null>(null);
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
  // G TOKEN ideas: when the token is gone, offer 3 free ones that are one tap away.
  const [ideas, setIdeas] = useState<{ for: string; list: string[] }>({ for: "", list: [] });
  useEffect(() => {
    if (tokenState !== "taken" && tokenState !== "reserved" && tokenState !== "blocked") return;
    if (tokenState === "blocked" && !display) return;
    let live = true;
    const base = tokenState === "blocked" ? "" : token;
    const t = setTimeout(async () => {
      const free: string[] = [];
      for (const c of tokenCandidates(base, display)) {
        if (free.length >= 3 || !live) break;
        if ((await checkSignupToken(c)) === "ok") free.push(c);
      }
      if (live) setIdeas({ for: token, list: free });
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [tokenState, token, display]);
  // Smart default: preselect the country from the browser's language region or time zone.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const guess = guessCountry();
      if (guess && countries.some((c) => c.code === guess)) setCountry((cur) => cur || guess);
    });
    return () => cancelAnimationFrame(id);
  }, [countries]);
  const years = Array.from({ length: 100 }, (_, i) => new Date().getFullYear() - i);

  // Live birth-date check as soon as both are picked, so a wrong year is fixed before sending.
  const liveBirth = month && year ? birthError(Number(year), Number(month)) : null;
  const serverBirth = state.field === "birth" && birthTouched !== state ? state.error : null;
  const birthMsg = liveBirth ?? serverBirth;
  const pickBirth = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    set(e.target.value);
    setBirthTouched(state);
  };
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
          {ideas.for === token && ideas.list.length > 0 && tokenState && tokenState !== "ok" && tokenState !== "checking" && (
            <span className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted">Free:</span>
              {ideas.list.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setToken(s);
                    setTokenState("ok");
                  }}
                  className="rounded-full px-3 py-1 font-mono text-xs text-cyan ring-1 ring-cyan/40 hover:bg-cyan/10"
                >
                  @{s}
                </button>
              ))}
            </span>
          )}
        </label>
      </div>
      <label className="block">
        <span className={LABEL}>Email</span>
        <input name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field-line" />
      </label>
      <label className="block">
        <span className={LABEL}>Password</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field-line" />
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
          <select name="birth_month" aria-label="Birth month" required value={month} onChange={pickBirth(setMonth)} aria-invalid={Boolean(birthMsg)} aria-describedby="birth-hint" className={`field-line ${birthMsg ? "field-error" : ""}`}>
            <option value="" disabled>Month</option>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select name="birth_year" aria-label="Birth year" required value={year} onChange={pickBirth(setYear)} aria-invalid={Boolean(birthMsg)} aria-describedby="birth-hint" className={`field-line ${birthMsg ? "field-error" : ""}`}>
            <option value="" disabled>Year</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        {birthMsg ? (
          <span id="birth-hint" role="alert" className="mt-2 block text-xs text-pink">{birthMsg}</span>
        ) : (
          <span id="birth-hint" className="mt-2 block text-xs text-muted">Only month and year are kept, privately. Never shown on your profile.</span>
        )}
      </fieldset>
      <label className="flex items-start gap-3 text-sm text-frost/85">
        <input name="accept" type="checkbox" required checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#19e6ff]" />
        <span>
          I agree to the <Link href="/terms" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Terms</Link> and{" "}
          <Link href="/guidelines" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Community Guidelines</Link> and have read the{" "}
          <Link href="/privacy" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Privacy Policy</Link>.
        </span>
      </label>
      {state.error && state.field !== "birth" && <p role="alert" className="rounded-2xl bg-pink/10 px-4 py-3 text-sm text-frost ring-1 ring-pink/40">{state.error}</p>}
      <SubmitButton pendingText="Creating..." disabled={Boolean(liveBirth) || (tokenState !== null && tokenState !== "ok" && tokenState !== "checking")} className="btn-primary w-full disabled:opacity-40">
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

/** Free-token ideas, most natural first: name_gg, the_name, name + 2 digits, display-name slug. */
function tokenCandidates(token: string, display: string): string[] {
  const slug = display.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 16);
  const roots = [...new Set([token, slug].filter((r) => r.length >= 3).map((r) => r.slice(0, 16)))];
  const out: string[] = [];
  const year2 = String(new Date().getFullYear()).slice(2);
  for (const r of roots) {
    out.push(`${r}_gg`, `the_${r}`.slice(0, 20), `${r}${year2}`, `${r}_${Math.floor(10 + Math.random() * 89)}`);
  }
  if (slug.length >= 3 && slug !== token) out.unshift(slug);
  return [...new Set(out)].filter((c) => /^[a-z0-9_]{3,20}$/.test(c) && c !== token).slice(0, 8);
}

const TZ_COUNTRY: Record<string, string> = {
  "Asia/Jerusalem": "IL", "Asia/Tel_Aviv": "IL", "Europe/London": "GB", "Europe/Berlin": "DE", "Europe/Paris": "FR",
  "Europe/Madrid": "ES", "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Warsaw": "PL", "Europe/Moscow": "RU",
  "Europe/Kiev": "UA", "Europe/Kyiv": "UA", "Europe/Istanbul": "TR", "America/New_York": "US", "America/Chicago": "US",
  "America/Denver": "US", "America/Los_Angeles": "US", "America/Toronto": "CA", "America/Sao_Paulo": "BR",
  "America/Mexico_City": "MX", "America/Argentina/Buenos_Aires": "AR", "Asia/Tokyo": "JP", "Asia/Seoul": "KR",
  "Asia/Shanghai": "CN", "Asia/Kolkata": "IN", "Asia/Dubai": "AE", "Asia/Singapore": "SG", "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU", "Pacific/Auckland": "NZ",
};

function guessCountry(): string | null {
  for (const l of navigator.languages ?? [navigator.language]) {
    const region = l.split("-")[1];
    if (region && /^[A-Za-z]{2}$/.test(region)) return region.toUpperCase();
  }
  if (navigator.language?.toLowerCase().startsWith("he")) return "IL";
  try {
    return TZ_COUNTRY[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? null;
  } catch {
    return null;
  }
}
