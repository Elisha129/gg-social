-- GG social network: first schema.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste this file > Run.
--
-- Layout:
--   1. Players: profiles, platforms, games, favourite games
--   2. Social: posts, likes, comments, follows
--   3. Reserved for later (empty now): Steam library, achievements, skill score
--   4. Security (row level security) and storage for avatars

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Players
-- ---------------------------------------------------------------------------

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      text not null unique
                check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name  text not null check (char_length(display_name) between 1 and 40),
  bio           text check (char_length(bio) <= 280),
  avatar_url    text,
  -- Steam link (filled later by the Steam connection / daily pull).
  steam_id64    text unique check (steam_id64 ~ '^7656119[0-9]{10}$'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index profiles_username_trgm on public.profiles
  using gin (username extensions.gin_trgm_ops);
create index profiles_display_trgm on public.profiles
  using gin (display_name extensions.gin_trgm_ops);

create table public.platforms (
  id    text primary key,          -- 'steam', 'playstation', ...
  name  text not null,
  sort  int  not null default 0
);

insert into public.platforms (id, name, sort) values
  ('steam', 'Steam', 1),
  ('playstation', 'PlayStation', 2),
  ('xbox', 'Xbox', 3),
  ('nintendo', 'Nintendo Switch', 4),
  ('epic', 'Epic Games', 5),
  ('battlenet', 'Battle.net', 6),
  ('riot', 'Riot Games', 7),
  ('mobile', 'Mobile', 8);

create table public.profile_platforms (
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  platform_id  text not null references public.platforms (id),
  handle       text check (char_length(handle) <= 60),  -- gamertag on that platform
  primary key (profile_id, platform_id)
);

create table public.games (
  id            bigint generated always as identity primary key,
  name          text not null,
  slug          text not null unique,
  steam_appid   int unique,          -- joins to Steam Web API data
  cover_url     text,
  created_at    timestamptz not null default now()
);

create table public.profile_favorite_games (
  profile_id  uuid   not null references public.profiles (id) on delete cascade,
  game_id     bigint not null references public.games (id) on delete cascade,
  position    smallint not null default 0,
  primary key (profile_id, game_id)
);

-- ---------------------------------------------------------------------------
-- 2. Social
-- ---------------------------------------------------------------------------

create table public.posts (
  id          bigint generated always as identity primary key,
  author_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  game_id     bigint references public.games (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index posts_author_idx on public.posts (author_id, created_at desc);
create index posts_created_idx on public.posts (created_at desc);

create table public.post_likes (
  post_id     bigint not null references public.posts (id) on delete cascade,
  profile_id  uuid   not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (post_id, profile_id)
);

create table public.comments (
  id          bigint generated always as identity primary key,
  post_id     bigint not null references public.posts (id) on delete cascade,
  author_id   uuid   not null references public.profiles (id) on delete cascade,
  body        text   not null check (char_length(body) between 1 and 500),
  created_at  timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);

create table public.follows (
  follower_id   uuid not null references public.profiles (id) on delete cascade,
  following_id  uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

-- ---------------------------------------------------------------------------
-- 3. Reserved for later: Steam data and the skill score.
--    Empty for now. Written only by the server (service role), read by all.
-- ---------------------------------------------------------------------------

-- A player's library: one row per game they own / played.
create table public.player_games (
  profile_id        uuid   not null references public.profiles (id) on delete cascade,
  game_id           bigint not null references public.games (id) on delete cascade,
  source            text   not null default 'steam',
  playtime_minutes  int    not null default 0,
  last_played_at    timestamptz,
  synced_at         timestamptz not null default now(),
  primary key (profile_id, game_id, source)
);

-- Achievement definitions per game, with global rarity from Steam.
create table public.game_achievements (
  game_id          bigint not null references public.games (id) on delete cascade,
  api_name         text   not null,
  display_name     text,
  global_percent   numeric(6,3),       -- % of all players who unlocked it
  primary key (game_id, api_name)
);

-- Which achievements a player unlocked, and when.
create table public.player_achievements (
  profile_id   uuid   not null references public.profiles (id) on delete cascade,
  game_id      bigint not null,
  api_name     text   not null,
  unlocked_at  timestamptz,
  primary key (profile_id, game_id, api_name),
  foreign key (game_id, api_name)
    references public.game_achievements (game_id, api_name) on delete cascade
);

-- Model output. game_id null = overall score across all games.
create table public.skill_scores (
  id             bigint generated always as identity primary key,
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  game_id        bigint references public.games (id) on delete cascade,
  score          numeric(6,2) not null,
  percentile     numeric(5,2),
  player_type    text check (player_type in ('skilled', 'persistent')),  -- "שחקן מיומן" / "שחקן מתמיד"
  model_version  text not null,
  computed_at    timestamptz not null default now()
);
create index skill_scores_profile_idx on public.skill_scores (profile_id, computed_at desc);

-- ---------------------------------------------------------------------------
-- Auto-create a profile when someone signs up.
-- The sign-up form sends username + display_name in the user metadata.
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  base text;
  uname text;
begin
  base := lower(regexp_replace(
            coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
            '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then base := 'player' || base; end if;
  uname := left(base, 20);
  while exists (select 1 from public.profiles where username = uname) loop
    uname := left(base, 15) || floor(random() * 90000 + 10000)::text;
  end loop;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    uname,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), uname), 40)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Security: you can only change your own rows.
-- ---------------------------------------------------------------------------

alter table public.profiles               enable row level security;
alter table public.platforms              enable row level security;
alter table public.profile_platforms      enable row level security;
alter table public.games                  enable row level security;
alter table public.profile_favorite_games enable row level security;
alter table public.posts                  enable row level security;
alter table public.post_likes             enable row level security;
alter table public.comments               enable row level security;
alter table public.follows                enable row level security;
alter table public.player_games           enable row level security;
alter table public.game_achievements      enable row level security;
alter table public.player_achievements    enable row level security;
alter table public.skill_scores           enable row level security;

-- Read access
create policy "read" on public.profiles               for select using (true);
create policy "read" on public.platforms              for select using (true);
create policy "read" on public.profile_platforms      for select using (true);
create policy "read" on public.games                  for select using (true);
create policy "read" on public.profile_favorite_games for select using (true);
create policy "read" on public.posts                  for select to authenticated using (true);
create policy "read" on public.post_likes             for select to authenticated using (true);
create policy "read" on public.comments               for select to authenticated using (true);
create policy "read" on public.follows                for select to authenticated using (true);
create policy "read" on public.player_games           for select using (true);
create policy "read" on public.game_achievements      for select using (true);
create policy "read" on public.player_achievements    for select using (true);
create policy "read" on public.skill_scores           for select using (true);

-- Own profile
create policy "update own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Own platforms and favourite games
create policy "write own" on public.profile_platforms for all to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);
create policy "write own" on public.profile_favorite_games for all to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);

-- Posts and comments: create / delete your own
create policy "insert own" on public.posts for insert to authenticated
  with check ((select auth.uid()) = author_id);
create policy "delete own" on public.posts for delete to authenticated
  using ((select auth.uid()) = author_id);
create policy "insert own" on public.comments for insert to authenticated
  with check ((select auth.uid()) = author_id);
create policy "delete own" on public.comments for delete to authenticated
  using ((select auth.uid()) = author_id);

-- Likes and follows: add / remove your own
create policy "insert own" on public.post_likes for insert to authenticated
  with check ((select auth.uid()) = profile_id);
create policy "delete own" on public.post_likes for delete to authenticated
  using ((select auth.uid()) = profile_id);
create policy "insert own" on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower_id);
create policy "delete own" on public.follows for delete to authenticated
  using ((select auth.uid()) = follower_id);

