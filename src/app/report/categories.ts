/** Report reasons shown to players. Ids match moderation_flags.category (migration 0007). */

export type ReportTarget = "post" | "gp" | "story" | "comment" | "profile" | "question" | "answer";
export const REPORT_CATEGORIES = [
  { id: "spam", label: "Spam or scam" },
  { id: "harassment", label: "Harassment or bullying" },
  { id: "hate", label: "Hate or slurs" },
  { id: "cheating", label: "Cheating, hacks or boosting" },
  { id: "sexual", label: "Sexual content" },
  { id: "violence", label: "Violence or threats" },
  { id: "impersonation", label: "Pretending to be someone else" },
  { id: "self_harm", label: "Someone may be at risk" },
  { id: "other", label: "Something else" },
] as const;
