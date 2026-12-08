-- GG 0010: Player Setup ("Who I am", UX uplift phase 1).
-- Run after 0001-0009. Forward-only, run once.
-- Spec: org/tasks/2026-12-08-ux-uplift/proposal-design.md section 2, proposal-data-eng.md section 1,
--       proposal-guardrails.md section 1. Founder decisions 08/12/2026 (p1-setup-handoff.md).
--
--   1. Private account data: birth month + year (13+ enforced), terms acceptance. Own row only.
--   2. Setup state per step (profile_setup), the gate flag, existing accounts backfilled as "not forced".
--   3. Profile columns: main game, GG avatar mark, G TOKEN claimed. One free G TOKEN claim in setup.
--   4. Completeness from real data, mark / skip / dismiss RPC.
--   5. Provisional score from a self-placement. Stored apart from skill_scores and never used for research.
--   6. Welcome drop: one guaranteed Epic frame at card reveal (setup reward, not a gg drop).
--   7. suggest_follows(target, lim): shared games, same platform, score proximity. Minors and adults never mixed.
--   8. handle_new_user: neutral G TOKEN (no email prefix), private row, setup row, 13+ check.

-- ---------------------------------------------------------------------------
-- 1. Private account data (never on the public profiles row)
-- ---------------------------------------------------------------------------

create table public.profile_private (
  profile_id         uuid primary key references public.profiles (id) on delete cascade,
  -- Month + year only, never the full date (privacy-counsel, age-compliance-counsel).
  birth_year         smallint check (birth_year between 1900 and 2100),
  birth_month        smallint check (birth_month between 1 and 12),
  terms_version      text check (char_length(terms_version) <= 40),
  terms_accepted_at  timestamptz,
  created_at         timestamptz not null default now(),
  check ((birth_year is null) = (birth_month is null))
);
alter table public.profile_private enable row level security;
create policy "read own" on public.profile_private for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.profile_private from anon, authenticated;

-- Full years, counting a birthday as the last day of the birth month (the safe side for the 13+ rule).
create function public.age_from(y int, m int)
returns int language sql stable set search_path = '' as $$
  select case when y is null or m is null then null
              else extract(year from age(current_date, (make_date(y, m, 1) + interval '1 month - 1 day')::date))::int
         end;
$$;

-- Under 18 (by birth month/year). Unknown age (accounts from before 0010) counts as adult.
create function public.is_minor(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select public.age_from(birth_year, birth_month) < 18
                   from public.profile_private where profile_id = uid), false);
$$;
revoke execute on function public.is_minor(uuid) from public, anon;
grant execute on function public.is_minor(uuid) to authenticated;

-- 13+ is enforced in the database too, not only by the sign-up form.
create function public.profile_private_age_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.birth_year is not null and public.age_from(new.birth_year, new.birth_month) < 13 then
    raise exception 'GG is for players 13 and older' using errcode = '23514', hint = 'under_13';
  end if;
  return new;
end;
$$;
create trigger profile_private_age_guard before insert or update on public.profile_private
  for each row execute function public.profile_private_age_guard();

