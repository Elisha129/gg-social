/** Trust & Safety constants shared by /guidelines, the blocked screen and /control. Owner: policy-lead. */

/** Placeholder until the founders set up a real inbox (see W3 handoff). */
export const APPEALS_EMAIL = "appeals@gg.example";

/** Enforcement ladder, in order. Bad language is flagged to admins only, never auto-suspended. */
export const LADDER = [
  { step: "Flag", what: "Content is flagged by a report or our word list. A person on the team reviews it. Nothing happens automatically." },
  { step: "Warn", what: "First or minor breaks: the content is hidden and you get a warning." },
  { step: "Suspend", what: "Repeated or serious breaks: you can read GG but can't post, comment, gg or follow for 1 to 30 days." },
  { step: "Ban", what: "Severe or repeated breaks after a suspension: the account is closed and its content is hidden." },
] as const;

/** Suspension lengths offered to admins in /control (days). */
export const SUSPEND_DAYS = [1, 3, 7, 14, 30] as const;
