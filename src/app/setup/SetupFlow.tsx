"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/Avatar";
import { GameArt } from "@/components/GameArt";
import { PlatformChip } from "@/components/PlatformChip";
import { Logo } from "@/components/Logo";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { AVATAR_MARKS, avatarMarkDataUri, type AvatarMarkId } from "@/lib/avatar-marks";
import type { Cosmetic } from "@/lib/cosmetics";
import { GENRES, HOURS_BANDS, MAX_GENRES, PEAK_BANDS, PLATFORM_COLOR, PLAYSTYLES, SETUP_STEPS, WEEKLY_BANDS, YEARS_BANDS, STEP_LABEL, type Playstyle, type SetupStep } from "@/lib/setup";
import type { Game, Platform } from "@/lib/types";
import {
  checkToken,
  confirmAgeTerms,
  followMany,
  getMyRank,
  getSteamFinds,
  getSuggestions,
  placeProvisional,
  revealCard,
  saveAvatar,
  saveGames,
  saveIdentity,
  saveHabits,
  savePlatforms,
  skipStep,
  type Suggestion,
  type TokenStatus,
  type WelcomeDrop,
  getSteamLibrary,
} from "./actions";
import { LiveCard, RotationStrip, type CardDraft, type RankView } from "./LiveCard";
import { ShareCardButton } from "./ShareCard";
import "./setup.css";

export type SetupInit = {
  id: string;
  required: boolean;
  /** Brand-new player at step 1: show the 3 House rules cards first (guardrails section 1). */
  houseRules: boolean;
  needsAge: boolean;
  start: SetupStep;
  next: string;
  token: string;
  tokenClaimed: boolean;
  tokenSuggestion: string;
  nextChange: string | null;
  freeClaimUntil: string;
  display: string;
  avatar: string | null;
  platforms: Platform[];
  games: Game[];
  myPlatforms: string[];
  myGames: number[];
  main: number | null;
  steamLinked: boolean;
  rank: Extract<RankView, { kind: "score" }> | null;
  frame: Cosmetic | null;
  habits: { weekly: number | null; years: number | null; genres: string[] };
};

/** Setup reads as 3 parts, not 7 chores: You · Games · Rank (the reveal is the reward). */
const PHASES: { label: string; steps: SetupStep[] }[] = [
  { label: "You", steps: ["identity", "avatar"] },
  { label: "Games", steps: ["platforms", "games"] },
  { label: "Rank", steps: ["rank", "squad"] },
];
const phaseOf = (s: SetupStep) => Math.max(0, PHASES.findIndex((p) => p.steps.includes(s)));

/** Smart default: the device you're on says where you probably play. Only a pre-pick; one tap undoes it. */
function devicePlatform(): string | null {
  const ua = navigator.userAgent;
  if (/PlayStation/i.test(ua)) return "playstation";
  if (/Xbox/i.test(ua)) return "xbox";
  if (/Nintendo/i.test(ua)) return "nintendo";
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return "mobile";
  if (/Windows|Macintosh|Linux|CrOS/i.test(ua)) return "steam";
  return null;
}

/** Unsaved picks survive a closed tab: restored when the player comes back to setup. */
const LOCAL = "gg:setup";
type LocalPicks = { plats?: string[]; plays?: number[]; main?: number | null; weekly?: number | null; years?: number | null; genres?: string[]; display?: string };

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

const HEAD: Record<SetupStep, [string, string, string]> = {
  identity: ["Claim your", "tag.", "Your G TOKEN is how players find you. Your display name goes big on your card."],
  avatar: ["Your", "face.", "Upload a photo or pick a GG mark. Skip it and you get a generated mark, never a letter."],
  platforms: ["Your", "setup.", "Where and how you play. Platforms go on your Rotation; the rest tunes Match and your feed."],
  games: ["Your", "games.", "Pick what you play. Your first pick is your Main: it colours your card."],
  rank: ["Get", "ranked.", "One score across every game. Link Steam for the real thing, or place yourself for now."],
  squad: ["Your", "squad.", "Players near your score in your games. Three are picked for you; change it up."],
  card_revealed: ["Your", "card.", ""],
};

