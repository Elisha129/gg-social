-- GG: content types (POST / GP / story), admins, blue check, moderation, cosmetic drops.
-- Run after 0001_init.sql (Supabase: SQL Editor > New query > paste > Run).

-- ---------------------------------------------------------------------------
-- Admins
-- An admin is a normal account listed here. Add one in the SQL editor:
--   insert into public.admins (profile_id)
--   select id from public.profiles where username = 'YOUR_USERNAME';
-- ---------------------------------------------------------------------------

create table public.admins (
  profile_id  uuid primary key references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.admins enable row level security;

create function public.is_admin(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where profile_id = uid);
$$;

create policy "admins read" on public.admins for select to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Account status and blue check on profiles
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column status          text not null default 'active'
                             check (status in ('active', 'suspended', 'banned')),
  add column status_reason   text,
  add column suspended_until timestamptz,
  add column is_verified     boolean not null default false,
  add column verified_at     timestamptz;

-- G TOKEN (username) changes: the first change is allowed 3 months after the
-- name was set at sign-up, every later change 2 years after the previous one.
alter table public.profiles
  add column username_changes    int not null default 0,
  add column username_changed_at timestamptz not null default now();

create function public.username_next_change(p public.profiles)
returns timestamptz language sql stable set search_path = '' as $$
  select p.username_changed_at
         + case when p.username_changes = 0 then interval '3 months' else interval '2 years' end;
$$;

create function public.guard_username_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.username is distinct from old.username then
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
create trigger profiles_username_guard before update on public.profiles
  for each row execute function public.guard_username_change();

-- Players may only edit their own public fields. Status, blue check and
-- Steam link are changed by admin functions / the server only.
revoke update on public.profiles from anon, authenticated;
grant update (username, display_name, bio, avatar_url) on public.profiles to authenticated;

-- Active = can post, comment, like, follow.
create function public.is_active(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = uid
      and (status = 'active'
           or (status = 'suspended' and suspended_until is not null and suspended_until < now()))
  );
$$;

-- ---------------------------------------------------------------------------
-- Content: one table, three kinds.
--   post  = POST'S (text, optional image)
--   gp    = GP'S, GamePlays (short video, vertical scroll feed)
--   story = stories, GP-style, disappear after 24 hours
-- ---------------------------------------------------------------------------

alter table public.posts
  add column kind          text not null default 'post' check (kind in ('post', 'gp', 'story')),
  add column media_url     text,
  add column media_type    text check (media_type in ('image', 'video')),
  add column thumbnail_url text,
  add column duration_s    numeric(6,2),
  add column expires_at    timestamptz,
  add column status        text not null default 'visible'
                           check (status in ('visible', 'hidden', 'removed'));

-- GP's and stories need a video or image; text becomes the caption (may be empty).
alter table public.posts drop constraint posts_body_check;
alter table public.posts add constraint posts_body_check check (char_length(body) <= 1000);
alter table public.posts add constraint posts_content_check check (
  case kind
    when 'post'  then char_length(body) >= 1
    when 'gp'    then media_url is not null and coalesce(media_type, '') = 'video'
    when 'story' then media_url is not null and media_type is not null
  end
);

create function public.posts_defaults()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.kind = 'story' and new.expires_at is null then
    new.expires_at := now() + interval '24 hours';
  end if;
  return new;
end;
$$;
create trigger posts_defaults before insert on public.posts
  for each row execute function public.posts_defaults();

create index posts_kind_idx on public.posts (kind, created_at desc) where status = 'visible';

alter table public.comments
  add column status text not null default 'visible' check (status in ('visible', 'hidden', 'removed'));

-- GP's are short: 60 seconds max.
alter table public.posts add constraint posts_gp_length_check
  check (kind <> 'gp' or (duration_s is not null and duration_s > 0 and duration_s <= 60));

-- Games a player plays (no limit). Content and the GP feed are matched to these.
create table public.profile_games (
  profile_id  uuid   not null references public.profiles (id) on delete cascade,
  game_id     bigint not null references public.games (id) on delete cascade,
  added_at    timestamptz not null default now(),
  primary key (profile_id, game_id)
);
alter table public.profile_games enable row level security;
create policy "read" on public.profile_games for select using (true);
create policy "write own" on public.profile_games for all to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);

-- What the player wants to watch in the GP feed.
--   my_games = games from profile_games, picked = games in gp_feed_games, all = everything
alter table public.profiles
  add column gp_feed_mode text not null default 'my_games' check (gp_feed_mode in ('my_games', 'picked', 'all'));
grant update (gp_feed_mode) on public.profiles to authenticated;

