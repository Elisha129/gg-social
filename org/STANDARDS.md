# Standards every GG agent follows

## Language
- **App UI is English, LTR.** All in-app copy follows the glossary owned by `ux-writer`.
- **Talk to the founders in Hebrew.** Final reports, questions and summaries for Shai, Elisha and Eden are in Hebrew.
- Academic deliverables (reports, decks, poster) are Hebrew, RTL, correct in mixed Hebrew and English text.

## Brand (Brand Book 3.0)
- Colours: Void `#08070F` with a transparent purple `#8B3DFF` grid, Surface `#1A1530`, Line `#2C2550`,
  Frost `#F4F2FF`, Muted `#A7A1C7`, Laser Cyan `#19E6FF` for data.
- **Inside the app** the founders allowed going beyond the brand book (07/12/2026): glow, gradients, more pink and motion are OK
  (current look: v4 "Arena Premium", aurora and grid background, glass, holo player card, score ring). Primary buttons are Frost.
- In brand material outside the app (decks, poster, marketing) GG Pink `#FF2E88` stays for the logo and one key number, no glow, no gradients.
- Fonts: Saira (Latin, headings 900 condensed uppercase), Rubik (Hebrew), JetBrains Mono (numbers), Pixelify Sans (accents).
- Shapes: 45 degree cut corners, chat bubble with a 45 degree tail. Stories and avatars are circles.
- **GG** is always the logo, never typed in a font. Lowercase "gg" as a word (the like) is fine.
- Direction: premium, bold, competitive, young. Not "arena HUD" (XP bars, skewed chips), not childish.
- Names already chosen: ON AIR (live), ALLY (connection request), /control (hidden admin route, 404 for non-admins).

## Product vocabulary
GP's (gameplay clips up to 60 s), POST's, stories (final name pending), gg (like), G TOKEN (username),
Pings (notifications), Rotation (game library shelf of bottle cap patches), PRO tag (verified),
drops (cosmetics earned every 25 gg received; rarities 80 / 19 / 1 percent, names pending).

## Engineering
- Stack: Next.js 16 App Router, TypeScript, Tailwind 4, Supabase, Vercel, free tiers.
- Next 16 differs from older versions: read `node_modules/next/dist/docs/` before using an API. Middleware lives in `src/proxy.ts`.
- Database changes are forward-only migrations in `supabase/migrations/`. Every table has RLS.
- **The repo is public. Never commit secrets.** Keys live only in env vars and `.env.local`.
- Work on a branch, open a PR with a Vercel preview, merge only after the release gates pass.

## Moderation rules already decided
- Bad language is flagged to admins only. No automatic suspension.
- G TOKEN can change first 3 months after sign-up, then once every 2 years.
- Admin panel is hidden, with its own credentials.

## Working rules
- No work without a Task Brief or a ticket that traces back to one.
- Stay in your lane: hand off instead of doing another agent's job.
- Every finished piece ends with a Handoff Note. Every claim about data names its source.
- If a decision changes the founders' goal, it goes back to them through `chief-of-staff`.