-- Games list and Steam / score tables: no write policies on purpose (server only).

-- ---------------------------------------------------------------------------
-- Views (security_invoker: they respect the rules above)
-- ---------------------------------------------------------------------------

-- Friends = players who follow each other.
create view public.friends with (security_invoker = true) as
  select a.follower_id as profile_id, a.following_id as friend_id
  from public.follows a
  join public.follows b
    on b.follower_id = a.following_id and b.following_id = a.follower_id;

-- Posts with like / comment counts, used by the feed.
create view public.post_feed with (security_invoker = true) as
  select p.id, p.author_id, p.body, p.game_id, p.created_at,
         (select count(*) from public.post_likes l where l.post_id = p.id)::int as like_count,
         (select count(*) from public.comments c where c.post_id = p.id)::int as comment_count
  from public.posts p;

-- ---------------------------------------------------------------------------
-- Storage: public "avatars" bucket, each player writes only in their own folder.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

-- Uploads need to see their own files (the bucket itself is public for reading).
create policy "avatar read own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Starter games list.
-- ---------------------------------------------------------------------------

insert into public.games (name, slug, steam_appid) values
  ('Counter-Strike 2', 'counter-strike-2', 730),
  ('Dota 2', 'dota-2', 570),
  ('Apex Legends', 'apex-legends', 1172470),
  ('Rocket League', 'rocket-league', 252950),
  ('Elden Ring', 'elden-ring', 1245620),
  ('Baldur''s Gate 3', 'baldurs-gate-3', 1086940),
  ('Cyberpunk 2077', 'cyberpunk-2077', 1091500),
  ('Stardew Valley', 'stardew-valley', 413150),
  ('Terraria', 'terraria', 105600),
  ('Hollow Knight', 'hollow-knight', 367520),
  ('Celeste', 'celeste', 504230),
  ('Rainbow Six Siege', 'rainbow-six-siege', 359550),
  ('PUBG: Battlegrounds', 'pubg', 578080),
  ('Team Fortress 2', 'team-fortress-2', 440),
  ('Grand Theft Auto V', 'gta-v', 271590),
  ('Helldivers 2', 'helldivers-2', 553850),
  ('Minecraft', 'minecraft', null),
  ('Fortnite', 'fortnite', null),
  ('League of Legends', 'league-of-legends', null),
  ('Valorant', 'valorant', null),
  ('Overwatch 2', 'overwatch-2', 2357570);