create table public.gp_feed_games (
  profile_id  uuid   not null references public.profiles (id) on delete cascade,
  game_id     bigint not null references public.games (id) on delete cascade,
  primary key (profile_id, game_id)
);
alter table public.gp_feed_games enable row level security;
create policy "read own" on public.gp_feed_games for select to authenticated
  using ((select auth.uid()) = profile_id);
create policy "write own" on public.gp_feed_games for all to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);

-- Who watched a GP (for view counts and later recommendations).
create table public.post_views (
  post_id     bigint not null references public.posts (id) on delete cascade,
  profile_id  uuid   not null references public.profiles (id) on delete cascade,
  viewed_at   timestamptz not null default now(),
  primary key (post_id, profile_id)
);
alter table public.post_views enable row level security;
create policy "read" on public.post_views for select to authenticated using (true);
create policy "insert own" on public.post_views for insert to authenticated
  with check ((select auth.uid()) = profile_id);

-- Replace read / write rules on content so hidden, expired and banned content disappears,
-- and suspended players cannot post.
drop policy "read" on public.posts;
create policy "read" on public.posts for select to authenticated using (
  author_id = (select auth.uid())
  or (select public.is_admin())
  or (status = 'visible' and (expires_at is null or expires_at > now()))
);
drop policy "insert own" on public.posts;
create policy "insert own" on public.posts for insert to authenticated
  with check ((select auth.uid()) = author_id and (select public.is_active()) and status = 'visible');

drop policy "read" on public.comments;
create policy "read" on public.comments for select to authenticated using (
  author_id = (select auth.uid()) or (select public.is_admin()) or status = 'visible'
);
drop policy "insert own" on public.comments;
create policy "insert own" on public.comments for insert to authenticated
  with check ((select auth.uid()) = author_id and (select public.is_active()) and status = 'visible');

drop policy "insert own" on public.post_likes;
create policy "insert own" on public.post_likes for insert to authenticated
  with check ((select auth.uid()) = profile_id and (select public.is_active()));
drop policy "insert own" on public.follows;
create policy "insert own" on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower_id and (select public.is_active()));

-- Feed view, now with kind, media and views.
drop view public.post_feed;
create view public.post_feed with (security_invoker = true) as
  select p.id, p.author_id, p.kind, p.body, p.game_id, p.media_url, p.media_type,
         p.thumbnail_url, p.duration_s, p.expires_at, p.status, p.created_at,
         (select count(*) from public.post_likes l where l.post_id = p.id)::int as like_count,
         (select count(*) from public.comments c where c.post_id = p.id and c.status = 'visible')::int as comment_count,
         (select count(*) from public.post_views v where v.post_id = p.id)::int as view_count
  from public.posts p;

-- Media bucket for GP videos, story media and post images (50 MB, the free-plan limit).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800,
        array['video/mp4', 'video/webm', 'video/quicktime', 'image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy "media read own" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text
              and (select public.is_active()));
create policy "media delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Moderation
-- ---------------------------------------------------------------------------

-- Words that flag content for admin review. Admins manage the list.
create table public.banned_words (
  word        text primary key check (word = lower(word) and word ~ '^[[:alnum:] ]+$' and char_length(word) between 2 and 40),
  created_at  timestamptz not null default now()
);
alter table public.banned_words enable row level security;
create policy "admin all" on public.banned_words for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- What the system or a player flagged, with the exact text, for admin review.
create table public.moderation_flags (
  id             bigint generated always as identity primary key,
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  source         text not null check (source in ('auto', 'report')),
  target_type    text not null check (target_type in ('post', 'comment', 'profile')),
  target_id      text not null,
  excerpt        text,                       -- what they wrote
  matched_words  text[],
  reporter_id    uuid references public.profiles (id) on delete set null,
  reason         text,
  status         text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by    uuid references public.profiles (id) on delete set null,
  resolved_at    timestamptz,
  created_at     timestamptz not null default now()
);
create index moderation_flags_open_idx on public.moderation_flags (status, created_at desc);
alter table public.moderation_flags enable row level security;
create policy "admin read" on public.moderation_flags for select to authenticated
  using ((select public.is_admin()));
-- Players can report content (source = 'report').
create policy "report" on public.moderation_flags for insert to authenticated
  with check (source = 'report' and reporter_id = (select auth.uid()) and status = 'open');

