import { SiteFooter } from "./SiteFooter";

/**
 * Long-form page (privacy, terms, help) in the v4 look: glowing eyebrow, poster headline,
 * a glass panel holding readable prose, and the public footer.
 */
export function DocPage({
  eyebrow,
  title,
  accent,
  updated,
  draft = false,
  toc,
  children,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  /** Last updated, shown as dd/mm/yyyy. */
  updated: string;
  /** Shows the "draft pending legal review" banner. */
  draft?: boolean;
  /** In-page contents: [anchor id, label]. */
  toc?: [string, string][];
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <header className="space-y-5">
        <p className="flex items-center gap-2.5 font-mono text-xs font-bold tracking-[0.2em] text-cyan uppercase">
          <span className="live-dot size-2 rounded-full bg-cyan shadow-[0_0_12px_#19e6ff]" />
          {eyebrow}
        </p>
        <h1 className="type-poster text-6xl leading-[0.9] sm:text-8xl">
          {title}
          {accent && <span className="text-holo block">{accent}</span>}
        </h1>
        <p className="font-mono text-xs text-muted">Last updated {updated}</p>
        {draft && (
          <p role="note" className="rounded-2xl bg-cyan/10 px-4 py-3 text-sm text-cyan ring-1 ring-cyan/30">
            Draft pending legal review. This text explains how GG works today and may change before launch.
          </p>
        )}
      </header>

      {toc && (
        <nav aria-label="On this page" className="mt-8 flex flex-wrap gap-2">
          {toc.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-full bg-surface px-3 py-1.5 text-sm text-muted ring-1 ring-line hover:text-frost">
              {label}
            </a>
          ))}
        </nav>
      )}

      <article
        data-spot
        className="glass mt-8 space-y-4 rounded-[28px] p-6 leading-relaxed text-frost/85 sm:p-10 [&_a]:text-cyan [&_a]:underline [&_a]:underline-offset-4 [&_h2]:scroll-mt-24 [&_h2]:pt-6 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-black [&_h2]:tracking-[0.04em] [&_h2]:text-frost [&_h2]:uppercase [&_h2:first-child]:pt-0 [&_h3]:pt-2 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-extrabold [&_h3]:text-frost [&_li]:ps-1 [&_strong]:text-frost [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:ps-6"
      >
        {children}
      </article>

      <SiteFooter />
    </div>
  );
}
