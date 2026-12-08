-- GG: skill score v1, Steam link bookkeeping, next game pick, rivals and teammates, Ask an Expert.
-- Run after 0001 to 0007 (Supabase: SQL Editor > New query > paste > Run).
--
-- Method and limitations: org/tasks/2026-12-08-finish-gg/skill-score-model-card.md
--
-- Layout:
--   1. Steam link bookkeeping on profiles, indexes on the Steam tables
--   2. Skill score v1: feature view + refresh function (server only)
--   3. Next game pick
--   4. Rivals and teammates
--   5. Ask an Expert: questions, answers, who counts as an expert

-- ---------------------------------------------------------------------------
-- 1. Steam link bookkeeping
--    steam_id64 already exists (0001). Players cannot write these columns
--    (0002 grants update on a column list only); the server sets them with the
--    service role after it has resolved the Steam ID.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column steam_linked_at timestamptz,
  add column steam_synced_at timestamptz;   -- also the per-player sync cooldown

create index if not exists player_games_game_idx on public.player_games (game_id);
create index if not exists player_achievements_game_idx on public.player_achievements (game_id, api_name);

-- Extra model outputs, read by the profile and the matching functions.
alter table public.skill_scores
  add column persistence   numeric(5,2),   -- 0..100, hours played relative to other players of the same game(s)
  add column games_counted int;            -- games that went into this row (1 for a per-game row)

create index if not exists skill_scores_game_idx on public.skill_scores (model_version, game_id, score desc);

-- ---------------------------------------------------------------------------
-- 2. Skill score v1
--
--   Per player and game (only games with >= 60 minutes played and known achievements):
--     w(a)          = -ln(p(a)), p(a) = global unlock share clamped to [0.1 %, 100 %]
--                     (rarer achievements weigh more; unknown rarity counts as 50 %)
--     rarity_share  = sum w(unlocked) / sum w(all achievements of the game)
--     completion    = unlocked / all achievements of the game
--     raw_skill     = 0.75 * rarity_share + 0.25 * completion
--   Per game normalisation (cross-game): percent rank of raw_skill among the game's
--   players, shrunk to 0.5 with a prior of 3 players. Same for minutes played (persistence).
--   Overall: 0.8 * mean(game skill) + 0.2 * consistency (1 - 2 * sd), shrunk to 0.5 with a
--   prior of 2 games. Score = 1000 * value. Percentile = 100 * (1 - rank / n).
--   Skilled vs Persistent: sign of the residual of skill on persistence (least squares
--   across players), so "Skilled" means more skill than your hours predict.
-- ---------------------------------------------------------------------------

create view public.skill_features_v1 with (security_invoker = true) as
  with ach as (
    select game_id, api_name,
           -ln(greatest(least(coalesce(global_percent, 50), 100), 0.1) / 100.0) as w
    from public.game_achievements
  ),
  game_tot as (
    select game_id, count(*) as n_ach, sum(w) as w_total
    from ach group by game_id
  ),
  played as (
    select profile_id, game_id, sum(playtime_minutes) as minutes
    from public.player_games group by profile_id, game_id
  ),
  unlocked as (
    select pa.profile_id, pa.game_id, count(*) as n_unlocked, sum(a.w) as w_unlocked
    from public.player_achievements pa
    join ach a on a.game_id = pa.game_id and a.api_name = pa.api_name
    group by pa.profile_id, pa.game_id
  )
  select p.profile_id,
         p.game_id,
         p.minutes,
         gt.n_ach,
         coalesce(u.n_unlocked, 0)                                         as n_unlocked,
         coalesce(u.n_unlocked, 0)::numeric / gt.n_ach                     as completion,
         coalesce(u.w_unlocked, 0) / nullif(gt.w_total, 0)                 as rarity_share,
         0.75 * coalesce(coalesce(u.w_unlocked, 0) / nullif(gt.w_total, 0), 0)
           + 0.25 * (coalesce(u.n_unlocked, 0)::numeric / gt.n_ach)        as raw_skill
  from played p
  join game_tot gt on gt.game_id = p.game_id
  left join unlocked u on u.profile_id = p.profile_id and u.game_id = p.game_id
  join public.profiles pr on pr.id = p.profile_id and pr.status <> 'banned'
  where p.minutes >= 60;