export function SetupFlow({ init }: { init: SetupInit }) {
  const [step, setStep] = useState<SetupStep>(init.start);
  const [ageOk, setAgeOk] = useState(!init.needsAge);
  const [rulesOk, setRulesOk] = useState(!init.houseRules);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Card draft (live)
  const [token, setToken] = useState(init.tokenClaimed ? init.token : init.tokenSuggestion || init.token);
  const [tokenStatus, setTokenStatus] = useState<TokenStatus | "checking" | null>(null);
  const [display, setDisplay] = useState(init.display === "Player" ? "" : init.display);
  const [typing, setTyping] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(init.avatar);
  const [plats, setPlats] = useState<string[]>(init.myPlatforms);
  const [weekly, setWeekly] = useState<number | null>(init.habits.weekly);
  const [years, setYears] = useState<number | null>(init.habits.years);
  const [genres, setGenres] = useState<string[]>(init.habits.genres);
  const [plays, setPlays] = useState<number[]>(init.myGames);
  const [main, setMain] = useState<number | null>(init.main ?? init.myGames[0] ?? null);
  const [rank, setRank] = useState<RankView>(init.rank ?? { kind: "sealed" });
  const [frame, setFrame] = useState<Cosmetic | undefined>(init.frame ?? undefined);

  const [steamLinked, setSteamLinked] = useState(init.steamLinked);
  const [autoPlat, setAutoPlat] = useState<string | null>(null);

  // Resume + smart defaults, after hydration (the server can't see this device or its storage).
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      let saved: LocalPicks = {};
      try {
        saved = JSON.parse(localStorage.getItem(`${LOCAL}:${init.id}`) ?? "{}") as LocalPicks;
      } catch {}
      if (!init.myPlatforms.length) {
        if (saved.plats?.length) setPlats(saved.plats);
        else {
          const d = devicePlatform();
          if (d && init.platforms.some((p) => p.id === d)) {
            setPlats([d]);
            setAutoPlat(d);
          }
        }
      }
      if (!init.myGames.length && saved.plays?.length) {
        setPlays(saved.plays);
        setMain(saved.main ?? saved.plays[0] ?? null);
      }
      if (init.habits.weekly == null && saved.weekly != null) setWeekly(saved.weekly);
      if (init.habits.years == null && saved.years != null) setYears(saved.years);
      if (!init.habits.genres.length && saved.genres?.length) setGenres(saved.genres);
      if (!init.tokenClaimed && saved.display && (init.display === "Player" || !init.display)) setDisplay(saved.display);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(`${LOCAL}:${init.id}`, JSON.stringify({ plats, plays, main, weekly, years, genres, display } satisfies LocalPicks));
    } catch {}
  }, [init.id, plats, plays, main, weekly, years, genres, display]);

  const gameName = useMemo(() => new Map(init.games.map((g) => [g.id, g.name])), [init.games]);
  const platName = useMemo(() => new Map(init.platforms.map((p) => [p.id, p.name])), [init.platforms]);
  const idx = SETUP_STEPS.indexOf(step);

  const draft: CardDraft = {
    display: display.trim() || (step === "identity" ? "" : init.display),
    token: token.trim().toLowerCase(),
    tokenOk: tokenStatus === "ok" || tokenStatus === "mine" ? true : tokenStatus && tokenStatus !== "checking" ? false : null,
    typing,
    avatar,
    seed: init.id,
    main: main != null ? (gameName.get(main) ?? null) : null,
    rank,
    frame,
  };

  const go = (s: SetupStep) => {
    setError(null);
    setStep(s);
    document.querySelector("[data-gg-setup]")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const advance = () => go(SETUP_STEPS[Math.min(idx + 1, SETUP_STEPS.length - 1)]);
  /** After the combined Games screen: straight to Rank, or past it when Steam already ranked you. */
  const afterGames = () => go(rank.kind === "score" ? "squad" : "rank");
  const back = () => idx > 0 && go(SETUP_STEPS[idx - 1]);
  const skip = () => start(async () => {
    await skipStep(step);
    // Skipping the claim keeps the neutral G TOKEN: the card must show the real one, not the suggestion.
    if (step === "identity") {
      setToken(init.token);
      setTokenStatus(null);
    }
    advance();
  });

  /** Run a save; advance only when it worked. */
  const save = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Something went wrong. Try again.");
      else advance();
    });

  if (!ageOk) return <AgeGate onDone={() => setAgeOk(true)} />;
  if (!rulesOk) return <HouseRules onDone={() => setRulesOk(true)} />;
  if (step === "card_revealed") return <Reveal draft={draft} next={init.next} onFrame={setFrame} platforms={plats.map((id) => ({ id, name: platName.get(id) ?? id }))} />;

  return (
    <div data-gg-setup className="su-root fixed inset-0 z-[60] overflow-y-auto overscroll-contain text-frost">
      <div className="relative mx-auto grid min-h-full max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] lg:gap-14 lg:px-8">
        {/* Card: pinned top 40% on mobile, right column on desktop. */}
        <aside className="sticky top-0 z-20 flex h-[40svh] flex-col items-center justify-center gap-2 bg-void/80 px-4 pt-3 pb-2 backdrop-blur-xl lg:order-2 lg:h-svh lg:gap-6 lg:bg-transparent lg:backdrop-blur-none">
          <div className="aspect-[5/7] h-[calc(100%-3.25rem)] max-h-[560px] lg:h-auto lg:w-full lg:max-w-[400px]">
            <LiveCard d={draft} className="w-full" />
          </div>
          <RotationStrip items={plats.map((id) => ({ id, name: platName.get(id) ?? id }))} small />
        </aside>

        <main className="relative min-w-0 px-5 pt-5 pb-16 lg:order-1 lg:flex lg:min-h-svh lg:flex-col lg:justify-center lg:py-12">
          <div className="flex items-center gap-4">
            <Logo className="hidden h-7 w-auto lg:block" />
            <ol className="flex flex-1 gap-1.5" aria-label={`Part ${phaseOf(step) + 1} of 3`}>
              {PHASES.map((ph, i) => {
                const cur = phaseOf(step);
                const within = i === cur ? (ph.steps.indexOf(step) + 1) / ph.steps.length : i < cur ? 1 : 0;
                return (
                  <li key={ph.label} aria-current={i === cur ? "step" : undefined} className="flex-1">
                    <span className="block h-1 overflow-hidden rounded-full bg-line">
                      <span className={`block h-full rounded-full transition-all duration-500 ${i === cur ? "bg-cyan shadow-[0_0_12px_rgb(25_230_255/.8)]" : "bg-frost/70"}`} style={{ width: `${within * 100}%` }} />
                    </span>
                    <span className={`mt-1.5 block font-mono text-[10px] tracking-[0.16em] uppercase ${i === cur ? "text-frost" : "text-muted"}`}>{ph.label}</span>
                  </li>
                );
              })}
            </ol>
            <button type="button" onClick={skip} disabled={pending} className="eyebrow press shrink-0 hover:text-frost disabled:opacity-50">
              Skip
            </button>
          </div>

          <section key={step} className="su-step mt-6 lg:mt-10" aria-labelledby="su-h">
            <p className="eyebrow">
              Part {phaseOf(step) + 1} of 3 · {STEP_LABEL[step]}
            </p>
            <h1 id="su-h" className="type-poster mt-2 text-[44px] sm:text-[72px]">
              {HEAD[step][0]} <span className="text-holo">{HEAD[step][1]}</span>
            </h1>
            <p className="mt-2 max-w-lg text-frost/75">{HEAD[step][2]}</p>

            <div className="mt-6">
              {step === "identity" && (
                <Identity
                  init={init}
                  token={token}
                  setToken={setToken}
                  status={tokenStatus}
                  setStatus={setTokenStatus}
                  display={display}
                  setDisplay={setDisplay}
                  setTyping={setTyping}
                />
              )}
              {step === "avatar" && <AvatarStep seed={token} current={avatar} onPreview={setAvatar} save={save} pending={pending} />}
              {step === "platforms" && (
                <div className="space-y-8">
                  {!steamLinked && (
                    <SteamFirst
                      onLinked={(ids, r) => {
                        setSteamLinked(true);
                        if (!plats.includes("steam") && init.platforms.some((p) => p.id === "steam")) setPlats([...plats.filter((p) => p !== autoPlat || p === "steam"), "steam"]);
                        const known = ids.filter((id) => gameName.has(id));
                        if (known.length) {
                          const merged = [...new Set([...known, ...plays])];
                          setPlays(merged);
                          setMain(main ?? merged[0] ?? null);
                        }
                        if (r) setRank({ kind: "score", ...r });
                      }}
                    />
                  )}
                  {autoPlat && plats.includes(autoPlat) && (
                    <p className="-mb-4 font-mono text-[11px] text-muted">Picked from the device you&apos;re on. Tap to change.</p>
                  )}
                  <Platforms all={init.platforms} picked={plats} onToggle={(id) => setPlats(toggle(plats, id))} />
                  <Habits
                    weekly={weekly}
                    years={years}
                    genres={genres}
                    onWeekly={setWeekly}
                    onYears={setYears}
                    onGenre={(id) => setGenres(genres.includes(id) ? genres.filter((g) => g !== id) : genres.length >= MAX_GENRES ? genres : [...genres, id])}
                  />
                  {/* Games on the same screen: one Next instead of two steps. */}
                  <div className="border-t border-line pt-6">
                    <p className="mb-3 font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Your games · first pick is your Main</p>
                    <Games
                      all={init.games}
                      mine={plats}
                      picked={plays}
                      main={main}
                      onToggle={(id) => {
                        const nextPlays = toggle(plays, id);
                        setPlays(nextPlays);
                        if (!nextPlays.includes(main ?? -1)) setMain(nextPlays[0] ?? null);
                        else if (main == null) setMain(id);
                      }}
                      onMain={setMain}
                    />
                  </div>
                </div>
              )}
              {step === "games" && (
                <Games
                  all={init.games}
                  mine={plats}
                  picked={plays}
                  main={main}
                  onToggle={(id) => {
                    const nextPlays = toggle(plays, id);
                    setPlays(nextPlays);
                    if (!nextPlays.includes(main ?? -1)) setMain(nextPlays[0] ?? null);
                    else if (main == null) setMain(id);
                  }}
                  onMain={setMain}
                />
              )}
              {step === "rank" && (
                <Rank
                  linked={steamLinked}
                  rank={rank}
                  setRank={setRank}
                  games={plays.length ? plays.map((id) => ({ id, name: gameName.get(id) ?? "Game" })) : init.games.slice(0, 12)}
                  main={main}
                />
              )}
              {step === "squad" && <Squad save={save} pending={pending} />}
            </div>
          </section>

          {error && (
            <p role="alert" className="su-shake mt-5 rounded-2xl bg-pink/10 px-4 py-3 text-sm ring-1 ring-pink/40">
              {error}
            </p>
          )}

          {step !== "avatar" && step !== "squad" && (
            <div className="mt-8 flex items-center gap-3">
              {idx > 0 && (
                <button type="button" onClick={back} disabled={pending} className="btn-ghost">
                  Back
                </button>
              )}
              {step === "identity" && (
                <button
                  type="button"
                  disabled={pending || !(tokenStatus === "ok" || tokenStatus === "mine") || !display.trim()}
                  onClick={() => save(() => saveIdentity(token, display))}
                  className="btn-primary ms-auto min-w-40 disabled:opacity-40"
                >
                  {pending ? "Claiming…" : "Claim it"}
                </button>
              )}
              {step === "platforms" && (
                <button type="button" disabled={pending || plats.length === 0} onClick={() =>
                    start(async () => {
                      setError(null);
                      const h = await saveHabits(weekly, years, genres);
                      const p = h.ok ? await savePlatforms(plats) : h;
                      const g = p.ok && plays.length ? await saveGames(plays, main) : p;
                      if (!g.ok) return setError(g.error ?? "Something went wrong. Try again.");
                      // No games picked yet: the Games step still comes next; otherwise it's done already.
                      if (!plays.length) advance();
                      else afterGames();
                    })
                  } className="btn-primary ms-auto min-w-40 disabled:opacity-40">
                  {pending ? "Saving…" : "Next"}
                </button>
              )}
              {step === "games" && (
                <button type="button" disabled={pending || plays.length === 0} onClick={() => start(async () => {
                    setError(null);
                    const r = await saveGames(plays, main);
                    if (!r.ok) setError(r.error ?? "Something went wrong. Try again.");
                    else afterGames();
                  })} className="btn-primary ms-auto min-w-40 disabled:opacity-40">
                  {pending ? "Saving…" : "Next"}
                </button>
              )}
              {step === "rank" && (
                <button type="button" disabled={pending || rank.kind !== "score"} onClick={advance} className="btn-primary ms-auto min-w-40 disabled:opacity-40">
                  Next
                </button>
              )}
            </div>
          )}
          {!init.required && (
            <p className="mt-8 text-sm text-muted">
              <Link href={init.next} className="underline underline-offset-4 hover:text-frost">
                Exit setup
              </Link>{" "}
              · what you saved stays saved.
            </p>
          )}
        </main>
      </div>
    </div>
  );
}

