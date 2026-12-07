# GG · Every game. One rank.

The social network for players. Final project by Shai, Elisha and Eden (Data Science, Ruppin).

**MVP (this version):** sign up / log in, player card (avatar, name, bio, platforms, favourite games),
feed with posts, gg (likes) and comments, follow and friends (mutual follows), player search.

**Reserved for later:** GG skill score, Skilled / Persistent badge, next-game pick, ask an expert,
leaderboard, Steam link. The tables for these already exist (empty) so they plug in without rework.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, TypeScript, Tailwind CSS 4)
- [Supabase](https://supabase.com): auth, Postgres, storage for avatars
- [Vercel](https://vercel.com): hosting, a preview link for every pull request

## Set up (once)

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com/dashboard).
2. **SQL Editor → New query**, paste all of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql), press **Run**.
3. **Authentication → Sign In / Providers → Email**: for class demos you can turn off *Confirm email*
   so sign-up works instantly. If you keep it on, set **Authentication → URL Configuration → Site URL**
   to your Vercel address.
4. **Project Settings → API Keys**: copy the *Project URL* and the *Publishable key*.

### 2. Vercel

1. [vercel.com/new](https://vercel.com/new) → import `gg-social` from GitHub.
2. Under *Environment Variables* add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Deploy. Every pull request now gets its own preview link.

Changed the variables later? Redeploy, since they are baked into the build.

## Run on your computer

```bash
npm install
cp .env.example .env.local   # fill in the two values
npm run dev                  # http://localhost:3000
```

Or run Supabase locally with Docker: `npx supabase start`, then use the URL and publishable key it prints.

## Data model

| Area | Tables |
| --- | --- |
| Players | `profiles` (incl. `steam_id64`), `platforms`, `profile_platforms`, `games` (incl. `steam_appid`), `profile_favorite_games` |
| Social | `posts`, `post_likes`, `comments`, `follows`; views `friends`, `post_feed` |
| Later: Steam + score | `player_games` (hours), `game_achievements` (global rarity), `player_achievements`, `skill_scores` (`score`, `percentile`, `player_type`, `model_version`) |

Row level security is on for every table: everyone signed in can read, and players can only change their own rows.
The Steam and score tables have no write rules on purpose: only the server (service role key, e.g. the daily
Steam pull) writes them.

## Brand

Colours, fonts and shapes follow GG Brand Book 3.0 (`src/app/globals.css`).
GG Pink is only for the logo and one key number per screen. Cyan is for data. The logo is an SVG (`src/components/Logo.tsx`), never typed text.
