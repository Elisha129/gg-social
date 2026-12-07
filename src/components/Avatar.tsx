import type { ProfileLite } from "@/lib/types";

const SIZES = {
  xs: "size-7 text-xs",
  sm: "size-9 text-sm",
  md: "size-11 text-base",
  lg: "size-16 text-2xl",
  xl: "size-24 text-4xl",
} as const;

/** Players are circles (brand decision). Cut corners belong to panels, not people. */
export function Avatar({
  profile,
  size = "md",
  ring,
}: {
  profile: Pick<ProfileLite, "display_name" | "username" | "avatar_url"> | null;
  size?: keyof typeof SIZES;
  ring?: "story" | "seen";
}) {
  const ringCls = ring === "story" ? "ring-story" : ring === "seen" ? "ring-seen" : "";
  const cls = `${SIZES[size]} ${ringCls} shrink-0 rounded-full bg-surface object-cover`;
  if (profile?.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={profile.avatar_url} alt="" className={cls} />;
  }
  const letter = (profile?.display_name || profile?.username || "?").trim().charAt(0).toUpperCase();
  return (
    <span
      aria-hidden
      className={`${cls} grid place-items-center bg-raised font-display font-black text-frost/80`}
      style={ring ? undefined : { boxShadow: "inset 0 0 0 1px var(--color-line-hi)" }}
    >
      {letter}
    </span>
  );
}