-- Every admin decision, for the audit trail.
create table public.moderation_actions (
  id          bigint generated always as identity primary key,
  admin_id    uuid references public.profiles (id) on delete set null,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  action      text not null check (action in
               ('suspend', 'unsuspend', 'ban', 'verify', 'unverify', 'hide_content', 'restore_content')),
  reason      text,
  flag_id     bigint references public.moderation_flags (id) on delete set null,
  created_at  timestamptz not null default now()
);
alter table public.moderation_actions enable row level security;
create policy "admin read" on public.moderation_actions for select to authenticated
  using ((select public.is_admin()));

-- Auto-moderation: bad language is flagged for an admin. Nothing is hidden or
-- suspended automatically; the admin decides (admin_set_status / admin_set_content_status).
create function public.auto_moderate()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  hits text[];
  target text := case tg_table_name when 'posts' then 'post' else 'comment' end;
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
create trigger posts_auto_moderate after insert on public.posts
  for each row execute function public.auto_moderate();
create trigger comments_auto_moderate after insert on public.comments
  for each row execute function public.auto_moderate();

-- Blue check requests from players; admins approve or reject.
create table public.verification_requests (
  id          bigint generated always as identity primary key,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  note        text check (char_length(note) <= 500),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by  uuid references public.profiles (id) on delete set null,
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index verification_one_pending on public.verification_requests (profile_id) where status = 'pending';
alter table public.verification_requests enable row level security;
create policy "read own or admin" on public.verification_requests for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_admin()));
create policy "request own" on public.verification_requests for insert to authenticated
  with check (profile_id = (select auth.uid()) and status = 'pending');

