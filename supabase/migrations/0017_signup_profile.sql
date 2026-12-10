-- 0017: a more serious sign-up (founder 10/12/2026, data team's field list).
-- Sign-up now asks: display name, G TOKEN, country (plus email, password, birth month/year, terms).
-- Setup "Your setup" step adds: hours a week, years playing, favourite genres.
-- * profile_private.country: ISO 3166-1 alpha-2, private (used for regional ranks and matching later).
-- * profile_private.weekly_hours_band / years_playing_band: 0..4 bands, private.
-- * profiles.genres: up to 5 genre ids, public (shown with the player's games, used by Match).
-- * handle_new_user(): same as 0011, plus country from sign-up metadata.
-- * save_play_habits(): the only way a player writes these (profile_private has no write policy).
-- Safe to run once on a DB at 0016. No DROP or DELETE.

alter table public.profile_private add column if not exists country text check (country ~ '^[A-Z]{2}$');
alter table public.profile_private add column if not exists weekly_hours_band smallint check (weekly_hours_band between 0 and 4);
alter table public.profile_private add column if not exists years_playing_band smallint check (years_playing_band between 0 and 4);
alter table public.profiles add column if not exists genres text[] not null default '{}' check (cardinality(genres) <= 5);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  base text;
  uname text;
  b_year int := nullif(meta ->> 'birth_year', '')::int;
  b_month int := nullif(meta ->> 'birth_month', '')::int;
  ctry text := upper(nullif(meta ->> 'country', ''));
begin
  if b_year is not null and (b_month is null or public.age_from(b_year, b_month) < 13) then
    raise exception 'GG is for players 13 and older' using errcode = '23514', hint = 'under_13';
  end if;
  if ctry is not null and ctry !~ '^[A-Z]{2}$' then ctry := null; end if;

  base := lower(regexp_replace(coalesce(meta ->> 'username', ''), '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 or public.g_token_refused(left(base, 20)) is not null then
    base := '';
    uname := 'player' || floor(random() * 900000 + 100000)::text;
  else
    uname := left(base, 20);
  end if;
  while exists (select 1 from public.profiles where username = uname) loop
    uname := left(coalesce(nullif(base, ''), 'player'), 14) || floor(random() * 900000 + 100000)::text;
  end loop;

  insert into public.profiles (id, username, display_name)
  values (new.id, uname, left(coalesce(nullif(btrim(meta ->> 'display_name'), ''), 'Player'), 40));

  insert into public.profile_private (profile_id, birth_year, birth_month, terms_version, terms_accepted_at, country)
  values (new.id, b_year, b_month,
          left(nullif(meta ->> 'terms_version', ''), 40),
          case when nullif(meta ->> 'terms_version', '') is not null then now() end,
          ctry);

  insert into public.profile_setup (profile_id, required) values (new.id, true);
  return new;
end;
$$;

create or replace function public.save_play_habits(weekly int, years int, picked text[], ctry text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  allowed text[] := array['fps', 'battle_royale', 'moba', 'rpg', 'action', 'fighting', 'sports', 'racing',
                          'strategy', 'survival', 'sandbox', 'horror', 'roguelike', 'platformer', 'mmo', 'card', 'party', 'sim'];
  g text[] := coalesce((select array_agg(distinct x) from unnest(coalesce(picked, '{}')) x), '{}');
  c text := upper(nullif(btrim(coalesce(ctry, '')), ''));
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if weekly is not null and weekly not between 0 and 4 then raise exception 'bad band' using errcode = '22023'; end if;
  if years is not null and years not between 0 and 4 then raise exception 'bad band' using errcode = '22023'; end if;
  if not (g <@ allowed) or cardinality(g) > 5 then raise exception 'Pick up to 5 genres' using errcode = '22023'; end if;
  if c is not null and c !~ '^[A-Z]{2}$' then raise exception 'bad country' using errcode = '22023'; end if;

  insert into public.profile_private (profile_id, weekly_hours_band, years_playing_band, country)
  values (uid, weekly, years, c)
  on conflict (profile_id) do update
    set weekly_hours_band = excluded.weekly_hours_band,
        years_playing_band = excluded.years_playing_band,
        country = coalesce(excluded.country, public.profile_private.country);
  update public.profiles set genres = g where id = uid;
end $$;
revoke execute on function public.save_play_habits(int, int, text[], text) from public, anon;
grant execute on function public.save_play_habits(int, int, text[], text) to authenticated, service_role;

-- G TOKEN check before an account exists (sign-up form). G TOKENs are public on profiles anyway,
-- so anon may ask; same rules as g_token_status() minus the "mine" case.
create or replace function public.g_token_signup_status(name text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare t text := lower(coalesce(name, ''));
begin
  if t !~ '^[a-z0-9_]{3,20}$' then return 'invalid'; end if;
  if exists (select 1 from public.profiles where username = t) then return 'taken'; end if;
  if exists (select 1 from public.reserved_tokens r where t = r.token or t like 'gg\_%' escape '\' or t like 'admin%') then
    return 'reserved';
  end if;
  if exists (select 1 from public.banned_words w where strpos(t, replace(w.word, ' ', '')) > 0) then return 'blocked'; end if;
  return 'ok';
end $$;
revoke execute on function public.g_token_signup_status(text) from public;
grant execute on function public.g_token_signup_status(text) to anon, authenticated, service_role;
