"use client";

import { useLinkStatus } from "next/link";

/**
 * Pending shimmer for a <Link> (Next 16 useLinkStatus). Put it inside the Link; the Link
 * needs `relative` and a border radius. Always rendered, fixed size: no layout shift.
 * It only lights up after 100 ms, so prefetched (instant) navigations never flash.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className="link-pending" data-link-pending={pending ? "" : undefined} />;
}