// --- 0b. House rules (guardrails section 1: 3 cards, one line each, about 5 seconds) ---------

const RULES: { title: string; line: string; icon: React.ReactNode }[] = [
  {
    title: "Respect players",
    line: "Everyone here is someone's teammate. Play hard, keep it human.",
    icon: <path d="M12 21s-7-4.4-9.3-9A5.3 5.3 0 0 1 12 6.2 5.3 5.3 0 0 1 21.3 12C19 16.6 12 21 12 21z" />,
  },
  {
    title: "Banter, not attacks",
    line: "Game banter is fine. Attacks on who someone is are not.",
    icon: <path d="M4 4h16v11H11l-5 5v-5H4z" />,
  },
  {
    title: "Report, don't retaliate",
    line: "Something off? Tap Report. Our team reviews every one.",
    icon: <path d="M5 21V4h11l-1.5 4L16 12H5" />,
  },
];

function HouseRules({ onDone }: { onDone: () => void }) {
  return (
    <div data-gg-setup className="su-root fixed inset-0 z-[60] overflow-y-auto text-frost">
      <main className="relative mx-auto flex min-h-full max-w-5xl flex-col justify-center px-5 py-10">
        <p className="eyebrow">Before your card · House rules</p>
        <h1 className="type-poster mt-2 text-[44px] sm:text-[72px]">
          Three <span className="text-holo">rules.</span>
        </h1>
        <p className="mt-2 max-w-lg text-frost/75">That&apos;s all it takes to keep GG a good game for everyone.</p>
        <ol className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 focus-visible:outline-2 focus-visible:outline-cyan" aria-label="House rules" tabIndex={0}>
          {RULES.map((r, i) => (
            <li key={r.title} className="su-step glass w-[78%] shrink-0 snap-center rounded-[24px] p-6 sm:w-auto" style={{ animationDelay: `${i * 90}ms` }}>
              <span className="grid size-12 place-items-center rounded-full bg-cyan/10 ring-1 ring-cyan/40">
                <svg viewBox="0 0 24 24" className="size-6 text-cyan" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                  {r.icon}
                </svg>
              </span>
              <p className="mt-5 font-mono text-[11px] font-bold tracking-[0.2em] text-muted">0{i + 1}</p>
              <h2 className="mt-1 font-display text-2xl font-black uppercase" style={{ fontStretch: "80%" }}>
                {r.title}
              </h2>
              <p className="mt-2 text-sm text-frost/75">{r.line}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button type="button" onClick={onDone} className="btn-primary min-w-56" autoFocus>
            Got it, build my card
          </button>
          <Link href="/guidelines" target="_blank" className="text-sm text-muted underline underline-offset-4 hover:text-frost">
            Full Community Guidelines
          </Link>
        </div>
      </main>
    </div>
  );
}

// --- 0. Age + terms (only for accounts made without the sign-up form) -------------

function AgeGate({ onDone }: { onDone: () => void }) {
  const [y, setY] = useState("");
  const [m, setM] = useState("");
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [under, setUnder] = useState(false);
  const [pending, start] = useTransition();
  const years = Array.from({ length: 100 }, (_, i) => new Date().getFullYear() - i);
  if (under) return <UnderThirteen />;
  return (
    <div data-gg-setup className="su-root fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-5 text-frost">
      <form
        className="glass relative w-full max-w-md space-y-5 rounded-[28px] p-7"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await confirmAgeTerms(Number(y), Number(m), ok);
            if (r.ok) onDone();
            else if (r.error === "under_13") setUnder(true);
            else setErr(r.error);
          });
        }}
      >
        <p className="eyebrow">Before we start</p>
        <h1 className="type-poster text-5xl">One quick thing.</h1>
        <BirthFields y={y} m={m} setY={setY} setM={setM} years={years} />
        <TermsCheck checked={ok} onChange={setOk} />
        {err && <p role="alert" className="text-sm text-pink">{err}</p>}
        <button className="btn-primary w-full" disabled={pending || !y || !m || !ok}>
          Continue
        </button>
      </form>
    </div>
  );
}

