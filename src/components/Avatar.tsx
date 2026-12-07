import { hash, hueOf } from "@/lib/art";
import type { ProfileLite } from "@/lib/types";

const SIZES = {
  xs: "size-7 text-[11px]",
  sm: "size-9 text-sm",
  md: "size-11 text-base",
  lg: "size-16 text-2xl",
  xl: "size-28 text-5xl",
  "2xl": "size-24 text-4xl sm:size-36 sm:text-6xl",
} as const;

/**
 * Players are circles. No photo? A generative gradient orb seeded by the G Token,
 * so every player has a distinct identity from day one.
 * ring: "story" = animated holo ring (unseen / live), "seen" = quiet hairline.
 */
export function Avatar({
  profile,
  size = "md",
  ring,
}: {
  profile: Pick<ProfileLite, "display_name" | "username" | "avatar_url"> | null;
  size?: keyof typeof SIZES;
  ring?: "story" | "seen";
}) {
  const key = profile?.username ?? "?";
  const h = hueOf(key);
  const h2 = (h + 40 + (hash(key) % 60)) % 360;
  const ringCls = ring === "story" ? "ring-holo" : "";
  const seen = ring === "seen" ? { boxShadow: "0 0 0 2px var(--color-void), 0 0 0 3.5px var(--color-line-hi)" } : {};
  const base = `${SIZES[size]} ${ringCls} relative inline-grid shrink-0 place-items-center rounded-full`;

  if (profile?.avatar_url) {
    return (
      <span className={base} style={seen}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={profile.avatar_url} alt="" className="size-full rounded-full object-cover" />
      </span>
    );
  }
  const letter = (profile?.display_name || profile?.username || "?").trim().charAt(0).toUpperCase();
  return (
    <span
      aria-hidden
      className={base}
      style={{
        ...seen,
        background: `radial-gradient(circle at 30% 25%, hsl(${h2} 95% 72% / .95), transparent 55%), radial-gradient(circle at 75% 80%, hsl(${h} 90% 45%), transparent 70%), linear-gradient(135deg, hsl(${h} 70% 22%), #120e24)`,
      }}
    >
      <span className="font-display leading-none font-black text-white/95 [text-shadow:0_2px_10px_rgb(8_7_15/.5)]" style={{ fontStretch: "75%" }}>
        {letter}
      </span>
    </span>
  );
}