-- Accounts with no birth date yet (made outside the sign-up form) confirm it once in setup.
create function public.confirm_age_terms(y int, m int, terms text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  if m not between 1 and 12 or y not between 1900 and extract(year from now())::int then
    raise exception 'bad birth date' using errcode = '22023';
  end if;
  if public.age_from(y, m) < 13 then
    raise exception 'GG is for players 13 and older' using errcode = '23514', hint = 'under_13';
  end if;
  insert into public.profile_private (profile_id, birth_year, birth_month, terms_version, terms_accepted_at)
  values (uid, y, m, left(terms, 40), now())
  on conflict (profile_id) do update
    set birth_year = coalesce(public.profile_private.birth_year, excluded.birth_year),
        birth_month = coalesce(public.profile_private.birth_month, excluded.birth_month),
        terms_version = excluded.terms_version,
        terms_accepted_at = now();
end;
$$;
revoke execute on function public.confirm_age_terms(int, int, text) from public, anon;
grant execute on function public.confirm_age_terms(int, int, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Setup state
--   state: { "<step>": { "done_at": ts, "skipped_at": ts, "dismissed_at": ts } }
--   required: true = this player goes through /setup once (the gate). Existing accounts: false.
-- ---------------------------------------------------------------------------

create table public.profile_setup (
  profile_id    uuid primary key references public.profiles (id) on delete cascade,
  state         jsonb not null default '{}'::jsonb,
  required      boolean not null default true,
  completed_at  timestamptz,           -- card revealed
  updated_at    timestamptz not null default now()
);
alter table public.profile_setup enable row level security;
create policy "read own" on public.profile_setup for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.profile_setup from anon, authenticated;

-- Founder decision (b), 08/12: existing accounts are never forced into setup; they get the soft card.
insert into public.profile_setup (profile_id, required)
select id, false from public.profiles
on conflict (profile_id) do nothing;

insert into public.profile_private (profile_id)
select id from public.profiles
on conflict (profile_id) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Profile columns
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column main_game_id     bigint references public.games (id) on delete set null,
  add column avatar_mark      text check (avatar_mark ~ '^m(0[1-9]|1[0-2])$'),
  add column token_claimed_at timestamptz;

-- Players chose their G TOKEN at sign-up before 0010, so theirs counts as claimed.
update public.profiles set token_claimed_at = created_at where token_claimed_at is null;

grant update (main_game_id, avatar_mark) on public.profiles to authenticated;

-- Replaces the 0002 guard: one free claim during setup (token_claimed_at goes from null to set,
-- which only claim_g_token can do: players have no update grant on that column).
create or replace function public.guard_username_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.username is distinct from old.username then
    if old.token_claimed_at is null and new.token_claimed_at is not null then
      return new;   -- the setup claim: free, does not start the change clock
    end if;
    if not public.is_admin() and now() < public.username_next_change(old) then
      raise exception 'G TOKEN can change again on %', to_char(public.username_next_change(old), 'YYYY-MM-DD')
        using errcode = 'P0001', hint = 'username_cooldown';
    end if;
    new.username_changes := old.username_changes + 1;
    new.username_changed_at := now();
  end if;
  return new;
end;
$$;

-- Names nobody can claim (staff, brands, system words). Admins can extend it.
create table public.reserved_tokens (
  token       text primary key check (token ~ '^[a-z0-9_]{2,20}$'),
  created_at  timestamptz not null default now()
);
alter table public.reserved_tokens enable row level security;
create policy "admin all" on public.reserved_tokens for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
insert into public.reserved_tokens (token) values
  ('gg'), ('admin'), ('administrator'), ('staff'), ('support'), ('help'), ('mod'), ('moderator'),
  ('official'), ('team'), ('system'), ('root'), ('control'), ('security'), ('trust'), ('safety'),
  ('steam'), ('valve'), ('playstation'), ('xbox'), ('nintendo'), ('riot'), ('epic'), ('blizzard'),
  ('null'), ('undefined'), ('me'), ('settings'), ('setup'), ('player')
on conflict do nothing;

-- 'ok' | 'mine' | 'taken' | 'reserved' | 'blocked' | 'invalid'
create function public.g_token_status(name text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  t text := lower(coalesce(name, ''));
begin
  if auth.uid() is null then return 'invalid'; end if;
  if t !~ '^[a-z0-9_]{3,20}$' then return 'invalid'; end if;
  if exists (select 1 from public.profiles where username = t and id = auth.uid()) then return 'mine'; end if;
  if exists (select 1 from public.profiles where username = t) then return 'taken'; end if;
  if exists (select 1 from public.reserved_tokens r where t = r.token or t like 'gg\_%' escape '\' or t like 'admin%') then
    return 'reserved';
  end if;
  if exists (select 1 from public.banned_words w where strpos(t, replace(w.word, ' ', '')) > 0) then return 'blocked'; end if;
  return 'ok';
end;
$$;
revoke execute on function public.g_token_status(text) from public, anon;
grant execute on function public.g_token_status(text) to authenticated;

-- Setup step 1: G TOKEN + display name. Free claim once; after that the normal change rules apply.
create function public.claim_g_token(token text, display text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  t text := lower(trim(coalesce(token, '')));
  d text := left(trim(coalesce(display, '')), 40);
  st text;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not public.is_active(uid) then raise exception 'account not active' using errcode = '42501'; end if;
  st := public.g_token_status(t);
  if st not in ('ok', 'mine') then
    raise exception 'G TOKEN not available: %', st using errcode = '23514', hint = 'token_' || st;
  end if;
  if char_length(d) < 1 then d := t; end if;
  update public.profiles
     set username = t,
         display_name = d,
         token_claimed_at = coalesce(token_claimed_at, now())
   where id = uid;
  perform public.mark_setup_step('identity', 'done');
  return t;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Completeness (real data, not flags) and step marks
-- ---------------------------------------------------------------------------

create function public.mark_setup_step(step text, action text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  key text;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if step not in ('identity', 'avatar', 'platforms', 'games', 'rank', 'squad', 'card_revealed') then
    raise exception 'unknown step' using errcode = '22023';
  end if;
  key := case action when 'done' then 'done_at' when 'skip' then 'skipped_at' when 'dismiss' then 'dismissed_at' end;
  if key is null then raise exception 'unknown action' using errcode = '22023'; end if;
  insert into public.profile_setup (profile_id, required) values (uid, false) on conflict (profile_id) do nothing;
  update public.profile_setup
     set state = jsonb_set(state, array[step], coalesce(state -> step, '{}'::jsonb) || jsonb_build_object(key, now())),
         updated_at = now()
   where profile_id = uid;
end;
$$;
revoke execute on function public.mark_setup_step(text, text) from public, anon;
grant execute on function public.mark_setup_step(text, text) to authenticated;
revoke execute on function public.claim_g_token(text, text) from public, anon;
grant execute on function public.claim_g_token(text, text) to authenticated;

-- One row per step. done comes from the data itself; skipped / dismissed come from the marks.
create function public.setup_progress(p uuid default auth.uid())
returns table (step text, done boolean, skipped_at timestamptz, dismissed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  pr public.profiles;
  st jsonb;
  revealed boolean;
begin
  if p is null or (p <> auth.uid() and not public.is_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into pr from public.profiles where id = p;
  if not found then return; end if;
  select s.state, s.completed_at is not null into st, revealed from public.profile_setup s where s.profile_id = p;
  st := coalesce(st, '{}'::jsonb);
  return query
  select x.step, x.done,
         (st -> x.step ->> 'skipped_at')::timestamptz,
         (st -> x.step ->> 'dismissed_at')::timestamptz
  from (values
    (1, 'identity',  pr.token_claimed_at is not null),
    (2, 'avatar',    pr.avatar_url is not null),
    (3, 'platforms', exists (select 1 from public.profile_platforms where profile_id = p)),
    (4, 'games',     pr.main_game_id is not null and exists (select 1 from public.profile_games where profile_id = p)),
    (5, 'rank',      pr.steam_id64 is not null
                     or exists (select 1 from public.skill_scores where profile_id = p)
                     or exists (select 1 from public.provisional_scores where profile_id = p)),
    (6, 'squad',     (select count(*) from public.follows where follower_id = p) >= 3),
    (7, 'card_revealed', coalesce(revealed, false))
  ) as x(n, step, done)
  order by x.n;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Provisional score (no Steam): self-placement per game.
--    Founder decision (a), 08/12: labelled "Provisional · beta", stored here only,
--    NEVER written to skill_scores and never read by refresh_skill_scores, the research
--    exports or the ranks. Method (skill-score-scientist):
--      hours band h in 0..4, peak band k in 0..4
--      c = 0.7 * k/4 + 0.3 * h/4          (peak result weighs more than time spent)
--      score = round(500 + 0.5 * (1000 * c - 500))   -> 250..750, shrunk halfway to the middle
--      type  = skilled if k >= h else persistent       (same idea as v1: result vs hours)
--    No percentile: a self-report is not ranked against measured players.
-- ---------------------------------------------------------------------------

create table public.provisional_scores (
  profile_id  uuid   not null references public.profiles (id) on delete cascade,
  game_id     bigint not null references public.games (id) on delete cascade,
  hours_band  smallint not null check (hours_band between 0 and 4),
  peak_band   smallint not null check (peak_band between 0 and 4),
  playstyle   text not null check (playstyle in ('aggressive', 'tactical', 'support', 'solo', 'team')),
  score       numeric(6,2) not null,
  player_type text not null check (player_type in ('skilled', 'persistent')),
  model       text not null default 'provisional-0',
  updated_at  timestamptz not null default now(),
  primary key (profile_id, game_id)
);
alter table public.provisional_scores enable row level security;
-- Inputs are the player's own; others see only the score through provisional_card().
create policy "read own" on public.provisional_scores for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.provisional_scores from anon, authenticated;

create function public.set_provisional_placement(game bigint, hours int, peak int, style text)
returns table (score numeric, player_type text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  c numeric;
  s numeric;
  t text;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not public.is_active(uid) then raise exception 'account not active' using errcode = '42501'; end if;
  if hours not between 0 and 4 or peak not between 0 and 4 then raise exception 'bad band' using errcode = '22023'; end if;
  if not exists (select 1 from public.games where id = game) then raise exception 'unknown game' using errcode = '22023'; end if;
  c := 0.7 * peak / 4.0 + 0.3 * hours / 4.0;
  s := round(500 + 0.5 * (1000 * c - 500));
  t := case when peak >= hours then 'skilled' else 'persistent' end;
  insert into public.provisional_scores (profile_id, game_id, hours_band, peak_band, playstyle, score, player_type)
  values (uid, game, hours, peak, style, s, t)
  on conflict (profile_id, game_id) do update
    set hours_band = excluded.hours_band, peak_band = excluded.peak_band, playstyle = excluded.playstyle,
        score = excluded.score, player_type = excluded.player_type, updated_at = now();
  perform public.mark_setup_step('rank', 'done');
  return query select s, t;
end;
$$;
revoke execute on function public.set_provisional_placement(bigint, int, int, text) from public, anon;
grant execute on function public.set_provisional_placement(bigint, int, int, text) to authenticated;

-- What a card shows for a player without a measured score: best provisional score only.
create function public.provisional_card(target uuid)
returns table (score numeric, game_id bigint, player_type text)
language sql stable security definer set search_path = '' as $$
  select ps.score, ps.game_id, ps.player_type
  from public.provisional_scores ps
  where ps.profile_id = target
    and auth.uid() is not null
    and not exists (select 1 from public.skill_scores k where k.profile_id = target and k.game_id is null)
  order by ps.score desc
  limit 1;
$$;
revoke execute on function public.provisional_card(uuid) from public, anon;
grant execute on function public.provisional_card(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Welcome drop: a guaranteed Epic frame when the card is revealed.
--    Inactive in the catalogue so roll_drop (gg drops) can never hand it out.
--    player_cosmetics.source tells the Locker it is a setup reward, not a drop from gg.
-- ---------------------------------------------------------------------------

alter table public.player_cosmetics
  add column source text not null default 'gg' check (source in ('gg', 'setup'));

insert into public.cosmetics (slot, name, rarity_id, asset, active)
values ('frame', 'Welcome Cap', 'epic', '{"color": "#19E6FF", "animated": true, "reward": "setup"}', false)
on conflict (slot, name) do nothing;

-- Idempotent: the second call returns the same cosmetic and changes nothing.
create function public.reveal_card()
returns table (cosmetic_id bigint, newly_granted boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  cid bigint;
  granted boolean := false;
begin
  if uid is null then raise exception 'sign in first'; end if;
  select id into cid from public.cosmetics where slot = 'frame' and name = 'Welcome Cap';

  insert into public.profile_setup (profile_id, required) values (uid, false) on conflict (profile_id) do nothing;
  update public.profile_setup
     set completed_at = coalesce(completed_at, now()),
         state = jsonb_set(state, '{card_revealed}', coalesce(state -> 'card_revealed', '{}'::jsonb)
                           || jsonb_build_object('done_at', coalesce(state -> 'card_revealed' -> 'done_at', to_jsonb(now())))),
         updated_at = now()
   where profile_id = uid;
  update public.profiles set onboarded_at = coalesce(onboarded_at, now()) where id = uid;

  if cid is not null and public.is_active(uid) then
    insert into public.player_cosmetics (profile_id, cosmetic_id, source, seen)
    values (uid, cid, 'setup', true)
    on conflict on constraint player_cosmetics_pkey do nothing;
    granted := found;
    if granted then
      -- Equip it live unless a frame is already equipped.
      insert into public.profile_loadout (profile_id, slot, cosmetic_id)
      values (uid, 'frame', cid)
      on conflict (profile_id, slot) do nothing;
    end if;
  end if;
  return query select cid, granted;
end;
$$;
revoke execute on function public.reveal_card() from public, anon;
grant execute on function public.reveal_card() to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Follow suggestions (replaces the JS ranking of /onboarding, up to 15k rows).
--    rank = 3 * Jaccard(shared games) + 1 same platform + 1.5 * score proximity
--         + 0.4 * log2(1 + followers) / 4 + 0.3 PRO
--    Score: overall v1 score, else the best provisional score (display only, never stored).
--    Youth safety: minors only see minors, adults only adults (unknown age = adult).
-- ---------------------------------------------------------------------------

create function public.suggest_follows(target uuid, lim int default 6)
returns table (profile_id uuid, shared_games int, shared_game_id bigint, same_platform boolean,
               score numeric, my_score numeric, delta numeric, rank_score numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if target is null or (target <> auth.uid() and not public.is_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
  with my_games as (select s.game_id from public.player_game_set s where s.profile_id = target),
  my_plats as (select pp.platform_id from public.profile_platforms pp where pp.profile_id = target),
  me_minor as (select public.is_minor(target) as v),
  my_score as (
    select coalesce(
      (select k.score from public.skill_scores k where k.profile_id = target and k.game_id is null and k.model_version = 'v1' limit 1),
      (select max(ps.score) from public.provisional_scores ps where ps.profile_id = target)) as v
  ),
  cand as (
    select p.id, p.is_verified
    from public.profiles p
    where p.id <> target and p.status = 'active'
      and not exists (select 1 from public.follows f where f.follower_id = target and f.following_id = p.id)
      and public.is_minor(p.id) = (select v from me_minor)
  ),
  games_of as (
    select s.profile_id, count(*) filter (where s.game_id in (select game_id from my_games)) as shared,
           count(*) as total,
           min(s.game_id) filter (where s.game_id in (select game_id from my_games)) as one_shared
    from public.player_game_set s where s.profile_id in (select id from cand)
    group by s.profile_id
  ),
  scores as (
    select c.id,
           coalesce((select k.score from public.skill_scores k where k.profile_id = c.id and k.game_id is null and k.model_version = 'v1' limit 1),
                    (select max(ps.score) from public.provisional_scores ps where ps.profile_id = c.id)) as s
    from cand c
  ),
  fol as (select f.following_id, count(*) as n from public.follows f where f.following_id in (select id from cand) group by f.following_id)
  select c.id,
         coalesce(g.shared, 0)::int,
         g.one_shared,
         exists (select 1 from public.profile_platforms pp where pp.profile_id = c.id and pp.platform_id in (select platform_id from my_plats)),
         sc.s,
         (select v from my_score),
         case when sc.s is not null and (select v from my_score) is not null then round(sc.s - (select v from my_score)) end,
         round((
           3.0 * coalesce(g.shared::numeric / nullif(g.total + (select count(*) from my_games) - g.shared, 0), 0)
           + case when exists (select 1 from public.profile_platforms pp where pp.profile_id = c.id and pp.platform_id in (select platform_id from my_plats)) then 1 else 0 end
           + 1.5 * case when sc.s is not null and (select v from my_score) is not null
                        then greatest(0, 1 - abs(sc.s - (select v from my_score)) / 300.0)
                        when sc.s is not null then 0.3 else 0 end
           + 0.4 * ln(1 + coalesce(fl.n, 0)) / ln(2) / 4
           + case when c.is_verified then 0.3 else 0 end
         )::numeric, 3)
  from cand c
  left join games_of g on g.profile_id = c.id
  left join scores sc on sc.id = c.id
  left join fol fl on fl.following_id = c.id
  order by 8 desc, c.id
  limit least(greatest(lim, 1), 30);
end;
$$;
revoke execute on function public.suggest_follows(uuid, int) from public, anon;
grant execute on function public.suggest_follows(uuid, int) to authenticated;

revoke execute on function public.setup_progress(uuid) from public, anon;
grant execute on function public.setup_progress(uuid) to authenticated;
revoke execute on function public.age_from(int, int) from public, anon;
grant execute on function public.age_from(int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. New accounts: neutral G TOKEN (never the email prefix: it would make part of the email
--    public), private row with birth month/year + terms, setup row with the gate on.
--    Under 13 is refused here as well (the auth insert rolls back).
-- ---------------------------------------------------------------------------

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
begin
  if b_year is not null and (b_month is null or public.age_from(b_year, b_month) < 13) then
    raise exception 'GG is for players 13 and older' using errcode = '23514', hint = 'under_13';
  end if;

  base := lower(regexp_replace(coalesce(meta ->> 'username', ''), '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then
    uname := 'player' || floor(random() * 900000 + 100000)::text;
  else
    uname := left(base, 20);
  end if;
  while exists (select 1 from public.profiles where username = uname) loop
    uname := left(coalesce(nullif(base, ''), 'player'), 14) || floor(random() * 900000 + 100000)::text;
  end loop;

  insert into public.profiles (id, username, display_name)
  values (new.id, uname, left(coalesce(nullif(meta ->> 'display_name', ''), 'Player'), 40));

  insert into public.profile_private (profile_id, birth_year, birth_month, terms_version, terms_accepted_at)
  values (new.id, b_year, b_month,
          left(nullif(meta ->> 'terms_version', ''), 40),
          case when nullif(meta ->> 'terms_version', '') is not null then now() end);

  insert into public.profile_setup (profile_id, required) values (new.id, true);
  return new;
end;
$$;
