-- 0013: games are linked to the platforms they run on (founder meeting 08/12/2026: "no game is tagged with a platform").
-- * game_platforms: which platforms each game is on (public read, admin write).
-- * profile_games.platform_id: where THIS player plays the game; filled automatically from the
--   player's own platforms, so every saved game carries a game + platform tag.
-- * games.cover_url: Steam header art for games with a Steam app id (the UI falls back to generated art).
-- Safe to run once on a DB at 0012. No DROP statements.

create table if not exists public.game_platforms (
  game_id     bigint not null references public.games (id) on delete cascade,
  platform_id text   not null references public.platforms (id) on delete cascade,
  primary key (game_id, platform_id)
);
create index if not exists game_platforms_platform_idx on public.game_platforms (platform_id);
alter table public.game_platforms enable row level security;
create policy "read" on public.game_platforms for select using (true);
-- Writes only through the service role / SQL editor (no policy for authenticated).
-- Explicit grants: on the live project new tables don't always get the default ones (see 0012).
grant select on table public.game_platforms to anon, authenticated;
grant all on table public.game_platforms to service_role;

-- Starter catalogue, by slug so it works whatever the game ids are.
insert into public.game_platforms (game_id, platform_id)
select g.id, m.platform_id
from (values
  ('counter-strike-2', 'steam'),
  ('dota-2', 'steam'),
  ('apex-legends', 'steam'), ('apex-legends', 'playstation'), ('apex-legends', 'xbox'), ('apex-legends', 'nintendo'), ('apex-legends', 'epic'),
  ('rocket-league', 'epic'), ('rocket-league', 'steam'), ('rocket-league', 'playstation'), ('rocket-league', 'xbox'), ('rocket-league', 'nintendo'),
  ('elden-ring', 'steam'), ('elden-ring', 'playstation'), ('elden-ring', 'xbox'),
  ('baldurs-gate-3', 'steam'), ('baldurs-gate-3', 'playstation'), ('baldurs-gate-3', 'xbox'),
  ('cyberpunk-2077', 'steam'), ('cyberpunk-2077', 'playstation'), ('cyberpunk-2077', 'xbox'), ('cyberpunk-2077', 'epic'),
  ('stardew-valley', 'steam'), ('stardew-valley', 'playstation'), ('stardew-valley', 'xbox'), ('stardew-valley', 'nintendo'), ('stardew-valley', 'mobile'),
  ('terraria', 'steam'), ('terraria', 'playstation'), ('terraria', 'xbox'), ('terraria', 'nintendo'), ('terraria', 'mobile'),
  ('hollow-knight', 'steam'), ('hollow-knight', 'playstation'), ('hollow-knight', 'xbox'), ('hollow-knight', 'nintendo'),
  ('celeste', 'steam'), ('celeste', 'playstation'), ('celeste', 'xbox'), ('celeste', 'nintendo'), ('celeste', 'epic'),
  ('rainbow-six-siege', 'steam'), ('rainbow-six-siege', 'playstation'), ('rainbow-six-siege', 'xbox'),
  ('pubg', 'steam'), ('pubg', 'playstation'), ('pubg', 'xbox'), ('pubg', 'mobile'),
  ('team-fortress-2', 'steam'),
  ('gta-v', 'steam'), ('gta-v', 'playstation'), ('gta-v', 'xbox'), ('gta-v', 'epic'),
  ('helldivers-2', 'steam'), ('helldivers-2', 'playstation'), ('helldivers-2', 'xbox'),
  ('minecraft', 'playstation'), ('minecraft', 'xbox'), ('minecraft', 'nintendo'), ('minecraft', 'mobile'),
  ('fortnite', 'epic'), ('fortnite', 'playstation'), ('fortnite', 'xbox'), ('fortnite', 'nintendo'), ('fortnite', 'mobile'),
  ('league-of-legends', 'riot'),
  ('valorant', 'riot'), ('valorant', 'playstation'), ('valorant', 'xbox'),
  ('overwatch-2', 'battlenet'), ('overwatch-2', 'steam'), ('overwatch-2', 'playstation'), ('overwatch-2', 'xbox'), ('overwatch-2', 'nintendo')
) as m (slug, platform_id)
join public.games g on g.slug = m.slug
on conflict do nothing;

-- Any other game with a Steam app id (e.g. added by the Steam sync) is at least on Steam.
insert into public.game_platforms (game_id, platform_id)
select id, 'steam' from public.games where steam_appid is not null
on conflict do nothing;

create or replace function public.games_default_platform()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.steam_appid is not null then
    insert into public.game_platforms (game_id, platform_id) values (new.id, 'steam') on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.games_default_platform() from public, anon, authenticated;
drop trigger if exists games_default_platform on public.games;
create trigger games_default_platform after insert on public.games
  for each row execute function public.games_default_platform();

-- Steam header art (public CDN). Only fills empty covers.
update public.games
set cover_url = 'https://cdn.cloudflare.steamstatic.com/steam/apps/' || steam_appid || '/header.jpg'
where steam_appid is not null and cover_url is null;

-- Where the player plays each game.
alter table public.profile_games add column if not exists platform_id text references public.platforms (id) on delete set null;

-- Best platform for (player, game): one of the player's platforms the game is on (lowest sort),
-- else the game's first platform, else null.
create or replace function public.best_platform_for(p_profile uuid, p_game bigint)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select gp.platform_id
       from public.game_platforms gp
       join public.profile_platforms pp on pp.platform_id = gp.platform_id and pp.profile_id = p_profile
       join public.platforms pl on pl.id = gp.platform_id
      where gp.game_id = p_game
      order by pl.sort limit 1),
    (select gp.platform_id
       from public.game_platforms gp join public.platforms pl on pl.id = gp.platform_id
      where gp.game_id = p_game
      order by pl.sort limit 1)
  );
$$;
revoke execute on function public.best_platform_for(uuid, bigint) from public, anon, authenticated;

create or replace function public.profile_games_set_platform()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Keep a platform the player chose, if the game is really on it; otherwise pick the best one.
  if new.platform_id is null
     or not exists (select 1 from public.game_platforms gp where gp.game_id = new.game_id and gp.platform_id = new.platform_id) then
    new.platform_id := public.best_platform_for(new.profile_id, new.game_id);
  end if;
  return new;
end $$;
revoke execute on function public.profile_games_set_platform() from public, anon, authenticated;
drop trigger if exists profile_games_set_platform on public.profile_games;
create trigger profile_games_set_platform before insert or update of platform_id, game_id on public.profile_games
  for each row execute function public.profile_games_set_platform();

-- When a player changes their platforms, re-pick the platform of games that no longer match.
create or replace function public.profile_platforms_repick()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pid uuid := coalesce(new.profile_id, old.profile_id);
begin
  update public.profile_games pg
     set platform_id = public.best_platform_for(pid, pg.game_id)
   where pg.profile_id = pid
     and (pg.platform_id is null
          or not exists (select 1 from public.profile_platforms pp where pp.profile_id = pid and pp.platform_id = pg.platform_id));
  return null;
end $$;
revoke execute on function public.profile_platforms_repick() from public, anon, authenticated;
drop trigger if exists profile_platforms_repick on public.profile_platforms;
create trigger profile_platforms_repick after insert or delete on public.profile_platforms
  for each row execute function public.profile_platforms_repick();

-- Backfill existing players.
update public.profile_games pg set platform_id = public.best_platform_for(pg.profile_id, pg.game_id)
where pg.platform_id is null;