-- Recomputes every v1 row. Called by the Steam sync route and the daily pull (service role).
create function public.refresh_skill_scores()
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  written int;
begin
  delete from public.skill_scores where model_version = 'v1';

  with f as (
    select * from public.skill_features_v1
  ),
  ranked as (
    select f.*,
           count(*) over (partition by game_id) as n_players,
           percent_rank() over (partition by game_id order by raw_skill)::numeric as skill_pr,
           percent_rank() over (partition by game_id order by minutes)::numeric   as hours_pr
    from f
  ),
  per_game as (
    -- shrink to the middle when a game has few players (prior = 3 players at 0.5)
    select r.*,
           (n_players * case when n_players > 1 then skill_pr else 0.5 end + 1.5) / (n_players + 3) as skill_adj,
           (n_players * case when n_players > 1 then hours_pr else 0.5 end + 1.5) / (n_players + 3) as hours_adj
    from ranked r
  ),
  per_game_fit as (
    select g.*,
           regr_slope(skill_adj, hours_adj)     over (partition by game_id) as b,
           regr_intercept(skill_adj, hours_adj) over (partition by game_id) as a,
           rank() over (partition by game_id order by skill_adj desc)       as game_rank
    from per_game g
  ),
  game_rows as (
    insert into public.skill_scores (profile_id, game_id, score, percentile, player_type, model_version, persistence, games_counted)
    select profile_id, game_id,
           round(1000 * skill_adj, 2),
           round(100 * (1 - game_rank::numeric / n_players), 2),
           case
             when n_players >= 5 and b is not null
               then case when skill_adj - (a + b * hours_adj) >= 0 then 'skilled' else 'persistent' end
             else case when skill_adj >= hours_adj then 'skilled' else 'persistent' end
           end,
           'v1',
           round(100 * hours_adj, 2),
           1
    from per_game_fit
    returning 1
  ),
  overall as (
    select profile_id,
           count(*)                           as m,
           avg(skill_adj)                     as mean_skill,
           coalesce(stddev_pop(skill_adj), 0) as sd_skill,
           avg(hours_adj)                     as persist
    from per_game group by profile_id
  ),
  overall_adj as (
    -- consistency bonus, then shrink to the middle with a prior of 2 games at 0.5
    select o.*,
           (m * (0.8 * mean_skill + 0.2 * (1 - 2 * least(sd_skill, 0.5))) + 1.0) / (m + 2) as skill
    from overall o
  ),
  overall_fit as (
    select o.*,
           count(*) over ()                        as n,
           rank() over (order by skill desc)       as overall_rank,
           regr_slope(skill, persist) over ()      as b,
           regr_intercept(skill, persist) over ()  as a
    from overall_adj o
  ),
  overall_rows as (
    insert into public.skill_scores (profile_id, game_id, score, percentile, player_type, model_version, persistence, games_counted)
    select profile_id, null,
           round(1000 * skill, 2),
           round(100 * (1 - overall_rank::numeric / n), 2),
           case
             when n >= 5 and b is not null
               then case when skill - (a + b * persist) >= 0 then 'skilled' else 'persistent' end
             else case when skill >= persist then 'skilled' else 'persistent' end
           end,
           'v1',
           round(100 * persist, 2),
           m::int
    from overall_fit
    returning 1
  )
  select (select count(*) from game_rows) + (select count(*) from overall_rows) into written;

  return written;
end;
$$;
revoke execute on function public.refresh_skill_scores() from public, anon, authenticated;
grant execute on function public.refresh_skill_scores() to service_role;

-- Every game a player is tied to: Steam library (played >= 1 hour) or games they picked on GG.
create view public.player_game_set with (security_invoker = true) as
  select profile_id, game_id from public.player_games where playtime_minutes >= 60
  union
  select profile_id, game_id from public.profile_games;

-- ---------------------------------------------------------------------------
-- 3. Next game pick
--    Neighbours = players who share games with you, weighted by overlap (cosine on the
--    game sets) and by how close their per-game skill is to yours in the shared games
--    (achievement pattern). A candidate game you do not have scores the sum of
--    neighbour weight * how well those neighbours do in it.
-- ---------------------------------------------------------------------------

