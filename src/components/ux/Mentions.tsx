import Link from "next/link";
import { Fragment } from "react";

/** Turns @g_token in text into links to that player's profile. */
export function Mentions({ text }: { text: string }) {
  const parts = text.split(/(@[a-z0-9_]{3,20})(?![a-z0-9_])/gi);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <Link key={i} href={`/u/${p.slice(1).toLowerCase()}`} className="text-cyan hover:underline">
            {p}
          </Link>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}
