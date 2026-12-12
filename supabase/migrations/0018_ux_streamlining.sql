-- 0018: UX streamlining (ideas picked 12/12/2026).
-- * "Less of this": a player can hide one post or mute a game from their own feed.
-- * "Ready now": profiles.ready_until, shown in Find > Match and sorted first.
-- * "Reorder Rotation": profile_games.position.
-- * "Pin a comment": posts.pinned_comment_id, set only by the post's author via pin_comment().
-- * "Typo tolerant search": search_players() / search_games() with trigram similarity.
-- Prod lacks Supabase default grants on new objects, so every grant is explicit.

-- Less of this ---------------------------------------------------------------
create table if not exists public.feed_hidden_posts (
  profile_id uuid   not null references public.profiles (id) on delete cascade,
  post_id    bigint not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, post_id)
);
create table if not exists public.feed_muted_games (
  profile_id uuid   not null references public.profiles (id) on delete cascade,
  game_id    bigint not null references public.games (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, game_id)
);
alter table public.feed_hidden_posts enable row level security;
alter table public.feed_muted_games enable row level security;
drop policy if exists "own" on public.feed_hidden_posts;
create policy "own" on public.feed_hidden_posts for all to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);
drop policy if exists "own" on public.feed_muted_games;
create policy "own" on public.feed_muted_games for all to authenticated
  using ((select auth.uid()) = profile_id) with check ((select auth.uid()) = profile_id);
grant select, insert, delete on public.feed_hidden_posts, public.feed_muted_games to authenticated;
grant all on public.feed_hidden_posts, public.feed_muted_games to service_role;

-- Ready now ------------------------------------------------------------------
alter table public.profiles add column if not exists ready_until timestamptz;
grant update (ready_until) on public.profiles to authenticated;
create index if not exists profiles_ready_idx on public.profiles (ready_until) where ready_until is not null;

-- Reorder Rotation -----------------------------------------------------------
alter table public.profile_games add column if not exists position int not null default 0;
grant select, insert, update (position), delete on public.profile_games to authenticated;

-- Pin a comment --------------------------------------------------------------
alter table public.posts add column if not exists pinned_comment_id bigint
  references public.comments (id) on delete set null;

create or replace function public.pin_comment(p_post bigint, p_comment bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.posts where id = p_post and author_id = uid) then
    raise exception 'Only the author can pin' using errcode = '42501';
  end if;
  if p_comment is not null and not exists (select 1 from public.comments where id = p_comment and post_id = p_post) then
    raise exception 'Not a reply on this post' using errcode = '22023';
  end if;
  update public.posts set pinned_comment_id = p_comment where id = p_post;
end $$;
revoke execute on function public.pin_comment(bigint, bigint) from public, anon;
grant execute on function public.pin_comment(bigint, bigint) to authenticated, service_role;

-- Typo tolerant search -------------------------------------------------------
create index if not exists games_name_trgm on public.games using gin (name extensions.gin_trgm_ops);

create or replace function public.search_players(q text, lim int default 20)
returns table (id uuid) language sql stable set search_path = '' as $$
  select p.id
  from public.profiles p
  where length(btrim(q)) >= 2
    and p.status = 'active'
    and (p.username ilike '%' || btrim(q) || '%' or p.display_name ilike '%' || btrim(q) || '%'
         or extensions.similarity(p.username, lower(btrim(q))) > 0.25
         or extensions.similarity(lower(p.display_name), lower(btrim(q))) > 0.25)
  order by greatest(extensions.similarity(p.username, lower(btrim(q))),
                    extensions.similarity(lower(p.display_name), lower(btrim(q)))) desc
  limit least(greatest(lim, 1), 50)
$$;
create or replace function public.search_games(q text, lim int default 20)
returns table (id bigint) language sql stable set search_path = '' as $$
  select g.id
  from public.games g
  where length(btrim(q)) >= 2
    and (g.name ilike '%' || btrim(q) || '%' or extensions.similarity(lower(g.name), lower(btrim(q))) > 0.2
         or extensions.word_similarity(lower(btrim(q)), lower(g.name)) > 0.4)
  order by (g.name ilike btrim(q) || '%') desc,
           greatest(extensions.similarity(lower(g.name), lower(btrim(q))),
                    extensions.word_similarity(lower(btrim(q)), lower(g.name))) desc
  limit least(greatest(lim, 1), 50)
$$;
revoke execute on function public.search_players(text, int), public.search_games(text, int) from public;
grant execute on function public.search_players(text, int), public.search_games(text, int) to anon, authenticated, service_role;