-- Admin actions (each checks is_admin and writes the audit log).
create function public.admin_set_status(
  target uuid, new_status text, reason text default null, until timestamptz default null, flag bigint default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if new_status not in ('active', 'suspended', 'banned') then raise exception 'bad status'; end if;
  update public.profiles
    set status = new_status,
        status_reason = case when new_status = 'active' then null else reason end,
        suspended_until = case when new_status = 'suspended' then until end
    where id = target;
  insert into public.moderation_actions (admin_id, profile_id, action, reason, flag_id)
  values (auth.uid(), target,
          case new_status when 'active' then 'unsuspend' when 'suspended' then 'suspend' else 'ban' end,
          reason, flag);
  if flag is not null then
    update public.moderation_flags set status = 'resolved', resolved_by = auth.uid(), resolved_at = now()
    where id = flag;
  end if;
end;
$$;

create function public.admin_set_verified(target uuid, verified boolean, request bigint default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.profiles
    set is_verified = verified, verified_at = case when verified then now() end
    where id = target;
  if request is not null then
    update public.verification_requests
      set status = case when verified then 'approved' else 'rejected' end,
          decided_by = auth.uid(), decided_at = now()
      where id = request;
  end if;
  insert into public.moderation_actions (admin_id, profile_id, action)
  values (auth.uid(), target, case when verified then 'verify' else 'unverify' end);
end;
$$;

create function public.admin_set_content_status(content_type text, content_id bigint, new_status text, reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if new_status not in ('visible', 'hidden', 'removed') then raise exception 'bad status'; end if;
  if content_type = 'post' then
    update public.posts set status = new_status where id = content_id returning author_id into owner;
  elsif content_type = 'comment' then
    update public.comments set status = new_status where id = content_id returning author_id into owner;
  else
    raise exception 'bad type';
  end if;
  insert into public.moderation_actions (admin_id, profile_id, action, reason)
  values (auth.uid(), owner, case when new_status = 'visible' then 'restore_content' else 'hide_content' end, reason);
end;
$$;

create function public.admin_dismiss_flag(flag bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.moderation_flags set status = 'dismissed', resolved_by = auth.uid(), resolved_at = now()
  where id = flag;
end;
$$;

-- Dashboard numbers in one call.
create function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'users_total',        (select count(*) from public.profiles),
    'users_new_7d',       (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'users_active_7d',    (select count(distinct author_id) from public.posts where created_at > now() - interval '7 days'),
    'users_verified',     (select count(*) from public.profiles where is_verified),
    'users_suspended',    (select count(*) from public.profiles where status = 'suspended'),
    'users_banned',       (select count(*) from public.profiles where status = 'banned'),
    'posts_total',        (select count(*) from public.posts where kind = 'post'),
    'posts_24h',          (select count(*) from public.posts where kind = 'post' and created_at > now() - interval '24 hours'),
    'gps_total',          (select count(*) from public.posts where kind = 'gp'),
    'gps_24h',            (select count(*) from public.posts where kind = 'gp' and created_at > now() - interval '24 hours'),
    'stories_live',       (select count(*) from public.posts where kind = 'story' and expires_at > now()),
    'stories_24h',        (select count(*) from public.posts where kind = 'story' and created_at > now() - interval '24 hours'),
    'comments_24h',       (select count(*) from public.comments where created_at > now() - interval '24 hours'),
    'flags_open',         (select count(*) from public.moderation_flags where status = 'open'),
    'verification_pending', (select count(*) from public.verification_requests where status = 'pending')
  );
end;
$$;

-- Blue check candidates: active, not yet verified, ranked by followers and gg received.
create function public.admin_verification_candidates(lim int default 20)
returns table (profile_id uuid, username text, display_name text, followers bigint,
               gg_received bigint, content_count bigint, has_request boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
    select p.id, p.username, p.display_name,
           (select count(*) from public.follows f where f.following_id = p.id),
           (select count(*) from public.post_likes l join public.posts x on x.id = l.post_id where x.author_id = p.id),
           (select count(*) from public.posts x where x.author_id = p.id and x.status = 'visible'),
           exists (select 1 from public.verification_requests r where r.profile_id = p.id and r.status = 'pending')
    from public.profiles p
    where not p.is_verified and p.status = 'active'
    order by 7 desc, 4 desc, 5 desc
    limit lim;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cosmetics: profile customisation unlocked by gg received.
-- Rarity roll 80 / 19 / 1.
-- ---------------------------------------------------------------------------

create table public.rarities (
  id      text primary key,
  name    text not null,            -- display name, rename freely
  weight  numeric(5,2) not null,    -- drop chance in %
  sort    int not null
);
insert into public.rarities (id, name, weight, sort) values
  ('common', 'Common', 80, 1),
  ('epic', 'Epic', 19, 2),
  ('legendary', 'Legendary', 1, 3);

create table public.cosmetics (
  id          bigint generated always as identity primary key,
  slot        text not null check (slot in ('frame', 'background', 'name_color', 'badge', 'effect')),
  name        text not null,
  rarity_id   text not null references public.rarities (id),
  asset       jsonb not null default '{}',   -- colours / image url, read by the UI
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.player_cosmetics (
  profile_id      uuid   not null references public.profiles (id) on delete cascade,
  cosmetic_id     bigint not null references public.cosmetics (id) on delete cascade,
  unlocked_at     timestamptz not null default now(),
  source_post_id  bigint references public.posts (id) on delete set null,
  seen            boolean not null default false,   -- for the "new drop" reveal
  primary key (profile_id, cosmetic_id)
);

-- What the player has equipped, one per slot.
create table public.profile_loadout (
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  slot         text not null,
  cosmetic_id  bigint not null references public.cosmetics (id) on delete cascade,
  primary key (profile_id, slot)
);

alter table public.rarities         enable row level security;
alter table public.cosmetics        enable row level security;
alter table public.player_cosmetics enable row level security;
alter table public.profile_loadout  enable row level security;

create policy "read" on public.rarities         for select using (true);
create policy "read" on public.cosmetics        for select using (true);
create policy "read" on public.player_cosmetics for select using (true);
create policy "read" on public.profile_loadout  for select using (true);
create policy "admin write" on public.rarities for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin write" on public.cosmetics for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "mark seen" on public.player_cosmetics for update to authenticated
  using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
-- Equip only what you own.
create policy "equip own" on public.profile_loadout for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (
    profile_id = (select auth.uid())
    and exists (select 1 from public.player_cosmetics pc
                join public.cosmetics c on c.id = pc.cosmetic_id
                where pc.profile_id = (select auth.uid())
                  and pc.cosmetic_id = profile_loadout.cosmetic_id
                  and c.slot = profile_loadout.slot)
  );
revoke update on public.player_cosmetics from authenticated;
grant update (seen) on public.player_cosmetics to authenticated;

-- Roll one drop: pick a rarity by weight, then a cosmetic of that rarity the player lacks.
create function public.roll_drop(target uuid, source bigint default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  r numeric := random() * (select sum(weight) from public.rarities);
  acc numeric := 0;
  picked_rarity text;
  rar record;
  picked bigint;
begin
  for rar in select id, weight from public.rarities order by sort loop
    acc := acc + rar.weight;
    if r < acc then picked_rarity := rar.id; exit; end if;
  end loop;
  picked_rarity := coalesce(picked_rarity, 'common');

  select c.id into picked from public.cosmetics c
  where c.active and c.rarity_id = picked_rarity
    and not exists (select 1 from public.player_cosmetics pc where pc.profile_id = target and pc.cosmetic_id = c.id)
  order by random() limit 1;

  -- Already owns every item of that rarity: fall back to any item not owned yet.
  if picked is null then
    select c.id into picked from public.cosmetics c
    where c.active
      and not exists (select 1 from public.player_cosmetics pc where pc.profile_id = target and pc.cosmetic_id = c.id)
    order by random() limit 1;
  end if;

  if picked is not null then
    insert into public.player_cosmetics (profile_id, cosmetic_id, source_post_id) values (target, picked, source);
  end if;
  return picked;
end;
$$;
revoke execute on function public.roll_drop(uuid, bigint) from public, anon, authenticated;

-- Drops are earned from gg (likes) received, not from posting.
-- Every gg a player receives counts once (unlike + like again does not count twice,
-- and liking your own content never counts). Every GG_PER_DROP counted gg = one drop.
create table public.drop_settings (
  id          boolean primary key default true check (id),
  gg_per_drop int not null default 25 check (gg_per_drop > 0)
);
insert into public.drop_settings default values;
alter table public.drop_settings enable row level security;
create policy "read" on public.drop_settings for select using (true);
create policy "admin write" on public.drop_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create table public.gg_ledger (
  post_id      bigint not null,
  liker_id     uuid   not null,
  receiver_id  uuid   not null references public.profiles (id) on delete cascade,
  counted_at   timestamptz not null default now(),
  primary key (post_id, liker_id)
);
create index gg_ledger_receiver_idx on public.gg_ledger (receiver_id);
alter table public.gg_ledger enable row level security;
create policy "read" on public.gg_ledger for select using (true);

alter table public.profiles add column gg_earned int not null default 0;

create function public.drop_on_gg()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
  total int;
  per int := (select gg_per_drop from public.drop_settings);
begin
  select author_id into owner from public.posts where id = new.post_id;
  if owner is null or owner = new.profile_id then return null; end if;

  insert into public.gg_ledger (post_id, liker_id, receiver_id)
  values (new.post_id, new.profile_id, owner)
  on conflict do nothing;
  if not found then return null; end if;   -- this gg was already counted once

  update public.profiles set gg_earned = gg_earned + 1 where id = owner
  returning gg_earned into total;
  if total % per = 0 then
    perform public.roll_drop(owner, new.post_id);
  end if;
  return null;
end;
$$;
create trigger post_likes_drop after insert on public.post_likes
  for each row execute function public.drop_on_gg();

-- Starter catalogue (frame = avatar frame, background = profile background,
-- effect = animated profile effect).
insert into public.cosmetics (slot, name, rarity_id, asset) values
  ('frame', 'Grid Line', 'common', '{"color": "#2C2550"}'),
  ('frame', 'Frost Edge', 'common', '{"color": "#F4F2FF"}'),
  ('frame', 'Cyan Pulse', 'epic', '{"color": "#19E6FF"}'),
  ('frame', 'Violet Rift', 'epic', '{"color": "#8B3DFF"}'),
  ('frame', 'Final Boss', 'legendary', '{"color": "#C8FF2E", "animated": true}'),
  ('background', 'Night Lobby', 'common', '{"from": "#110D1F", "to": "#1A1530"}'),
  ('background', 'Arena Grid', 'common', '{"pattern": "grid", "color": "#2C2550"}'),
  ('background', 'Cyber Dusk', 'epic', '{"pattern": "grid", "color": "#19E6FF"}'),
  ('background', 'Respawn Point', 'epic', '{"pattern": "scan", "color": "#8B3DFF"}'),
  ('background', 'Hall of Fame', 'legendary', '{"pattern": "corridor", "color": "#C8FF2E"}'),
  ('name_color', 'Muted Ghost', 'common', '{"color": "#A7A1C7"}'),
  ('name_color', 'Frost', 'common', '{"color": "#F4F2FF"}'),
  ('name_color', 'Laser Cyan', 'epic', '{"color": "#19E6FF"}'),
  ('name_color', 'Volt', 'legendary', '{"color": "#C8FF2E"}'),
  ('badge', 'Rookie', 'common', '{"glyph": "rookie"}'),
  ('badge', 'Respawned', 'common', '{"glyph": "respawn"}'),
  ('badge', 'Clutch', 'epic', '{"glyph": "clutch"}'),
  ('badge', 'Speedrunner', 'epic', '{"glyph": "speed"}'),
  ('badge', 'Ace', 'legendary', '{"glyph": "ace"}'),
  ('effect', 'Scanlines', 'common', '{"effect": "scanlines"}'),
  ('effect', 'Pixel Rain', 'epic', '{"effect": "pixel-rain"}'),
  ('effect', 'Glitch', 'epic', '{"effect": "glitch"}'),
  ('effect', 'Level Up', 'legendary', '{"effect": "level-up"}');
