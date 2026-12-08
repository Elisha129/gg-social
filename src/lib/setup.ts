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

/** Under-13 stop: a cookie so sign-up cannot simply be retried with another year (guardrails section 1). */
export const AGE_BLOCK_COOKIE = "gg_age_block";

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
