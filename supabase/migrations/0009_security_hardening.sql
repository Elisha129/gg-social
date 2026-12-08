-- GG 0009: security hardening (workstream W7, appsec gate for finish-gg).
-- Fixes the open High / Medium findings of org/tasks/2026-12-08-finish-gg/security-review.md
-- and extends moderation to Ask an Expert. Run after 0001-0008. Forward-only, run once.
--
--   S-02  posts: server-owned fields forced, media must be a real GG upload of the right type
--   S-04  gg ledger readable only by the giver, the receiver and admins
--   S-05  post_views readable only by the viewer and admins; counts come from posts.view_count
--   S-06  suspension / ban reasons moved out of the public profiles table
--   S-07  avatar_url must be the player's own upload in the avatars bucket
--   S-08  media_cleanup_candidates() + purge_expired_stories() for the daily cleanup job
--   S-09  banned / suspended players cannot edit profile side tables or overwrite files
--   S-11  is_admin(uid) only answers about yourself unless you are an admin; no anon execute
--   S-17  gg and comments only on visible, unexpired posts
--   Ask an Expert: auto-flag banned words, Report, admin hide/restore, banned authors hidden

-- ---------------------------------------------------------------------------
-- Shared check: is this URL a file the owner really uploaded to our storage?
-- Accepts the hosted project (https://<ref>.supabase.co) and the local stack
-- (http://127.0.0.1:54321). To pin one exact origin, set
--   alter database postgres set app.media_origin = 'https://<ref>.supabase.co';
-- The object must exist in storage.objects and, when asked, have the right MIME family.
-- ---------------------------------------------------------------------------

create or replace function public.storage_url_ok(url text, bucket text, owner uuid, want text default null)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  marker text := '/storage/v1/object/public/' || bucket || '/';
  pinned text := nullif(current_setting('app.media_origin', true), '');
  obj text;
  mime text;
begin
  if url is null then return true; end if;
  if owner is null or strpos(url, '..') > 0 then return false; end if;
  if url !~ ('^(https://[a-z0-9-]+\.supabase\.co|https?://(localhost|127\.0\.0\.1)(:[0-9]{1,5})?)'
             || marker || owner::text || '/[A-Za-z0-9._/-]+$') then
    return false;
  end if;
  if pinned is not null and left(url, char_length(pinned) + char_length(marker)) <> pinned || marker then
    return false;
  end if;
  obj := split_part(url, marker, 2);
  select o.metadata ->> 'mimetype' into mime
    from storage.objects o where o.bucket_id = bucket and o.name = obj;
  if not found then return false; end if;
  if want is not null and coalesce(mime, '') not like want || '/%' then return false; end if;
  return true;
end;
$$;
revoke execute on function public.storage_url_ok(text, text, uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- S-05 (part 1): view counter on posts, so counts no longer need everyone's view rows.
-- ---------------------------------------------------------------------------

alter table public.posts add column view_count int not null default 0;
update public.posts p set view_count = (select count(*) from public.post_views v where v.post_id = p.id);

create function public.bump_view_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set view_count = view_count + 1 where id = new.post_id;
  return null;
end;
$$;
create trigger post_views_count after insert on public.post_views
  for each row execute function public.bump_view_count();

-- ---------------------------------------------------------------------------
-- S-02: what a player inserts into posts. Replaces the 0005 guard (same trigger).
-- Rows written without a player session (migrations, seeds, service role) are not checked.
-- ---------------------------------------------------------------------------

create or replace function public.posts_media_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return new;
  end if;

  -- Server-owned fields: never trust the client.
  new.status := 'visible';
  new.created_at := now();
  new.view_count := 0;
  new.expires_at := case when new.kind = 'story' then now() + interval '24 hours' end;

  if new.media_url is null then
    new.media_type := null;
    new.thumbnail_url := null;
    new.duration_s := null;
  end if;
  if new.media_type = 'image' then
    new.duration_s := null;
  end if;

  -- POST's carry images only; videos are GP's or stories.
  if new.kind = 'post' and new.media_type = 'video' then
    raise exception 'posts carry images only' using errcode = '23514';
  end if;
  -- Every video needs a length (the 60 s checks treat a missing length as OK).
  if new.media_type = 'video' and (new.duration_s is null or new.duration_s <= 0) then
    raise exception 'video length missing' using errcode = '23514';
  end if;

  -- Media: the author's own upload in the media bucket, of the declared type.
  if not public.storage_url_ok(new.media_url, 'media', uid, new.media_type) then
    raise exception 'media must be uploaded by the author' using errcode = '23514';
  end if;
  if not public.storage_url_ok(new.thumbnail_url, 'media', uid, 'image') then
    raise exception 'thumbnail must be uploaded by the author' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- S-05 (part 2): view history is private.
-- ---------------------------------------------------------------------------

drop policy if exists "read" on public.post_views;
create policy "read own" on public.post_views for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_admin()));

create or replace view public.post_feed with (security_invoker = true) as
  select p.id, p.author_id, p.kind, p.body, p.game_id, p.media_url, p.media_type,
         p.thumbnail_url, p.duration_s, p.expires_at, p.status, p.created_at,
         (select count(*) from public.post_likes l where l.post_id = p.id)::int as like_count,
         (select count(*) from public.comments c where c.post_id = p.id and c.status = 'visible')::int as comment_count,
         p.view_count
  from public.posts p;

-- ---------------------------------------------------------------------------
-- S-04: the gg ledger names who gg'd what. Only the two players involved and admins
-- read a row. Public numbers come from profiles.gg_earned (kept by drop_on_gg).
-- ---------------------------------------------------------------------------

drop policy if exists "read" on public.gg_ledger;
create policy "read own" on public.gg_ledger for select to authenticated
  using (receiver_id = (select auth.uid()) or liker_id = (select auth.uid()) or (select public.is_admin()));

-- ---------------------------------------------------------------------------
-- S-06: suspension and ban reasons are private (the player and admins only).
-- ---------------------------------------------------------------------------

create table public.profile_moderation (
  profile_id     uuid primary key references public.profiles (id) on delete cascade,
  status_reason  text,
  updated_at     timestamptz not null default now()
);
alter table public.profile_moderation enable row level security;
create policy "read own or admin" on public.profile_moderation for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.profile_moderation from anon, authenticated;

insert into public.profile_moderation (profile_id, status_reason)
select id, status_reason from public.profiles where status_reason is not null;

-- Same rules as 0007, but the reason goes to profile_moderation.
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
        suspended_until = case when new_status = 'suspended' then until end
    where id = target;

  if new_status = 'active' then
    delete from public.profile_moderation where profile_id = target;
  else
    insert into public.profile_moderation (profile_id, status_reason, updated_at)
    values (target, trim(reason), now())
    on conflict (profile_id) do update set status_reason = excluded.status_reason, updated_at = now();
  end if;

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

alter table public.profiles drop column status_reason;

-- ---------------------------------------------------------------------------
-- S-07: avatar_url must be the player's own file in the avatars bucket (or empty).
-- ---------------------------------------------------------------------------

create function public.profiles_avatar_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.avatar_url is distinct from old.avatar_url
     and not public.storage_url_ok(new.avatar_url, 'avatars', new.id, 'image') then
    raise exception 'avatar must be uploaded to GG' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger profiles_avatar_guard before update of avatar_url on public.profiles
  for each row execute function public.profiles_avatar_guard();

-- ---------------------------------------------------------------------------
-- S-09: a banned or suspended player cannot change their public profile.
-- 0007 already blocks updates to profiles and new uploads; this adds the side tables
-- shown on the profile and overwriting files already uploaded.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['profile_platforms', 'profile_games', 'profile_favorite_games', 'profile_loadout'] loop
    execute format('create policy "active only (insert)" on public.%I as restrictive for insert to authenticated
                      with check ((select public.is_active()))', t);
    execute format('create policy "active only (update)" on public.%I as restrictive for update to authenticated
                      using ((select public.is_active()))', t);
    execute format('create policy "active only (delete)" on public.%I as restrictive for delete to authenticated
                      using ((select public.is_active()))', t);
  end loop;
end;
$$;
create policy "active only (update)" on storage.objects as restrictive for update to authenticated
  using (bucket_id not in ('media', 'avatars') or (select public.is_active()));

-- ---------------------------------------------------------------------------
-- S-17: gg and comments only on content the player can actually see.
-- ---------------------------------------------------------------------------

create policy "open post only" on public.post_likes as restrictive for insert to authenticated
  with check (exists (select 1 from public.posts p where p.id = post_id and p.status = 'visible'
                      and (p.expires_at is null or p.expires_at > now())));
create policy "open post only" on public.comments as restrictive for insert to authenticated
  with check (exists (select 1 from public.posts p where p.id = post_id and p.status = 'visible'
                      and (p.expires_at is null or p.expires_at > now())));

-- ---------------------------------------------------------------------------
-- S-11: is_admin(uid) answers "true" only about yourself, unless you are an admin
-- (or there is no player session: migrations and the service role).
-- Logged-out visitors cannot call the status helpers at all (no anon policy uses them).
-- ---------------------------------------------------------------------------

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where profile_id = uid)
     and (uid = auth.uid()
          or auth.uid() is null
          or exists (select 1 from public.admins where profile_id = auth.uid()));
$$;
revoke execute on function public.is_admin(uuid) from public, anon;
revoke execute on function public.is_active(uuid) from public, anon;
revoke execute on function public.is_banned(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated, service_role;
grant execute on function public.is_active(uuid) to authenticated, service_role;
grant execute on function public.is_banned(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Ask an Expert moderation: flags, reports, admin hide/restore, banned authors hidden.
-- ---------------------------------------------------------------------------

alter table public.moderation_flags drop constraint if exists moderation_flags_target_type_check;
alter table public.moderation_flags add constraint moderation_flags_target_type_check
  check (target_type in ('post', 'gp', 'story', 'comment', 'profile', 'question', 'answer'));

create or replace function public.auto_moderate()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  hits text[];
  target text := case tg_table_name
                   when 'posts' then 'post'
                   when 'comments' then 'comment'
                   when 'expert_questions' then 'question'
                   when 'expert_answers' then 'answer'
                 end;
begin
  select array_agg(w.word) into hits
  from public.banned_words w
  where lower(new.body) ~ ('(^|[^[:alnum:]])' || w.word || '([^[:alnum:]]|$)');

  if hits is not null then
    insert into public.moderation_flags (profile_id, source, target_type, target_id, excerpt, matched_words)
    values (new.author_id, 'auto', target, new.id::text, left(new.body, 500), hits);
  end if;
  return null;
end;
$$;
create trigger expert_questions_auto_moderate after insert on public.expert_questions
  for each row execute function public.auto_moderate();
create trigger expert_answers_auto_moderate after insert on public.expert_answers
  for each row execute function public.auto_moderate();

create policy "hide banned" on public.expert_questions as restrictive for select to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()) or not public.is_banned(author_id));
create policy "hide banned" on public.expert_answers as restrictive for select to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()) or not public.is_banned(author_id));

-- Same as 0007 plus question / answer targets.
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

  if target_type in ('post', 'gp', 'story', 'comment', 'question', 'answer') and target_id !~ '^[0-9]{1,18}$' then
    return 'not_found';
  end if;
  if target_type = 'profile'
     and target_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return 'not_found';
  end if;

  if target_type in ('post', 'gp', 'story') then
    select p.author_id, p.body, p.kind into owner, body, kind from public.posts p where p.id = target_id::bigint;
  elsif target_type = 'comment' then
    select c.author_id, c.body into owner, body from public.comments c where c.id = target_id::bigint;
  elsif target_type = 'question' then
    select q.author_id, q.body into owner, body from public.expert_questions q where q.id = target_id::bigint;
  elsif target_type = 'answer' then
    select a.author_id, a.body into owner, body from public.expert_answers a where a.id = target_id::bigint;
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

-- Same as 0007 plus question / answer.
create or replace function public.admin_set_content_status(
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
  elsif content_type = 'question' then
    update public.expert_questions set status = new_status where id = content_id returning author_id into owner;
  elsif content_type = 'answer' then
    update public.expert_answers set status = new_status where id = content_id returning author_id into owner;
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

-- ---------------------------------------------------------------------------
-- S-08: files that must leave the public buckets, for the daily cleanup job
-- (src/app/api/cron/media-cleanup/route.ts, service role only). The job deletes the
-- files through the Storage API (direct deletes from storage.objects leave the file behind).
--   media:   files no longer used by a live post: removed content, expired stories,
--            deleted posts (orphans). Hidden content is kept, an admin may restore it.
--   avatars: old avatars the player replaced.
-- A day of grace covers uploads still in progress.
-- ---------------------------------------------------------------------------

create function public.media_cleanup_candidates(lim int default 500)
returns table (bucket_id text, name text)
language sql stable security definer set search_path = '' as $$
  with live as (
    select split_part(u, '/storage/v1/object/public/media/', 2) as name
    from public.posts p
    cross join lateral (values (p.media_url), (p.thumbnail_url)) v(u)
    where u is not null
      and p.status <> 'removed'
      and (p.kind <> 'story' or p.expires_at is null or p.expires_at > now())
  ),
  avatars as (
    select split_part(avatar_url, '/storage/v1/object/public/avatars/', 2) as name
    from public.profiles where avatar_url is not null
  )
  select o.bucket_id, o.name
  from storage.objects o
  where o.created_at < now() - interval '1 day'
    and ((o.bucket_id = 'media' and not exists (select 1 from live l where l.name = o.name))
      or (o.bucket_id = 'avatars' and not exists (select 1 from avatars a where a.name = o.name)))
  order by o.created_at
  limit least(greatest(lim, 1), 1000);
$$;
revoke execute on function public.media_cleanup_candidates(int) from public, anon, authenticated;
grant execute on function public.media_cleanup_candidates(int) to service_role;

-- Story rows go 7 days after they expire (privacy policy: within 30 days),
-- unless a report on them is still open.
create function public.purge_expired_stories()
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.posts p
  where p.kind = 'story' and p.expires_at < now() - interval '7 days'
    and not exists (select 1 from public.moderation_flags f
                    where f.target_type = 'story' and f.target_id = p.id::text and f.status = 'open');
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.purge_expired_stories() from public, anon, authenticated;
grant execute on function public.purge_expired_stories() to service_role;
