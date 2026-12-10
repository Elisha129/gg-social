import { markById, markFor, markUri } from "@/lib/avatar-generated";
import type { ProfileLite } from "@/lib/types";
import { GG_PATH } from "./Logo";

const SIZES = {
  xs: "size-7",
  sm: "size-9",
  md: "size-11",
  lg: "size-16",
  xl: "size-28",
  "2xl": "size-24 sm:size-36",
} as const;

/**
 * Players are circles. No photo? A GG avatar mark: a chosen one (`avatar_url = "mark:<id>"`)
 * or a deterministic generated mark seeded by the player id (G TOKEN as a fallback).
 * Never a single letter.
 * ring: "story" = animated holo ring (unseen / live), "seen" = quiet hairline.
 */
export function Avatar({
  profile,
  size = "md",
  ring,
}: {
  profile: (Pick<ProfileLite, "display_name" | "username" | "avatar_url"> & { id?: string }) | null;
  size?: keyof typeof SIZES;
  ring?: "story" | "seen";
}) {
  const ringCls = ring === "story" ? "ring-holo" : "";
  const seen = ring === "seen" ? { boxShadow: "0 0 0 2px var(--color-void), 0 0 0 3.5px var(--color-line-hi)" } : {};
  const base = `${SIZES[size]} ${ringCls} relative inline-grid shrink-0 place-items-center rounded-full`;
  const url = profile?.avatar_url ?? null;

  // The official GG account always wears the logo: GG Pink bubble on Void (Brand Book 3.0).
  if (profile?.username === "gg") {
    return (
      <span className={base} style={seen} role="img" aria-label="GG">
        <span className="grid size-full place-items-center rounded-full bg-void shadow-[inset_0_0_0_1px_rgb(255_46_136/.35)]">
          <svg viewBox="30 46 202 168" className="h-[52%] w-auto translate-x-[2%] translate-y-[4%]" aria-hidden>
            <path fillRule="evenodd" d={GG_PATH} fill="#FF2E88" />
          </svg>
        </span>
      </span>
    );
  }

  if (url && !url.startsWith("mark:")) {
    return (
      <span className={base} style={seen}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="size-full rounded-full object-cover" />
      </span>
    );
  }
  const mark = (url && markById(url)) || markFor(profile?.id || profile?.username || "gg");
  return (
    <span aria-hidden className={base} style={seen} data-mark={mark.id}>
      <span
        className="size-full rounded-full bg-cover shadow-[inset_0_0_0_1px_rgb(244_242_255/.14)]"
        style={{ backgroundImage: `url("${markUri(mark.svg)}")` }}
      />
    </span>
  );
}
