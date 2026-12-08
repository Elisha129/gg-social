/**
 * next/image only optimizes hosts listed in next.config.ts (images.remotePatterns:
 * https://*.supabase.co) and refuses local IPs. Anything else (the local Supabase on
 * http://127.0.0.1 in dev and e2e) is passed through unoptimized instead of erroring.
 */
export function unoptimized(src: string) {
  try {
    const u = new URL(src);
    return !(u.protocol === "https:" && u.hostname.endsWith(".supabase.co"));
  } catch {
    return true;
  }
}
