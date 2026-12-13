/** Player Setup: shared constants and types (client and server). Spec: proposal-design.md section 2. */

export const SETUP_STEPS = ["identity", "avatar", "platforms", "games", "rank", "squad", "card_revealed"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** The 6 steps counted by "Finish your card · n of 6" (the reveal is the reward, not a chore). */
export const CARD_STEPS = SETUP_STEPS.slice(0, 6) as readonly Exclude<SetupStep, "card_revealed">[];

export const STEP_LABEL: Record<SetupStep, string> = {
  identity: "Claim your tag",
  avatar: "Your face",
  platforms: "Your setup",
  games: "Your games",
  rank: "Get ranked",
  squad: "Your squad",
  card_revealed: "Card reveal",
};

export const isSetupStep = (v: unknown): v is SetupStep => typeof v === "string" && (SETUP_STEPS as readonly string[]).includes(v);

/** Version of the Terms + Guidelines a player accepts at sign-up (stored with the timestamp). */
export const TERMS_VERSION = "2026-12-08-draft";

/** Youngest age that can make a GG account. */
export const MIN_AGE = 13;

/** Age from birth month + year, counting the birthday as the last day of that month (the safe side). */
export function ageFrom(year: number, month: number, now = new Date()) {
  let age = now.getFullYear() - year;
  const birthdayPassed = now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= new Date(year, month, 0).getDate());
  if (!birthdayPassed) age--;
  return age;
}

/**
 * Birth month + year check, shared by sign-up and setup (client and server).
 * Returns an error message, or null when the date is fine. A wrong date never locks the player
 * out: they fix it and try again (founder decision 13/12/2026, replaces the old 24 h cookie block).
 */
export function birthError(year: number, month: number): string | null {
  const thisYear = new Date().getFullYear();
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1900 || year > thisYear)
    return "Pick your birth month and year.";
  if (ageFrom(year, month) < MIN_AGE) return AGE_TOO_YOUNG;
  return null;
}

export const AGE_TOO_YOUNG = `GG is for players ${MIN_AGE} and older. Check your birth month and year and try again.`;

/** Days a dismissed "Finish your card" step stays hidden. */
export const DISMISS_DAYS = 7;

/**
 * Signed-in paths that a player who has not finished setup can still open.
 * Everything else redirects to /setup (gate in AccountGate, founder decision c).
 */
export const SETUP_OPEN_PATHS = ["/setup", "/onboarding", "/settings", "/privacy", "/terms", "/guidelines", "/help", "/auth", "/login", "/signup", "/api"];

export const isSetupOpenPath = (path: string) => SETUP_OPEN_PATHS.some((p) => path === p || path.startsWith(p + "/"));

export type Progress = { step: SetupStep; done: boolean; skipped_at: string | null; dismissed_at: string | null }[];

/** Self-placement answers (index = band stored in provisional_scores). */
export const HOURS_BANDS = ["Under 50 h", "50 to 200 h", "200 to 500 h", "500 to 1,000 h", "1,000 h +"] as const;
export const PEAK_BANDS = ["Casual, no ranked", "Low ranks", "Middle ranks", "High ranks", "Top 1% / pro"] as const;
export const PLAYSTYLES = [
  { id: "aggressive", label: "Aggressive" },
  { id: "tactical", label: "Tactical" },
  { id: "support", label: "Support" },
  { id: "solo", label: "Solo carry" },
  { id: "team", label: "Team player" },
] as const;
export type Playstyle = (typeof PLAYSTYLES)[number]["id"];

/** Brand colour for platform caps (YOUR SETUP). */
export const PLATFORM_COLOR: Record<string, string> = {
  steam: "#66C0F4",
  playstation: "#6E9BFF", // lighter than the brand blue: 4.5:1 on Void for the cap letter
  xbox: "#3FD14B",
  nintendo: "#FF3B3B",
  epic: "#F4F2FF",
  battlenet: "#1AA0FF",
  riot: "#FF4655",
  mobile: "#19E6FF",
};

/** Play habits (YOUR SETUP step; index = band stored in profile_private). Data team field list, 10/12/2026. */
export const WEEKLY_BANDS = ["Under 5 h", "5 to 10 h", "10 to 20 h", "20 to 40 h", "40 h +"] as const;
export const YEARS_BANDS = ["Under 1 year", "1 to 3 years", "3 to 5 years", "5 to 10 years", "10 years +"] as const;
/** Genre ids must match save_play_habits() in 0017. Max 5 per player. */
export const GENRES = [
  { id: "fps", label: "FPS" },
  { id: "battle_royale", label: "Battle royale" },
  { id: "moba", label: "MOBA" },
  { id: "rpg", label: "RPG" },
  { id: "action", label: "Action" },
  { id: "fighting", label: "Fighting" },
  { id: "sports", label: "Sports" },
  { id: "racing", label: "Racing" },
  { id: "strategy", label: "Strategy" },
  { id: "survival", label: "Survival" },
  { id: "sandbox", label: "Sandbox" },
  { id: "horror", label: "Horror" },
  { id: "roguelike", label: "Roguelike" },
  { id: "platformer", label: "Platformer" },
  { id: "mmo", label: "MMO" },
  { id: "card", label: "Card" },
  { id: "party", label: "Party" },
  { id: "sim", label: "Sim" },
] as const;
export const MAX_GENRES = 5;