export function BirthFields({ y, m, setY, setM, years }: { y: string; m: string; setY: (v: string) => void; setM: (v: string) => void; years: number[] }) {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return (
    <fieldset>
      <legend className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Date of birth</legend>
      <div className="grid grid-cols-2 gap-3">
        <select aria-label="Birth month" required value={m} onChange={(e) => setM(e.target.value)} className="field-line">
          <option value="" disabled>Month</option>
          {months.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
        </select>
        <select aria-label="Birth year" required value={y} onChange={(e) => setY(e.target.value)} className="field-line">
          <option value="" disabled>Year</option>
          {years.map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>
    </fieldset>
  );
}

export function TermsCheck({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-sm text-frost/85">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#19e6ff]" />
      <span>
        I agree to the <a href="/terms" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Terms</a> and{" "}
        <a href="/guidelines" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Community Guidelines</a> and have read the{" "}
        <a href="/privacy" target="_blank" className="font-bold text-cyan underline-offset-4 hover:underline">Privacy Policy</a>.
      </span>
    </label>
  );
}

export function UnderThirteen() {
  return (
    <div data-gg-setup className="su-root fixed inset-0 z-[60] grid place-items-center p-5 text-frost">
      <section className="glass max-w-md space-y-4 rounded-[28px] p-8 text-center" role="status">
        <h1 className="type-poster text-5xl">Not yet.</h1>
        <p className="text-frost/85">GG is for players 13 and older. We didn&apos;t save anything you entered. See you when you&apos;re 13!</p>
        <Link href="/" className="btn-ghost">Back to GG</Link>
      </section>
    </div>
  );
}

// --- 1. CLAIM YOUR TAG -----------------------------------------------------------

const STATUS_COPY: Record<TokenStatus | "checking", string> = {
  checking: "Checking…",
  ok: "Available",
  mine: "That's yours",
  taken: "Taken",
  reserved: "Reserved",
  blocked: "Not allowed on GG",
  invalid: "3 to 20 characters: a-z, 0-9 or _",
};

function Identity({
  init,
  token,
  setToken,
  status,
  setStatus,
  display,
  setDisplay,
  setTyping,
}: {
  init: SetupInit;
  token: string;
  setToken: (v: string) => void;
  status: TokenStatus | "checking" | null;
  setStatus: (s: TokenStatus | "checking" | null) => void;
  display: string;
  setDisplay: (v: string) => void;
  setTyping: (v: boolean) => void;
}) {
  const locked = init.tokenClaimed && init.nextChange != null && new Date(init.nextChange) > new Date();
  const seq = useRef(0);
  useEffect(() => {
    const t = token.trim().toLowerCase();
    if (!t) return setStatus(null);
    if (!/^[a-z0-9_]{3,20}$/.test(t)) return setStatus("invalid");
    setStatus("checking");
    const n = ++seq.current;
    const id = setTimeout(async () => {
      const s = await checkToken(t);
      if (n === seq.current) setStatus(s);
    }, 350);
    return () => clearTimeout(id);
  }, [token, setStatus]);

  const good = status === "ok" || status === "mine";
  return (
    <div className="max-w-lg space-y-6">
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">G TOKEN</span>
        <span key={status === "taken" || status === "blocked" || status === "reserved" ? token : "k"} className={`relative flex items-center ${status && !good && status !== "checking" && status !== "invalid" ? "su-shake" : ""}`}>
          <span className="pointer-events-none absolute left-4 font-mono text-muted">@</span>
          <input
            value={token}
            onChange={(e) => setToken(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20))}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            readOnly={locked}
            autoCapitalize="none"
            autoComplete="username"
            spellCheck={false}
            aria-describedby="token-status token-rule"
            className="field-line ps-9 pe-32 font-mono text-lg"
          />
          <span id="token-status" aria-live="polite" className={`absolute right-4 flex items-center gap-1.5 font-mono text-xs font-bold uppercase ${good ? "text-cyan" : status === "checking" || !status ? "text-muted" : "text-pink"}`}>
            {good && (
              <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            )}
            {status ? STATUS_COPY[status] : ""}
          </span>
        </span>
        <span id="token-rule" className="mt-2 block text-xs text-muted">
          {locked
            ? `Your G TOKEN can change again from ${fmtDate(init.nextChange!)}.`
            : init.tokenClaimed
              ? "Changing it now uses your next change: after that, once every 2 years."
              : `This claim is free. After it, you can change your G TOKEN from ${fmtDate(init.freeClaimUntil)}, then once every 2 years.`}
        </span>
      </label>
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Display name</span>
        <input
          value={display}
          onChange={(e) => setDisplay(e.target.value.slice(0, 40))}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          placeholder="Eden"
          maxLength={40}
          className="field-line text-lg"
          dir="auto"
        />
      </label>
    </div>
  );
}

// --- 2. YOUR FACE ----------------------------------------------------------------

/** Renders a GG mark to a 256 px PNG so it can live in the avatars bucket like any photo. */
async function markToPng(id: AvatarMarkId): Promise<File> {
  const img = new Image();
  img.src = avatarMarkDataUri(id, 256);
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  c.getContext("2d")!.drawImage(img, 0, 0, 256, 256);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("png"))), "image/png"));
  return new File([blob], `${id}.png`, { type: "image/png" });
}

