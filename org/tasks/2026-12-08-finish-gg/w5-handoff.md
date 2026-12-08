# Handoff: W5 (CI, tests, security review, PWA, legal pages, help center) from platform-lead, qa-lead, appsec-lead to release-manager

Supervision: `platform-lead` (CI, headers) over `ci-engineer`; `qa-lead` over `qa-e2e-web`; `appsec-lead` over
`security-code-reviewer`; `mobile-lead` over `mobile-shell-dev` (PWA); `general-counsel` track: `privacy-counsel`,
`terms-policies-counsel`; `head-of-customer-success` track: `help-center-writer`.

- **Status:** done (one integration dependency: /guidelines from W3)
- **What I did:**
  - CI: `.github/workflows/ci.yml` on pull_request and push to main, three jobs: lint + typecheck
    (`next typegen && tsc --noEmit`), build + Playwright smoke tests (dummy `NEXT_PUBLIC_SUPABASE_*`), org roster
    check (`build_org.py --check` with pyyaml). New scripts `typecheck` and `test:e2e`; `@playwright/test` 1.63.0 devDependency.
  - Tests: `tests/e2e/` (public pages, logged-out redirects for 8 signed-in routes and /control, manifest, icons,
    security headers), desktop and Pixel 7 projects. `playwright.config.ts` uses `BASE_URL` if set, otherwise
    starts `next start` on `PORT`; `PW_CHROMIUM` overrides the browser; trace off.
  - Security: review with 20 findings (2 High, 8 Medium, 10 Low) in `security-review.md`. Fixed: open redirect
    in `/auth/confirm` (new `src/lib/safe-next.ts`), security headers and `poweredByHeader: false` in `next.config.ts`.
  - PWA: `src/app/manifest.ts` (name GG, standalone, Void `#08070F` background and theme, start `/feed`),
    icons in `public/icons/` (192, 512, maskable 512, SVG), `src/app/icon.svg`, `src/app/apple-icon.png` (180),
    `appleWebApp` metadata in the root layout. Proxy matcher skips `manifest.webmanifest`.
  - Legal and help: `/privacy` and `/terms` (marked "Draft pending legal review"), `/help` (account, G TOKEN rules,
    GP's 60 s, stories 24 h, drops every 25 gg, PRO tag, reporting, suspensions and appeals). Shared `DocPage`
    and `SiteFooter` components; footer added to the landing page and all three pages. `/privacy`, `/terms`,
    `/help`, `/guidelines` added to the proxy's public paths.
- **Where it is:** branch `task1/w5` (not pushed). Files: `.github/workflows/ci.yml`, `playwright.config.ts`,
  `tests/e2e/*.spec.ts`, `next.config.ts`, `src/proxy.ts`, `src/app/{privacy,terms,help}/page.tsx`,
  `src/app/manifest.ts`, `src/app/icon.svg`, `src/app/apple-icon.png`, `public/icons/*`, `src/app/layout.tsx`
  (metadata only), `src/app/page.tsx` (footer only), `src/components/{DocPage,SiteFooter}.tsx`,
  `src/lib/{safe-next,contact}.ts`, `src/app/auth/confirm/route.ts`, `org/tasks/2026-12-08-finish-gg/security-review.md`.
- **How I checked it:** `npm run lint` clean; `npm run typecheck` clean; `npx next build` passes with dummy env;
  `npx playwright test` against `next start -p 3105`: **44 passed, 2 failed** (the /guidelines test on desktop
  and mobile, 404 because W3 builds that page). The test is not skipped on purpose: it must pass after W3 is merged,
  and until then CI on this branch alone is red on that one test. `python3 org/scripts/build_org.py --check`: 150
  agents OK. Screenshots checked for /help (desktop), /privacy (mobile) and the landing footer. Open-redirect
  bypass (`/\evil.com` resolving to `https://evil.com/`) reproduced with Node before the fix.
- **What the next owner needs to know:**
  - **Merge conflicts likely** in `src/proxy.ts` (W3 may also add `/guidelines` or change `/control`),
    `src/app/layout.tsx` and `package.json`. Keep both sides.
  - **Open security items for other teams** (details in `security-review.md`): S-01 login `safeNext` in
    `src/app/actions.ts` (W2, swap to `safeNextPath`), S-02 story expiry / GP duration / media URL enforcement
    (W1, 0005), S-03 forgeable reports (W3, 0007), S-04 public gg ledger (W2, 0006). These four are conditions
    of the security gate. Migrations 0005-0008 still need appsec review against the checklist at the end of the doc.
  - **Contact placeholders:** `src/lib/contact.ts` holds `support@`, `privacy@`, `appeals@` and the legal entity
    as "to be confirmed". Founders and `general-counsel` must fill them before launch.
  - **Promises in the legal text that need code:** account deletion by email within 30 days (no delete button
    yet), Steam data deleted within 30 days of unlinking (W4), stored stories deleted within 30 days and media of
    removed content cleaned up (W1, S-08), moderation records kept 12 months, appeals reviewed by a different admin
    within 14 days, players told why they were actioned (W3 and T&S ops in W6). If any of these will not be built,
    `privacy-counsel` / `terms-policies-counsel` must change the text before it leaves draft.
  - Help center describes the Report button (W3) and equipping drops (W2) as available; check after integration.
    There is no password reset flow; help sends players to support (W2 could add Supabase reset).
  - Legal pages are drafts written by agents, not lawyer-reviewed; Hebrew versions not done.
  - PWA is installable (manifest + icons + standalone); no service worker or offline page yet (mobile-lead backlog).
  - CSP is minimal (`frame-ancestors` etc.); a full script CSP with nonces is a platform follow-up.
- **Gates still needed:** QA (`qa-lead`, rerun the suite after W1-W4 merge), Security (`appsec-lead`, conditions
  above + 0005-0008), Privacy and legal (`privacy-counsel`, `general-counsel` sign-off on the drafts), Brand
  (`brand-guardian`, icons and legal page look), Accessibility (`qa-visual-a11y`), Support readiness
  (`head-of-customer-success`, help center), then `release-manager`.