create function public.next_game_picks(target uuid, lim int default 5)
returns table (game_id bigint, name text, pick_score numeric, players int)
language sql stable set search_path = ''
as $$
  with mine as (
    select s.game_id from public.player_game_set s where s.profile_id = target
  ),
  my_scores as (
    select k.game_id, k.score from public.skill_scores k
    where k.profile_id = target and k.game_id is not null and k.model_version = 'v1'
  ),
  sizes as (
    select s.profile_id, count(*) as n from public.player_game_set s group by s.profile_id
  ),
  neighbours as (
    select s.profile_id,
           count(*)::numeric / sqrt(greatest((select count(*) from mine), 1) * max(z.n))::numeric as overlap,
           avg(1 - abs(k.score - ms.score) / 1000.0)                           as closeness
    from public.player_game_set s
    join mine m on m.game_id = s.game_id
    join sizes z on z.profile_id = s.profile_id
    left join public.skill_scores k
      on k.profile_id = s.profile_id and k.game_id = s.game_id and k.model_version = 'v1'
    left join my_scores ms on ms.game_id = s.game_id
    where s.profile_id <> target
    group by s.profile_id
  ),
  weights as (
    select profile_id, overlap * coalesce(closeness, 0.75) as sim from neighbours
  ),
  candidates as (
    select s.game_id,
           sum(w.sim * (0.5 + coalesce(k.score, 500) / 2000.0)) as pick,
           count(*) as players
    from public.player_game_set s
    join weights w on w.profile_id = s.profile_id
    left join public.skill_scores k
      on k.profile_id = s.profile_id and k.game_id = s.game_id and k.model_version = 'v1'
    where s.game_id not in (select game_id from mine)
    group by s.game_id
  )
  select c.game_id, g.name, round(c.pick::numeric, 3), c.players::int
  from candidates c join public.games g on g.id = c.game_id
  order by c.pick desc, c.players desc, g.name
  limit least(greatest(lim, 1), 20);
$$;

-- ---------------------------------------------------------------------------
-- 4. Rivals and teammates (active players only, never yourself)
-- ---------------------------------------------------------------------------

-- Rivals: same game, closest per-game score (within 150 points). Without scores:
-- players who picked the same games.
create function public.match_rivals(target uuid, lim int default 12)
returns table (profile_id uuid, game_id bigint, score numeric, my_score numeric, gap numeric, shared_games int)
language sql stable set search_path = ''
as $$
  with my_scores as (
    select k.game_id, k.score from public.skill_scores k
    where k.profile_id = target and k.game_id is not null and k.model_version = 'v1'
  ),
  scored as (
    select k.profile_id, k.game_id, k.score, m.score as my_score, abs(k.score - m.score) as gap,
           row_number() over (partition by k.profile_id order by abs(k.score - m.score), k.game_id) as rn,
           count(*) over (partition by k.profile_id) as shared
    from public.skill_scores k
    join my_scores m on m.game_id = k.game_id
    join public.profiles p on p.id = k.profile_id and p.status = 'active'
    where k.profile_id <> target and k.model_version = 'v1'
  ),
  unscored as (
    select s.profile_id, min(s.game_id) as game_id, count(*) as shared
    from public.player_game_set s
    join public.player_game_set me on me.game_id = s.game_id and me.profile_id = target
    join public.profiles p on p.id = s.profile_id and p.status = 'active'
    where s.profile_id <> target and not exists (select 1 from my_scores)
    group by s.profile_id
  )
  select * from (
    select profile_id, game_id, score, my_score, gap, shared::int as shared_games from scored where rn = 1 and gap <= 150
    union all
    select profile_id, game_id, null, null, null, shared::int from unscored
  ) x
  order by gap nulls last, shared_games desc
  limit least(greatest(lim, 1), 30);
$$;

