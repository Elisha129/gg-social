import { redirect } from "next/navigation";

/** Replaced by Player Setup (UX uplift P1). Old links and bookmarks land on /setup. */
export default function OnboardingPage() {
  redirect("/setup");
}
