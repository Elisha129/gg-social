import type { ProfileLite } from "@/lib/types";

const SIZES = { sm: "size-9 text-sm", md: "size-12 text-base", lg: "size-24 text-3xl" } as const;

export function Avatar({ profile, size = "md" }: { profile: ProfileLite | null; size?: keyof typeof SIZES }) {
  const cls = `${SIZES[size]} cut-sm shrink-0 bg-surface object-cover`;
  if (profile?.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={profile.avatar_url} alt="" className={cls} />;
  }
  const letter = (profile?.display_name || profile?.username || "?").trim().charAt(0).toUpperCase();
  return (
    <span
      aria-hidden
      className={`${cls} grid place-items-center font-display font-extrabold text-muted`}
      style={{ boxShadow: "inset 0 0 0 1.5px var(--color-line)" }}
    >
      {letter}
    </span>
  );
}