-- Teammates: same platform, at least one shared game, complementary:
--   fit = 0.5 * shared games (capped at 5) + 0.3 * how much stronger they are where you are weaker
--       + 0.2 if one of you is Skilled and the other Persistent.
create function public.match_teammates(target uuid, lim int default 12)
returns table (profile_id uuid, platform_id text, shared_games int, fit numeric, covers_game bigint)
language sql stable set search_path = ''
as $$
  with my_platforms as (
    select pp.platform_id from public.profile_platforms pp where pp.profile_id = target
  ),
  my_games as (
    select s.game_id from public.player_game_set s where s.profile_id = target
  ),
  my_scores as (
    select k.game_id, k.score from public.skill_scores k
    where k.profile_id = target and k.game_id is not null and k.model_version = 'v1'
  ),
  my_type as (
    select k.player_type from public.skill_scores k
    where k.profile_id = target and k.game_id is null and k.model_version = 'v1'
    limit 1
  ),
  cand as (
    select pp.profile_id, min(pp.platform_id) as platform_id
    from public.profile_platforms pp
    join my_platforms mp on mp.platform_id = pp.platform_id
    join public.profiles p on p.id = pp.profile_id and p.status = 'active'
    where pp.profile_id <> target
    group by pp.profile_id
  ),
  shared as (
    select s.profile_id, count(*) as n
    from public.player_game_set s
    join my_games mg on mg.game_id = s.game_id
    where s.profile_id in (select profile_id from cand)
    group by s.profile_id
  ),
  cover as (
    select k.profile_id,
           avg(greatest(k.score - ms.score, 0)) / 1000.0 as lift,
           (array_agg(k.game_id order by k.score - ms.score desc))[1] as best_game
    from public.skill_scores k
    join my_scores ms on ms.game_id = k.game_id
    where k.model_version = 'v1' and k.profile_id in (select profile_id from cand)
    group by k.profile_id
  ),
  types as (
    select k.profile_id, k.player_type from public.skill_scores k
    where k.game_id is null and k.model_version = 'v1'
  )
  select c.profile_id, c.platform_id, sh.n::int,
         round(100 * (0.5 * least(sh.n, 5) / 5.0
                    + 0.3 * least(coalesce(cv.lift, 0) * 4, 1)
                    + 0.2 * case when t.player_type is not null
                                  and (select player_type from my_type) is not null
                                  and t.player_type <> (select player_type from my_type)
                             then 1 else 0 end), 1) as fit,
         cv.best_game
  from cand c
  join shared sh on sh.profile_id = c.profile_id
  left join cover cv on cv.profile_id = c.profile_id
  left join types t on t.profile_id = c.profile_id
  order by fit desc, sh.n desc
  limit least(greatest(lim, 1), 30);
$$;

-- ---------------------------------------------------------------------------
-- 5. Ask an Expert
-- ---------------------------------------------------------------------------

create table public.expert_questions (
  id          bigint generated always as identity primary key,
  author_id   uuid   not null references public.profiles (id) on delete cascade,
  game_id     bigint not null references public.games (id) on delete cascade,
  body        text   not null check (char_length(body) between 10 and 500),
  status      text   not null default 'visible' check (status in ('visible', 'hidden', 'removed')),
  created_at  timestamptz not null default now()
);
create index expert_questions_game_idx on public.expert_questions (game_id, created_at desc);
create index expert_questions_created_idx on public.expert_questions (created_at desc);

create table public.expert_answers (
  id           bigint generated always as identity primary key,
  question_id  bigint not null references public.expert_questions (id) on delete cascade,
  author_id    uuid   not null references public.profiles (id) on delete cascade,
  body         text   not null check (char_length(body) between 1 and 1000),
  status       text   not null default 'visible' check (status in ('visible', 'hidden', 'removed')),
  created_at   timestamptz not null default now()
);
create index expert_answers_question_idx on public.expert_answers (question_id, created_at);

alter table public.expert_questions enable row level security;
alter table public.expert_answers   enable row level security;

create policy "read" on public.expert_questions for select to authenticated using (
  status = 'visible' or author_id = (select auth.uid()) or (select public.is_admin())
);
create policy "insert own" on public.expert_questions for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_active()) and status = 'visible');
create policy "delete own" on public.expert_questions for delete to authenticated
  using (author_id = (select auth.uid()));

create policy "read" on public.expert_answers for select to authenticated using (
  status = 'visible' or author_id = (select auth.uid()) or (select public.is_admin())
);
create policy "insert own" on public.expert_answers for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_active()) and status = 'visible');
create policy "delete own" on public.expert_answers for delete to authenticated
  using (author_id = (select auth.uid()));

-- Players never change status; admins hide content through /control.
revoke update on public.expert_questions from anon, authenticated;
revoke update on public.expert_answers from anon, authenticated;

-- Experts for a game: PRO tag (blue check), or the top 3 / top 10 % skill score in that game.
create function public.game_experts(g bigint)
returns table (profile_id uuid, reason text, score numeric)
language sql stable set search_path = ''
as $$
  with ranked as (
    select k.profile_id, k.score, k.percentile,
           rank() over (order by k.score desc) as r
    from public.skill_scores k
    where k.game_id = g and k.model_version = 'v1'
  )
  select p.id,
         case when p.is_verified then 'pro' else 'top' end,
         r.score
  from public.profiles p
  left join ranked r on r.profile_id = p.id
  where p.status = 'active'
    and (p.is_verified or r.r <= 3 or r.percentile >= 90);
$$;
