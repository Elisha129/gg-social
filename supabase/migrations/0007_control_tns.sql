-- GG 0007: /control complete and Trust & Safety (workstream W3).
-- Overview stats, full audit log, player reports with categories and rate limits,
-- PRO tag requests (reason + link), drop settings editor, and suspended / banned
-- players blocked at the database level.
-- Rule kept: bad language is FLAGGED to admins only. Nothing here suspends anyone automatically.
-- Run after 0006 (Supabase: SQL Editor > New query > paste > Run). Forward-only.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- True when a player is banned (used to hide a banned player's content from others).
create or replace function public.is_banned(uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = uid and status = 'banned');
$$;

-- ---------------------------------------------------------------------------
-- Audit log: every admin action, including ones without a player (drop settings).
-- ---------------------------------------------------------------------------

alter table public.moderation_actions alter column profile_id drop not null;
alter table public.moderation_actions add column if not exists details jsonb;
alter table public.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check check (action in
  ('suspend', 'unsuspend', 'ban', 'unban', 'verify', 'unverify', 'reject_pro',
   'hide_content', 'restore_content', 'dismiss_flag', 'drop_settings'));
create index if not exists moderation_actions_created_idx on public.moderation_actions (created_at desc);
create index if not exists moderation_actions_profile_idx on public.moderation_actions (profile_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Reports: categories, more target kinds, and one safe entry point.
-- ---------------------------------------------------------------------------

alter table public.moderation_flags add column if not exists category text
  check (category in ('spam', 'harassment', 'hate', 'cheating', 'sexual', 'violence', 'impersonation', 'self_harm', 'other'));
alter table public.moderation_flags drop constraint if exists moderation_flags_target_type_check;
alter table public.moderation_flags add constraint moderation_flags_target_type_check
  check (target_type in ('post', 'gp', 'story', 'comment', 'profile'));
create index if not exists moderation_flags_reporter_idx on public.moderation_flags (reporter_id, created_at desc)
  where source = 'report';

-- Players no longer insert flags directly (the old policy let a reporter name any profile_id).
-- They call report_content(), which finds the owner itself, dedups and rate-limits.
drop policy if exists "report" on public.moderation_flags;

create or replace function public.report_content(
  target_type text, target_id text, category text, note text default null
) returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  owner uuid;
  body text;
  kind text := target_type;
  n_hour int;
  n_day int;
begin
  if me is null then raise exception 'not signed in'; end if;
  if public.is_banned(me) then raise exception 'not allowed'; end if;
  if category not in ('spam', 'harassment', 'hate', 'cheating', 'sexual', 'violence', 'impersonation', 'self_harm', 'other') then
    raise exception 'bad category';
  end if;
  if note is not null and char_length(note) > 500 then raise exception 'note too long'; end if;

  -- Rate limit: 10 reports an hour, 30 a day.
  select count(*) filter (where f.created_at > now() - interval '1 hour'), count(*)
    into n_hour, n_day
    from public.moderation_flags f
    where f.reporter_id = me and f.source = 'report' and f.created_at > now() - interval '24 hours';
  if n_hour >= 10 or n_day >= 30 then return 'rate_limited'; end if;

  if target_type in ('post', 'gp', 'story') then
    select p.author_id, p.body, p.kind into owner, body, kind from public.posts p where p.id = target_id::bigint;
  elsif target_type = 'comment' then
    select c.author_id, c.body into owner, body from public.comments c where c.id = target_id::bigint;
  elsif target_type = 'profile' then
    select p.id, coalesce(p.display_name, '') || ' @' || p.username || coalesce(' · ' || p.bio, '')
      into owner, body from public.profiles p where p.id = target_id::uuid;
  else
    raise exception 'bad target';
  end if;
  if owner is null then return 'not_found'; end if;
  if owner = me then return 'self'; end if;

  -- One open report per reporter and target.
  if exists (select 1 from public.moderation_flags f
             where f.reporter_id = me and f.target_id = report_content.target_id
               and f.target_type = kind and f.status = 'open') then
    return 'duplicate';
  end if;

  insert into public.moderation_flags (profile_id, source, target_type, target_id, excerpt, reporter_id, reason, category)
  values (owner, 'report', kind, report_content.target_id, left(body, 500), me, nullif(trim(note), ''), category);
  return 'ok';
end;
$$;
revoke execute on function public.report_content(text, text, text, text) from public, anon;
grant execute on function public.report_content(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- PRO tag requests: reason + link, made through request_pro().
-- ---------------------------------------------------------------------------

alter table public.verification_requests add column if not exists link text
  check (link is null or (char_length(link) <= 300 and link ~ '^https://'));
alter table public.verification_requests add column if not exists decision_note text
  check (char_length(decision_note) <= 300);

drop policy if exists "request own" on public.verification_requests;

create or replace function public.request_pro(reason text, link text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  if not public.is_active(me) then return 'blocked'; end if;
  if exists (select 1 from public.profiles where id = me and is_verified) then return 'already_pro'; end if;
  if char_length(coalesce(trim(reason), '')) < 20 or char_length(reason) > 500 then return 'bad_reason'; end if;
  if link is null or link !~ '^https://[^[:space:]]+$' or char_length(link) > 300 then return 'bad_link'; end if;
  if exists (select 1 from public.verification_requests where profile_id = me and status = 'pending') then
    return 'pending';
  end if;
  -- After a rejection, wait 30 days before asking again.
  if exists (select 1 from public.verification_requests
             where profile_id = me and status = 'rejected' and decided_at > now() - interval '30 days') then
    return 'cooldown';
  end if;
  insert into public.verification_requests (profile_id, note, link) values (me, trim(reason), link);
  return 'ok';
end;
$$;
revoke execute on function public.request_pro(text, text) from public, anon;
grant execute on function public.request_pro(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Admin actions (each re-checks is_admin and writes the audit log).
-- ---------------------------------------------------------------------------

create or replace function public.admin_set_status(
  target uuid, new_status text, reason text default null, until timestamptz default null, flag bigint default null
) returns void language plpgsql security definer set search_path = '' as $$
declare old_status text;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if new_status not in ('active', 'suspended', 'banned') then raise exception 'bad status'; end if;
  if target = auth.uid() then raise exception 'cannot change your own status'; end if;
  if public.is_admin(target) and new_status <> 'active' then raise exception 'remove admin rights first'; end if;
  if new_status <> 'active' and char_length(coalesce(trim(reason), '')) < 3 then raise exception 'reason required'; end if;
  if new_status = 'suspended' and (until is null or until <= now()) then raise exception 'suspension needs an end date'; end if;

  select status into old_status from public.profiles where id = target;
  if old_status is null then raise exception 'no such player'; end if;

  update public.profiles
    set status = new_status,
        status_reason = case when new_status = 'active' then null else reason end,
        suspended_until = case when new_status = 'suspended' then until end
    where id = target;

  insert into public.moderation_actions (admin_id, profile_id, action, reason, flag_id, details)
  values (auth.uid(), target,
          case new_status
            when 'suspended' then 'suspend'
            when 'banned' then 'ban'
            else case when old_status = 'banned' then 'unban' else 'unsuspend' end
          end,
          nullif(trim(reason), ''), flag,
          jsonb_build_object('from', old_status, 'until', until));

  if flag is not null then
    update public.moderation_flags set status = 'resolved', resolved_by = auth.uid(), resolved_at = now()
    where id = flag;
  end if;
end;
$$;

drop function if exists public.admin_set_verified(uuid, boolean, bigint);
create function public.admin_set_verified(target uuid, verified boolean, request bigint default null, note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if request is not null and not verified then
    -- Rejecting a request leaves the player as they were.
    update public.verification_requests
      set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_note = left(admin_set_verified.note, 300)
      where id = request and profile_id = target and status = 'pending';
    insert into public.moderation_actions (admin_id, profile_id, action, reason, details)
    values (auth.uid(), target, 'reject_pro', nullif(trim(admin_set_verified.note), ''), jsonb_build_object('request', request));
    return;
  end if;

  update public.profiles
    set is_verified = verified, verified_at = case when verified then now() end
    where id = target;
  if request is not null then
    update public.verification_requests
      set status = 'approved', decided_by = auth.uid(), decided_at = now(), decision_note = left(admin_set_verified.note, 300)
      where id = request and profile_id = target and status = 'pending';
  end if;
  -- A grant or revoke closes any request still pending.
  update public.verification_requests
    set status = case when verified then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now()
    where profile_id = target and status = 'pending';
  insert into public.moderation_actions (admin_id, profile_id, action, reason, details)
  values (auth.uid(), target, case when verified then 'verify' else 'unverify' end, nullif(trim(admin_set_verified.note), ''),
          case when request is not null then jsonb_build_object('request', request) end);
end;
$$;
revoke execute on function public.admin_set_verified(uuid, boolean, bigint, text) from public, anon;

drop function if exists public.admin_set_content_status(text, bigint, text, text);
create function public.admin_set_content_status(
  content_type text, content_id bigint, new_status text, reason text default null, flag bigint default null
) returns void language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if new_status not in ('visible', 'hidden', 'removed') then raise exception 'bad status'; end if;
  if content_type in ('post', 'gp', 'story') then
    update public.posts set status = new_status where id = content_id returning author_id into owner;
  elsif content_type = 'comment' then
    update public.comments set status = new_status where id = content_id returning author_id into owner;
  else
    raise exception 'bad type';
  end if;
  if owner is null then raise exception 'no such content'; end if;
  insert into public.moderation_actions (admin_id, profile_id, action, reason, flag_id, details)
  values (auth.uid(), owner, case when new_status = 'visible' then 'restore_content' else 'hide_content' end, reason, flag,
          jsonb_build_object('type', content_type, 'id', content_id));
  if flag is not null then
    update public.moderation_flags set status = 'resolved', resolved_by = auth.uid(), resolved_at = now()
    where id = flag and status = 'open';
  end if;
end;
$$;

create or replace function public.admin_dismiss_flag(flag bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.moderation_flags set status = 'dismissed', resolved_by = auth.uid(), resolved_at = now()
  where id = flag and status = 'open' returning profile_id into owner;
  if owner is not null then
    insert into public.moderation_actions (admin_id, profile_id, action, flag_id)
    values (auth.uid(), owner, 'dismiss_flag', flag);
  end if;
end;
$$;

-- Drop settings: gg per drop and rarity odds (weights must add up to 100).
create or replace function public.admin_update_drop_settings(gg_per_drop int, weights jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  total numeric := 0;
  k text;
  v numeric;
  before jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if gg_per_drop is null or gg_per_drop < 1 or gg_per_drop > 10000 then raise exception 'gg per drop out of range'; end if;
  for k, v in select key, value::numeric from jsonb_each_text(weights) loop
    if not exists (select 1 from public.rarities where id = k) then raise exception 'unknown rarity %', k; end if;
    if v < 0 or v > 100 then raise exception 'odds out of range'; end if;
    total := total + v;
  end loop;
  if abs(total - 100) > 0.001 then raise exception 'odds must add up to 100'; end if;

  select jsonb_build_object('gg_per_drop', (select d.gg_per_drop from public.drop_settings d limit 1),
                            'weights', (select jsonb_object_agg(r.id, r.weight) from public.rarities r))
    into before;

  update public.drop_settings set gg_per_drop = admin_update_drop_settings.gg_per_drop where id;
  update public.rarities r set weight = (weights ->> r.id)::numeric where weights ? r.id;

  insert into public.moderation_actions (admin_id, profile_id, action, details)
  values (auth.uid(), null, 'drop_settings',
          jsonb_build_object('before', before, 'after', jsonb_build_object('gg_per_drop', gg_per_drop, 'weights', weights)));
end;
$$;
revoke execute on function public.admin_update_drop_settings(int, jsonb) from public, anon;

-- Overview numbers and 14-day series in one call.
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  days date[] := array(select (current_date - g)::date from generate_series(13, 0, -1) g);
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'users_total',        (select count(*) from public.profiles),
    'users_new_24h',      (select count(*) from public.profiles where created_at > now() - interval '24 hours'),
    'users_new_7d',       (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'users_active_7d',    (select count(distinct author_id) from public.posts where created_at > now() - interval '7 days'),
    'users_verified',     (select count(*) from public.profiles where is_verified),
    'users_suspended',    (select count(*) from public.profiles where status = 'suspended'
                             and (suspended_until is null or suspended_until > now())),
    'users_banned',       (select count(*) from public.profiles where status = 'banned'),
    'on_air_now',         (select count(*) from public.profiles where on_air_since > now() - interval '12 hours'),
    'posts_total',        (select count(*) from public.posts where kind = 'post'),
    'posts_24h',          (select count(*) from public.posts where kind = 'post' and created_at > now() - interval '24 hours'),
    'gps_total',          (select count(*) from public.posts where kind = 'gp'),
    'gps_24h',            (select count(*) from public.posts where kind = 'gp' and created_at > now() - interval '24 hours'),
    'stories_total',      (select count(*) from public.posts where kind = 'story'),
    'stories_live',       (select count(*) from public.posts where kind = 'story' and expires_at > now() and status = 'visible'),
    'stories_24h',        (select count(*) from public.posts where kind = 'story' and created_at > now() - interval '24 hours'),
    'comments_total',     (select count(*) from public.comments),
    'comments_24h',       (select count(*) from public.comments where created_at > now() - interval '24 hours'),
    'gg_total',           (select count(*) from public.post_likes),
    'gg_24h',             (select count(*) from public.post_likes where created_at > now() - interval '24 hours'),
    'flags_open',         (select count(*) from public.moderation_flags where status = 'open'),
    'flags_open_reports', (select count(*) from public.moderation_flags where status = 'open' and source = 'report'),
    'verification_pending', (select count(*) from public.verification_requests where status = 'pending'),
    'actions_7d',         (select count(*) from public.moderation_actions where created_at > now() - interval '7 days'),
    'series_days',   to_jsonb(days),
    'series_signups', (select jsonb_agg(coalesce(c, 0) order by d) from unnest(days) d
                       left join (select created_at::date dd, count(*) c from public.profiles
                                  where created_at > current_date - 14 group by 1) x on x.dd = d),
    'series_content', (select jsonb_agg(coalesce(c, 0) order by d) from unnest(days) d
                       left join (select created_at::date dd, count(*) c from public.posts
                                  where created_at > current_date - 14 group by 1) x on x.dd = d),
    'series_gg',      (select jsonb_agg(coalesce(c, 0) order by d) from unnest(days) d
                       left join (select created_at::date dd, count(*) c from public.post_likes
                                  where created_at > current_date - 14 group by 1) x on x.dd = d),
    'series_flags',   (select jsonb_agg(coalesce(c, 0) order by d) from unnest(days) d
                       left join (select created_at::date dd, count(*) c from public.moderation_flags
                                  where created_at > current_date - 14 group by 1) x on x.dd = d)
  );
end;
$$;

-- Admin functions are for signed-in callers only (each also checks is_admin inside).
revoke execute on function public.admin_set_status(uuid, text, text, timestamptz, bigint) from public, anon;
revoke execute on function public.admin_set_content_status(text, bigint, text, text, bigint) from public, anon;
revoke execute on function public.admin_dismiss_flag(bigint) from public, anon;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_set_status(uuid, text, text, timestamptz, bigint) to authenticated;
grant execute on function public.admin_set_verified(uuid, boolean, bigint, text) to authenticated;
grant execute on function public.admin_set_content_status(text, bigint, text, text, bigint) to authenticated;
grant execute on function public.admin_dismiss_flag(bigint) to authenticated;
grant execute on function public.admin_update_drop_settings(int, jsonb) to authenticated;
grant execute on function public.admin_stats() to authenticated;

-- Drop settings change only through admin_update_drop_settings (audited).
drop policy if exists "admin write" on public.drop_settings;

-- ---------------------------------------------------------------------------
-- Suspended and banned players: blocked at the database level.
-- Restrictive policies are ANDed with every permissive policy, including ones
-- later migrations add, so a new insert policy cannot reopen posting by mistake.
-- ---------------------------------------------------------------------------

create policy "active only (insert)" on public.posts as restrictive for insert to authenticated
  with check ((select public.is_active()));
create policy "active only (update)" on public.posts as restrictive for update to authenticated
  using ((select public.is_active()) or (select public.is_admin()));
create policy "active only (insert)" on public.comments as restrictive for insert to authenticated
  with check ((select public.is_active()));
create policy "active only (update)" on public.comments as restrictive for update to authenticated
  using ((select public.is_active()) or (select public.is_admin()));
create policy "active only (insert)" on public.post_likes as restrictive for insert to authenticated
  with check ((select public.is_active()));
create policy "active only (insert)" on public.follows as restrictive for insert to authenticated
  with check ((select public.is_active()));
create policy "active only (insert)" on public.allies as restrictive for insert to authenticated
  with check ((select public.is_active()));
create policy "active only (update)" on public.allies as restrictive for update to authenticated
  using ((select public.is_active()));
create policy "active only (update)" on public.profiles as restrictive for update to authenticated
  using ((select public.is_active()) or (select public.is_admin()));
create policy "active only (insert)" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id not in ('media', 'avatars') or (select public.is_active()));

-- A banned player's posts and comments disappear for everyone else.
create policy "hide banned" on public.posts as restrictive for select to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()) or not public.is_banned(author_id));
create policy "hide banned" on public.comments as restrictive for select to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()) or not public.is_banned(author_id));
