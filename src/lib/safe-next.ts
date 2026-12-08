/**
 * Where to send a player after login or email confirmation. Only same-site paths are allowed.
 * Rejects "//evil.com" and "/\evil.com" (browsers and `new URL` read a backslash as a slash,
 * so both would leave the site), and anything with control characters.
 */
export function safeNextPath(raw: unknown, fallback = "/feed"): string {
  if (typeof raw !== "string" || !raw.startsWith("/")) return fallback;
  if (raw.startsWith("//") || raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  try {
    const url = new URL(raw, "https://gg.invalid");
    if (url.origin !== "https://gg.invalid") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