function AvatarStep({
  seed,
  current,
  onPreview,
  save,
  pending,
}: {
  seed: string;
  current: string | null;
  onPreview: (src: string | null) => void;
  save: (fn: () => Promise<{ ok: boolean; error?: string }>) => void;
  pending: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [mark, setMark] = useState<AvatarMarkId | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const initial = useRef(current);
  const pick = (m: AvatarMarkId) => {
    setFile(null);
    setMark(m);
    onPreview(avatarMarkDataUri(m));
  };
  const submit = () =>
    save(async () => {
      const f = file ?? (mark ? await markToPng(mark) : null);
      if (!f) return { ok: true };
      const fd = new FormData();
      fd.set("avatar", f);
      if (mark) fd.set("mark", mark);
      const r = await saveAvatar(fd);
      if (r.ok) onPreview(r.url);
      return r;
    });
  // Start the mark grid at a different mark per player, so new accounts don't all grab the same first one.
  const marks = useMemo(() => {
    let h = 0;
    for (const c of seed || "gg") h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const k = h % AVATAR_MARKS.length;
    return [...AVATAR_MARKS.slice(k), ...AVATAR_MARKS.slice(0, k)];
  }, [seed]);
  return (
    <div className="space-y-6">
      <label className="glass press flex cursor-pointer items-center gap-4 rounded-[22px] p-4 ring-1 ring-frost/10 hover:ring-cyan/50">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-frost text-void" aria-hidden>
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 16V4m0 0l-5 5m5-5l5 5M4 20h16" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <span>
          <span className="block font-bold">{file ? file.name : "Upload a photo"}</span>
          <span className="block text-xs text-muted">PNG, JPG, WEBP or GIF · under 2 MB · shown as a circle</span>
        </span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setErr(null);
            if (f && f.size > 2 * 1024 * 1024) return setErr("Photo must be under 2 MB.");
            setFile(f);
            setMark(null);
            onPreview(f ? URL.createObjectURL(f) : initial.current);
          }}
        />
      </label>
      <div>
        <p className="eyebrow mb-3">Or pick a GG mark</p>
        <ul className="grid grid-cols-6 gap-2 sm:gap-3">
          {marks.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={mark === m.id}
                aria-label={`${m.name} mark`}
                onClick={() => pick(m.id)}
                className={`press block aspect-square w-full rounded-full transition-shadow ${mark === m.id ? "shadow-[0_0_0_3px_#08070f,0_0_0_5px_#19e6ff,0_0_20px_rgb(25_230_255/.6)]" : "opacity-80 hover:opacity-100"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatarMarkDataUri(m.id, 96)} alt="" className="size-full rounded-full" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      {err && <p role="alert" className="text-sm text-pink">{err}</p>}
      <div className="flex justify-end">
        <button type="button" onClick={submit} disabled={pending || (!file && !mark && !current)} className="btn-primary min-w-40 disabled:opacity-40">
          {pending ? "Saving…" : file || mark ? "Use this" : "Next"}
        </button>
      </div>
    </div>
  );
}

// --- 3. YOUR SETUP ---------------------------------------------------------------

/**
 * Steam first: the fastest setup. One link fills PC, your games (most played first) and your
 * measured score, so "Your games" is pre-picked and "Get ranked" is skipped.
 */
function SteamFirst({ onLinked }: { onLinked: (gameIds: number[], rank: Awaited<ReturnType<typeof getMyRank>>) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const link = () =>
    start(async () => {
      setErr(null);
      try {
        const res = await fetch("/api/steam/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ steam: value }) });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) return setErr(`${data.error ?? "Steam did not answer."} Pick by hand below, or link later in Settings.`);
        const [ids, r] = await Promise.all([getSteamLibrary(), getMyRank()]);
        setDone(ids.length ? `Linked. ${ids.length} of your Steam games are picked below${r ? ", and you're ranked" : ""}.` : "Linked. None of your Steam games are on GG yet: pick by hand below.");
        onLinked(ids, r);
      } catch {
        setErr("No connection. Try again.");
      }
    });
  if (done) return <p role="status" className="rounded-2xl bg-cyan/10 px-4 py-3 text-sm text-cyan ring-1 ring-cyan/30">{done}</p>;
  return (
    <section className="glass space-y-3 rounded-[22px] p-5 ring-1 ring-cyan/30" aria-labelledby="steam-first-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="steam-first-h" className="font-display text-xl font-black uppercase" style={{ fontStretch: "80%" }}>
            Fastest: link Steam
          </h2>
          <p className="text-sm text-muted">We fill your games and your score. Skips two steps.</p>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="btn-primary min-h-10 px-5 text-xs">
            Link Steam
          </button>
        )}
      </div>
      {open && (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) link();
          }}
        >
          <label className="sr-only" htmlFor="steam-first">Steam ID64 or profile link</label>
          <input id="steam-first" value={value} onChange={(e) => setValue(e.target.value)} autoFocus autoComplete="off" placeholder="steamcommunity.com/id/yourname" className="field-line flex-1" />
          <button type="submit" disabled={pending || !value.trim()} className="btn-primary disabled:opacity-40">
            {pending ? "Reading Steam…" : "Fill it in"}
          </button>
        </form>
      )}
      {err && <p role="alert" className="text-sm text-pink">{err}</p>}
    </section>
  );
}

function Platforms({ all, picked, onToggle }: { all: Platform[]; picked: string[]; onToggle: (id: string) => void }) {
  return (
    <ul className="grid grid-cols-4 gap-x-2 gap-y-5 sm:grid-cols-4">
      {all.map((p) => {
        const on = picked.includes(p.id);
        const c = PLATFORM_COLOR[p.id] ?? "#19e6ff";
        return (
          <li key={p.id}>
            <button type="button" aria-pressed={on} onClick={() => onToggle(p.id)} className="press group flex w-full flex-col items-center gap-2 text-center">
              <span
                className={`cap-patch cap-metal grid size-[68px] place-items-center transition-[transform,opacity] duration-300 sm:size-[84px] ${on ? "-translate-y-1 rotate-[8deg]" : "opacity-75 group-hover:opacity-95"}`}
                style={{ filter: on ? `drop-shadow(0 0 14px ${c}99)` : "drop-shadow(0 10px 14px rgb(8 7 15 / .7))" }}
              >
                <span aria-hidden className="grid size-[76%] place-items-center rounded-full bg-void font-display text-xl font-black uppercase" style={{ color: c, boxShadow: `inset 0 0 0 2px ${on ? c : "transparent"}`, fontStretch: "75%" }}>
                  {p.name.replace(/[^A-Za-z ]/g, "").split(" ").map((w) => w[0]).join("").slice(0, 2)}
                </span>
              </span>
              <span className={`text-xs font-bold ${on ? "text-frost" : "text-muted"}`}>{p.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const CHIP = "press rounded-full px-3.5 py-2 text-sm font-bold ring-1 transition-colors";
const chipCls = (on: boolean) => `${CHIP} ${on ? "bg-cyan/15 text-cyan ring-cyan/60" : "text-muted ring-line hover:text-frost"}`;

function BandRow({ label, bands, value, onPick }: { label: string; bands: readonly string[]; value: number | null; onPick: (i: number | null) => void }) {
  return (
    <fieldset>
      <legend className="mb-3 font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {bands.map((b, i) => (
          <button key={b} type="button" aria-pressed={value === i} onClick={() => onPick(value === i ? null : i)} className={chipCls(value === i)}>
            {b}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Hours a week, years playing, up to 5 genres. All optional. */
function Habits({ weekly, years, genres, onWeekly, onYears, onGenre }: {
  weekly: number | null;
  years: number | null;
  genres: string[];
  onWeekly: (i: number | null) => void;
  onYears: (i: number | null) => void;
  onGenre: (id: string) => void;
}) {
  return (
    <div className="space-y-6 border-t border-line pt-6">
      <BandRow label="Hours a week" bands={WEEKLY_BANDS} value={weekly} onPick={onWeekly} />
      <BandRow label="Years playing" bands={YEARS_BANDS} value={years} onPick={onYears} />
      <fieldset>
        <legend className="mb-3 font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">
          Favourite genres <span className="text-frost/60">· {genres.length}/{MAX_GENRES}</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {GENRES.map((g) => {
            const on = genres.includes(g.id);
            return (
              <button key={g.id} type="button" aria-pressed={on} disabled={!on && genres.length >= MAX_GENRES} onClick={() => onGenre(g.id)} className={`${chipCls(on)} disabled:opacity-35`}>
                {g.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <p className="text-xs text-muted">Hours and years stay private. Genres show on your profile.</p>
    </div>
  );
}

// --- 4. YOUR GAMES ---------------------------------------------------------------

function Games({ all, mine, picked, main, onToggle, onMain }: { all: Game[]; mine: string[]; picked: number[]; main: number | null; onToggle: (id: number) => void; onMain: (id: number) => void }) {
  const [q, setQ] = useState("");
  // Games on the player's own platforms first; "All games" shows the rest too.
  const [onlyMine, setOnlyMine] = useState(mine.length > 0);
  const fits = (g: Game) => !mine.length || !g.platforms?.length || g.platforms.some((p) => mine.includes(p));
  const searched = q ? all.filter((g) => g.name.toLowerCase().includes(q.toLowerCase())) : all;
  const shown = (onlyMine && !q ? searched.filter((g) => fits(g) || picked.includes(g.id)) : searched)
    .slice()
    .sort((a, b) => Number(fits(b)) - Number(fits(a)));
  return (
    <div className="space-y-4">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search games" aria-label="Search games" className="field-line" />
      {mine.length > 0 && (
        <div role="group" aria-label="Which games to show" className="flex flex-wrap items-center gap-2 text-sm">
          <button type="button" aria-pressed={onlyMine} onClick={() => setOnlyMine(true)} className={`press rounded-full px-3 py-1 font-bold ${onlyMine ? "bg-frost text-void" : "text-muted ring-1 ring-frost/15"}`}>
            On my platforms
          </button>
          <button type="button" aria-pressed={!onlyMine} onClick={() => setOnlyMine(false)} className={`press rounded-full px-3 py-1 font-bold ${!onlyMine ? "bg-frost text-void" : "text-muted ring-1 ring-frost/15"}`}>
            All games
          </button>
        </div>
      )}
      {picked.length > 0 && (
        <p className="text-sm text-muted" aria-live="polite">
          <span className="num text-cyan">{picked.length}</span> picked · tap <span className="font-bold text-frost">Make main</span> on a picked game to switch your Main.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {shown.map((g) => {
          const on = picked.includes(g.id);
          const isMain = main === g.id;
          const plats = (g.platforms ?? []).slice().sort((a, b) => Number(mine.includes(b)) - Number(mine.includes(a)));
          return (
            <li key={g.id} className="relative">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(g.id)}
                className={`press relative block aspect-[16/10] w-full overflow-hidden rounded-[18px] transition-[box-shadow,opacity] ${on ? "shadow-[0_0_0_2px_#19e6ff,0_10px_30px_-10px_rgb(25_230_255/.6)]" : "opacity-80 ring-1 ring-frost/10 hover:opacity-100"}`}
              >
                <GameArt name={g.name} cover={g.cover_url} className="absolute inset-0 size-full" />
                <span className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-void via-void/80 to-transparent p-2 pt-8 text-left">
                  <span className="text-[12px] leading-tight font-bold">{g.name}</span>
                  {plats.length > 0 && (
                    <span className="flex flex-wrap gap-1" aria-label={`On ${plats.join(", ")}`}>
                      {plats.slice(0, 3).map((p) => <PlatformChip key={p} id={p} dim={mine.length > 0 && !mine.includes(p)} />)}
                      {plats.length > 3 && <span className="font-mono text-[9px] text-muted">+{plats.length - 3}</span>}
                    </span>
                  )}
                </span>
                {isMain && <span className="su-pop absolute top-2 left-2 rounded-full bg-pink px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.15em] text-void uppercase">Main</span>}
              </button>
              {on && !isMain && (
                <button type="button" onClick={() => onMain(g.id)} className="press absolute top-2 right-2 rounded-full bg-void/80 px-2 py-0.5 font-mono text-[10px] font-bold tracking-[0.1em] text-frost uppercase ring-1 ring-frost/30 hover:ring-pink">
                  Make main
                </button>
              )}
            </li>
          );
        })}
        {shown.length === 0 && <li className="col-span-full text-sm text-muted">No game with that name yet.</li>}
      </ul>
    </div>
  );
}

// --- 5. GET RANKED ---------------------------------------------------------------

function Rank({ linked, rank, setRank, games, main }: { linked: boolean; rank: RankView; setRank: (r: RankView) => void; games: { id: number; name: string }[]; main: number | null }) {
  const [mode, setMode] = useState<"choose" | "steam" | "self">("choose");
  const [steam, setSteam] = useState("");
  const [lines, setLines] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [game, setGame] = useState<number>(main ?? games[0]?.id ?? 0);
  const [hours, setHours] = useState<number | null>(null);
  const [peak, setPeak] = useState<number | null>(null);
  const [style, setStyle] = useState<Playstyle | null>(null);

  const linkSteam = () =>
    start(async () => {
      setErr(null);
      setLines([]);
      setRank({ kind: "scanning" });
      try {
        const res = await fetch("/api/steam/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ steam }) });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setRank({ kind: "sealed" });
          setErr(`${data.error ?? "Steam did not answer."} You can place yourself for now and link Steam later in Settings.`);
          return;
        }
        const finds = await getSteamFinds();
        setLines(finds.map((f) => `Found ${f.hours} h in ${f.name}`));
        const r = await getMyRank();
        if (r) setRank({ kind: "score", ...r });
        else {
          setRank({ kind: "sealed" });
          setErr("Linked. We need at least 60 minutes in a game with achievements to rank you. Place yourself for now; your real score lands after your next sync.");
        }
      } catch {
        setRank({ kind: "sealed" });
        setErr("No connection. Try again.");
      }
    });

  const place = () =>
    start(async () => {
      setErr(null);
      if (hours == null || peak == null || !style || !game) return;
      const r = await placeProvisional(game, hours, peak, style);
      if (!r.ok) return setErr(r.error);
      setRank({ kind: "score", score: r.score, percentile: null, type: r.type, provisional: true });
    });

  if (rank.kind === "score") {
    return (
      <div className="glass space-y-2 rounded-[22px] p-5" role="status">
        <p className="eyebrow text-cyan">{rank.provisional ? "Provisional · beta" : "Ranked"}</p>
        <p className="text-lg">
          Your GG score is <span className="num text-pink">{Math.round(rank.score)}</span>
          {rank.percentile != null ? <> · top <span className="num text-cyan">{Math.max(0.1, 100 - rank.percentile).toFixed(1)}%</span></> : null}.
        </p>
        <p className="text-sm text-muted">
          {rank.provisional
            ? "A beta skill score from your own answers. It is not ranked against measured players and is not used for research. Link Steam in Settings any time for the real thing."
            : "From your Steam achievements: rarer unlocks count more, compared with other players of the same game."}
        </p>
        {lines.map((l, i) => (
          <p key={l} className="su-line font-mono text-xs text-muted" style={{ animationDelay: `${i * 120}ms` }}>{l}</p>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {mode !== "self" && (
        <section className="glass space-y-3 rounded-[22px] p-5" aria-labelledby="steam-h">
          <h2 id="steam-h" className="font-display text-xl font-black uppercase" style={{ fontStretch: "80%" }}>Link Steam</h2>
          <p className="text-sm text-frost/80">We read your games, hours and achievements. Nothing else. Unlink and delete any time in Settings. Your Steam game details must be public.</p>
          {linked ? (
            <p className="text-sm text-cyan">Steam is linked. Your score lands after your next sync.</p>
          ) : (
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (steam.trim()) { setMode("steam"); linkSteam(); } }}>
              <label className="sr-only" htmlFor="su-steam">Steam ID64 or profile link</label>
              <input id="su-steam" value={steam} onChange={(e) => setSteam(e.target.value)} placeholder="steamcommunity.com/id/yourname" autoComplete="off" className="field-line flex-1" />
              <button className="btn-primary" disabled={pending || !steam.trim()}>{pending && mode === "steam" ? "Scanning…" : "Link Steam"}</button>
            </form>
          )}
          {pending && mode === "steam" && <p className="su-line font-mono text-xs text-cyan">Scanning your library…</p>}
        </section>
      )}

      {mode === "self" ? (
        <section className="glass space-y-4 rounded-[22px] p-5" aria-labelledby="self-h">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="self-h" className="font-display text-xl font-black uppercase" style={{ fontStretch: "80%" }}>Place yourself</h2>
            <button type="button" onClick={() => setMode("choose")} className="eyebrow hover:text-frost">Use Steam</button>
          </div>
          <p className="text-sm text-muted">Three answers give you a Provisional score (beta). It is labelled on your card and never mixed with measured scores.</p>
          <label className="block">
            <span className="eyebrow mb-2 block">Game</span>
            <select value={game} onChange={(e) => setGame(Number(e.target.value))} className="field-line">
              {games.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <Choice label="Hours played" options={HOURS_BANDS} value={hours} onChange={setHours} />
          <Choice label="Peak rank" options={PEAK_BANDS} value={peak} onChange={setPeak} />
          <Choice label="Playstyle" options={PLAYSTYLES.map((p) => p.label)} value={style ? PLAYSTYLES.findIndex((p) => p.id === style) : null} onChange={(i) => setStyle(PLAYSTYLES[i].id)} />
          <button type="button" onClick={place} disabled={pending || hours == null || peak == null || !style} className="btn-primary w-full disabled:opacity-40">
            {pending ? "Placing…" : "Place me"}
          </button>
        </section>
      ) : (
        <button type="button" onClick={() => setMode("self")} className="glass press flex w-full items-center justify-between rounded-[22px] p-5 text-left ring-1 ring-frost/10 hover:ring-cyan/50">
          <span>
            <span className="block font-display text-xl font-black uppercase" style={{ fontStretch: "80%" }}>No Steam?</span>
            <span className="block text-sm text-muted">Answer 3 questions for a Provisional score · beta</span>
          </span>
          <span aria-hidden className="text-2xl">→</span>
        </button>
      )}
      {err && <p role="alert" className="su-shake rounded-2xl bg-pink/10 px-4 py-3 text-sm ring-1 ring-pink/40">{err}</p>}
    </div>
  );
}

function Choice({ label, options, value, onChange }: { label: string; options: readonly string[]; value: number | null; onChange: (i: number) => void }) {
  return (
    <fieldset>
      <legend className="eyebrow mb-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o, i) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === i}
            onClick={() => onChange(i)}
            className={`press rounded-full px-3.5 py-2 text-sm font-bold ring-1 transition-colors ${value === i ? "bg-cyan/15 text-cyan ring-cyan/60" : "text-frost/85 ring-frost/15 hover:ring-frost/35"}`}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// --- 6. YOUR SQUAD ---------------------------------------------------------------

function deltaLabel(s: Suggestion) {
  if (s.delta == null) return s.score == null ? "unranked" : null;
  if (Math.abs(s.delta) <= 25) return "rival";
  return s.delta > 0 ? `+${s.delta} above you` : `${Math.abs(s.delta)} below you`;
}

function Squad({ save, pending }: { save: (fn: () => Promise<{ ok: boolean; error?: string }>) => void; pending: boolean }) {
  const [list, setList] = useState<Suggestion[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    getSuggestions().then((s) => {
      if (!live) return;
      setList(s);
      setPicked(s.slice(0, 3).map((x) => x.profile.id));
    });
    return () => {
      live = false;
    };
  }, []);

  if (!list) {
    return (
      <ul className="grid gap-2.5" aria-busy>
        {Array.from({ length: 6 }, (_, i) => <li key={i} className="glass h-[68px] animate-pulse rounded-[22px]" />)}
      </ul>
    );
  }
  return (
    <div className="space-y-6">
      {list.length === 0 ? (
        <p className="glass rounded-[22px] p-5 text-muted">No one to suggest yet. You might be one of the first: we&apos;ll find your squad as players join.</p>
      ) : (
        <ul className="grid gap-2.5">
          {list.map((s, i) => {
            const on = picked.includes(s.profile.id);
            const d = deltaLabel(s);
            return (
              <li key={s.profile.id} data-spot className="su-line glass flex items-center gap-3 rounded-[22px] p-3" style={{ animationDelay: `${i * 60}ms` }}>
                <Avatar profile={s.profile} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate font-bold" dir="auto">
                    <span className="truncate">{s.profile.display_name}</span>
                    {s.profile.is_verified && <VerifiedBadge />}
                  </p>
                  <p className="truncate font-mono text-xs text-muted">
                    @{s.profile.username}
                    {s.game ? ` · plays ${s.game}` : ""}
                    {s.samePlatform ? " · same platform" : ""}
                  </p>
                </div>
                {d && (
                  <span className={`num hidden shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold sm:inline ${d === "rival" ? "bg-pink/15 text-pink" : "bg-cyan/10 text-cyan"}`}>
                    {d}
                  </span>
                )}
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`Scout ${s.profile.display_name}`}
                  onClick={() => setPicked(toggle(picked, s.profile.id))}
                  className={`press h-9 shrink-0 rounded-full px-4 font-display text-xs font-black tracking-[0.12em] uppercase ${on ? "bg-frost/10 text-frost ring-1 ring-frost/25" : "bg-frost text-void"}`}
                >
                  {on ? "Scouting" : "Scout"}
                </button>
                {d && <span className="sr-only">{d}</span>}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={() => save(() => followMany(picked))} disabled={pending} className="btn-primary min-w-40 disabled:opacity-40">
          {pending ? "Saving…" : picked.length ? `Scout ${picked.length}` : "Next"}
        </button>
      </div>
    </div>
  );
}

// --- 7. CARD REVEAL --------------------------------------------------------------

function Reveal({ draft, next, onFrame, platforms }: { draft: CardDraft; next: string; onFrame: (c: Cosmetic) => void; platforms: { id: string; name: string }[] }) {
  const [drop, setDrop] = useState<WelcomeDrop | undefined>(undefined);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    revealCard()
      .then((d) => {
        setDrop(d);
        if (d) onFrame({ id: d.id, slot: "frame", name: d.name, rarity_id: d.rarity_id, asset: d.asset as Cosmetic["asset"] });
      })
      .catch(() => setDrop(null));
  }, [onFrame]);

  return (
    <div data-gg-setup className="su-root fixed inset-0 z-[60] overflow-y-auto text-frost">
      <div className="relative mx-auto flex min-h-full max-w-5xl flex-col items-center justify-center gap-4 px-5 py-5 lg:flex-row lg:gap-16 lg:py-10">
        {/* Phone: card, title, drop and both CTAs fit one iPhone 14 screen (844 px). */}
        <div className="w-[min(56vw,30svh,380px)] [perspective:1400px] lg:w-[380px]">
          <div className="su-flip">
            <LiveCard d={{ ...draft, typing: false }} className="w-full" />
          </div>
          <div className="mt-3">
            <RotationStrip items={platforms} small />
          </div>
        </div>
        <div className="w-full max-w-md space-y-3 text-center lg:space-y-6 lg:text-left">
          <p className="eyebrow hidden lg:block">Step 7 of 7 · Card reveal</p>
          <h1 className="type-poster text-[48px] sm:text-[88px]">
            You&apos;re <span className="text-holo">in.</span>
          </h1>
          <div className="glass rounded-[22px] p-4 text-left sm:p-5" role="status" aria-live="polite">
            {drop === undefined ? (
              <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">Opening your welcome drop…</p>
            ) : drop ? (
              <>
                <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-cyan uppercase">Welcome drop · setup reward</p>
                <p className="mt-1 font-display text-2xl font-black uppercase" style={{ fontStretch: "80%" }}>
                  {drop.name} <span className="text-[#b07bff]">· Epic frame</span>
                </p>
                <p className="mt-1 text-sm text-muted">Every new player gets this once, and it&apos;s on your card now. After this, a drop lands every 25 gg you receive.</p>
              </>
            ) : (
              <p className="text-sm text-muted">Your card is live.</p>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row-reverse">
            {/* Wait for reveal_card: it ends the setup gate, so entering earlier would bounce back to /setup. */}
            <button type="button" onClick={() => window.location.assign(next)} disabled={drop === undefined} aria-busy={drop === undefined} className="btn-primary flex-1 disabled:opacity-60">
              Enter GG
            </button>
            <ShareCardButton draft={draft} />
          </div>
          {/* D0 moment (product proposal section 4): the first GP is the fastest way to a first gg. */}
          <p className="text-sm text-muted">
            Got a clip?{" "}
            <a href="/create?type=gp" className="font-bold text-cyan underline-offset-4 hover:underline">
              Post your first GP
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
