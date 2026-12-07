"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ username }: { username: string | null }) {
  const path = usePathname();
  const links = [
    { href: "/feed", label: "Feed" },
    { href: "/search", label: "Players" },
    ...(username ? [{ href: `/u/${username}`, label: "My profile" }] : []),
    { href: "/settings", label: "Settings" },
  ];
  return (
    <nav className="flex min-w-0 gap-1 overflow-x-auto" aria-label="Main">
      {links.map((l) => {
        const active = path === l.href || path.startsWith(l.href + "/");
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 px-2.5 py-5 text-sm font-medium sm:text-base ${
              active ? "text-frost shadow-[inset_0_-2px_var(--color-cyan)]" : "text-muted hover:text-frost"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
