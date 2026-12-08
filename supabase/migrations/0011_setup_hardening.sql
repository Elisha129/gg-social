-- GG 0011: Player Setup hardening (appsec-lead, P1 release gate 08/12/2026).
-- Run after 0010. Forward-only, run once.
-- Findings: org/tasks/2026-12-08-ux-uplift/p1-gates.md, Security section.
--
--   SEC-P1-1  is_minor(uuid) was executable by every signed-in player, so anyone could learn whether
--             any other player is under 18. Only SECURITY DEFINER functions (suggest_follows) need it.
--   SEC-P1-2  reveal_card() ended the setup gate even when a new (required) account never gave its
--             birth month/year (sign-up straight through the auth API, then one RPC call). Now refused.
--   SEC-P1-3  handle_new_user() took the G TOKEN from user metadata with no reserved / banned word check,
--             so a direct auth API sign-up could take "admin", "support", "gg_team"...
--   SEC-P1-4  Later G TOKEN changes (after the cooldown) skipped the reserved / banned list as well.

-- ---------------------------------------------------------------------------
-- Shared check: reserved names (+ gg_* and admin* prefixes) and banned words.
-- SECURITY DEFINER because both lists are admin-only under RLS.
-- ---------------------------------------------------------------------------
create function public.g_token_refused(name text)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.reserved_tokens r where lower(name) = r.token)
         or lower(name) like 'gg\_%' escape '\' or lower(name) like 'admin%' then 'reserved'
    when exists (select 1 from public.banned_words w where strpos(lower(name), replace(w.word, ' ', '')) > 0) then 'blocked'
  end;
$$;
-- Players need it: the username guard trigger runs as the player. It only says reserved / blocked / null,
-- which g_token_status already tells them.
revoke execute on function public.g_token_refused(text) from public, anon;
grant execute on function public.g_token_refused(text) to authenticated;

-- SEC-P1-1
revoke execute on function public.is_minor(uuid) from authenticated;

-- SEC-P1-2: same body as 0010 plus the age check for accounts that are forced through setup.
create or replace function public.reveal_card()
returns table (cosmetic_id bigint, newly_granted boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  cid bigint;
  granted boolean := false;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if exists (select 1 from public.profile_setup s where s.profile_id = uid and s.required)
     and not exists (select 1 from public.profile_private v where v.profile_id = uid and v.birth_year is not null
                     and v.terms_accepted_at is not null) then
    raise exception 'confirm your birth month and year first' using errcode = '42501', hint = 'needs_age';
  end if;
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

-- SEC-P1-4: the 0010 guard plus the reserved / banned list for every non-admin change.
create or replace function public.guard_username_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.username is distinct from old.username then
    if not public.is_admin() and public.g_token_refused(new.username) is not null then
      raise exception 'G TOKEN not available: %', public.g_token_refused(new.username)
        using errcode = '23514', hint = 'token_' || public.g_token_refused(new.username);
    end if;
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

-- SEC-P1-3: same as 0010, but a metadata G TOKEN that is reserved or blocked falls back to the neutral one.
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
  values (new.id, uname, left(coalesce(nullif(meta ->> 'display_name', ''), 'Player'), 40));

  insert into public.profile_private (profile_id, birth_year, birth_month, terms_version, terms_accepted_at)
  values (new.id, b_year, b_month,
          left(nullif(meta ->> 'terms_version', ''), 40),
          case when nullif(meta ->> 'terms_version', '') is not null then now() end);

  insert into public.profile_setup (profile_id, required) values (new.id, true);
  return new;
end;
$$;
