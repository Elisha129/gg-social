-- 0014: basic account and safety flows (founder gap audit 09/12/2026).
-- * user_blocks: a player can block another player. Blocking removes follows and allies both ways,
--   hides the blocked player's posts and comments from the blocker, and stops new follows,
--   ally requests and replies between the two.
-- * Pings read state: profile_private.pings_seen_at + mark_pings_seen().
-- * Post edits: edit_post() for the author's own text posts, edited_at, moderation re-runs on edit.
-- Account deletion runs server side with the service key (auth admin API), no SQL needed.
-- Safe to run once on a DB at 0013. No DROP of data (only "drop ... if exists" for triggers).

-- ---------------------------------------------------------------- blocks
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);
alter table public.user_blocks enable row level security;
create policy "read own" on public.user_blocks for select to authenticated using ((select auth.uid()) = blocker_id);
create policy "block" on public.user_blocks for insert to authenticated with check ((select auth.uid()) = blocker_id);
create policy "unblock" on public.user_blocks for delete to authenticated using ((select auth.uid()) = blocker_id);
grant select, insert, delete on table public.user_blocks to authenticated;
grant all on table public.user_blocks to service_role;

-- True when either player blocked the other.
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

-- Blocking cuts the existing ties.
create or replace function public.user_blocks_cut_ties()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
   where (follower_id = new.blocker_id and following_id = new.blocked_id)
      or (follower_id = new.blocked_id and following_id = new.blocker_id);
  delete from public.allies
   where (requester_id = new.blocker_id and addressee_id = new.blocked_id)
      or (requester_id = new.blocked_id and addressee_id = new.blocker_id);
  return null;
end $$;
revoke execute on function public.user_blocks_cut_ties() from public, anon, authenticated;
drop trigger if exists user_blocks_cut_ties on public.user_blocks;
create trigger user_blocks_cut_ties after insert on public.user_blocks
  for each row execute function public.user_blocks_cut_ties();

-- No new ties while a block stands.
create policy "not blocked" on public.follows as restrictive for insert to authenticated
  with check (not public.is_blocked_between(follower_id, following_id));
create policy "not blocked" on public.allies as restrictive for insert to authenticated
  with check (not public.is_blocked_between(requester_id, addressee_id));
create policy "not blocked" on public.comments as restrictive for insert to authenticated
  with check (not exists (
    select 1 from public.posts p where p.id = comments.post_id and public.is_blocked_between(p.author_id, comments.author_id)
  ));

-- The blocker no longer sees the blocked player's posts and comments (post_feed is security_invoker).
create policy "hide blocked" on public.posts as restrictive for select
  using (not exists (select 1 from public.user_blocks ub where ub.blocker_id = (select auth.uid()) and ub.blocked_id = posts.author_id));
create policy "hide blocked" on public.comments as restrictive for select
  using (not exists (select 1 from public.user_blocks ub where ub.blocker_id = (select auth.uid()) and ub.blocked_id = comments.author_id));

-- ---------------------------------------------------------------- pings read state
alter table public.profile_private add column if not exists pings_seen_at timestamptz;

create or replace function public.mark_pings_seen()
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare prev timestamptz;
begin
  if auth.uid() is null then return null; end if;
  select pings_seen_at into prev from public.profile_private where profile_id = auth.uid();
  insert into public.profile_private (profile_id, pings_seen_at) values (auth.uid(), now())
  on conflict (profile_id) do update set pings_seen_at = now();
  return prev;
end $$;
revoke execute on function public.mark_pings_seen() from public, anon;
grant execute on function public.mark_pings_seen() to authenticated;

-- ---------------------------------------------------------------- post edits
alter table public.posts add column if not exists edited_at timestamptz;

create or replace function public.edit_post(p_post bigint, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare b text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if char_length(b) = 0 or char_length(b) > 1000 then raise exception 'Post text must be 1 to 1000 characters' using errcode = '22023'; end if;
  update public.posts set body = b, edited_at = now()
   where id = p_post and author_id = auth.uid() and kind = 'post' and status = 'visible';
  if not found then raise exception 'You can only edit your own posts' using errcode = '42501'; end if;
end $$;
revoke execute on function public.edit_post(bigint, text) from public, anon;
grant execute on function public.edit_post(bigint, text) to authenticated;

-- Moderation also checks edited text.
drop trigger if exists posts_auto_moderate_edit on public.posts;
create trigger posts_auto_moderate_edit after update of body on public.posts
  for each row when (old.body is distinct from new.body) execute function public.auto_moderate();
