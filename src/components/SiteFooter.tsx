import Link from "next/link";
import { Logo } from "./Logo";

const LINKS = [
  { href: "/help", label: "Help" },
  { href: "/guidelines", label: "Guidelines" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

/** Footer for public pages (landing, legal, help). */
export function SiteFooter() {
  return (
    <footer className="relative z-10 mt-24 border-t border-line/60 pt-8 pb-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <Link href="/" aria-label="GG home" className="shrink-0">
          <Logo className="h-7 w-auto" />
        </Link>
        <nav aria-label="Legal and help" className="flex flex-wrap gap-x-5 gap-y-2">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="font-display text-sm font-black tracking-[0.1em] text-muted uppercase hover:text-frost"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="font-mono text-xs text-muted sm:ms-auto">Every game. One rank.</p>
      </div>
    </footer>
  );
}
