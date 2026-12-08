/**
 * Tiny tap feedback for confirmations (follow, ally, equip, post). Android vibrates for
 * 10 ms; iOS ignores vibrate, so the visual pop (.confirm-pop) is the fallback.
 * Off when the player asked for reduced motion. Client only.
 */
export function tap(ms = 10) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  navigator.vibrate?.(ms);
}

/** Restarts the confirm pop on every press without remounting (keeps keyboard focus). */
export function popClass(pops: number) {
  return pops === 0 ? "" : pops % 2 ? "confirm-pop" : "confirm-pop-b";
}
