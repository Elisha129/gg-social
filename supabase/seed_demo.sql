-- GG demo data: ~30 fake players, 12 games, achievements with rarity, a few Ask an Expert threads.
-- For a class demo without Steam. NOT for production data.
--
-- Run after all migrations (Supabase: SQL Editor > New query > paste > Run, or psql -f).
-- Safe to re-run: it removes the previous demo data first.
-- To remove it for good, run only the "0. Clean up" block.
--
-- Everything fake is easy to find:
--   players: e-mail ends with @demo.gg.invalid, ids 00000000-0000-4000-8000-0000000000NN
--   library rows: player_games.source = 'demo'
--   achievements: api_name starts with DEMO_
-- Generated with a fixed random seed, so every run gives the same numbers.

begin;

-- ---------------------------------------------------------------------------
-- 0. Clean up an earlier demo (cascades to profiles, libraries, scores, questions)
-- ---------------------------------------------------------------------------
delete from auth.users where email like '%@demo.gg.invalid';
delete from public.game_achievements where api_name like 'DEMO\_%';

do $$ begin perform setseed(0.42); end $$;

-- ---------------------------------------------------------------------------
-- 1. Players (the signup trigger creates their profiles)
-- ---------------------------------------------------------------------------
create temp table demo_names (n int, username text, display_name text, bio text) on commit drop;
insert into demo_names values
  (1,  'nova_strike',   'Nova Strike',   'Entry fragger. Coffee first.'),
  (2,  'pixelmonk',     'Pixel Monk',    '100% or nothing.'),
  (3,  'rook_runner',   'Rook Runner',   'Speedruns on weekends.'),
  (4,  'lunar_lynx',    'Lunar Lynx',    'Night shift gamer.'),
  (5,  'ghostbyte',     'Ghostbyte',     'Silent but deadly.'),
  (6,  'echo_valk',     'Echo Valk',     'Support main, team first.'),
  (7,  'kairo',         'Kairo',         'Souls veteran.'),
  (8,  'mira_bolt',     'Mira Bolt',     'Rocket League all day.'),
  (9,  'tempest_tal',   'Tempest Tal',   'Ex semi pro. Now I coach.'),
  (10, 'ashen_fox',     'Ashen Fox',     'Hollow Knight lore nerd.'),
  (11, 'byte_bandit',   'Byte Bandit',   'Farming sims are a sport.'),
  (12, 'sable_queen',   'Sable Queen',   'Clutch or kick.'),
  (13, 'orbit_ollie',   'Orbit Ollie',   'Achievement hunter.'),
  (14, 'quill_shot',    'Quill Shot',    'AWP only.'),
  (15, 'dune_drifter',  'Dune Drifter',  'Chill co-op enjoyer.'),
  (16, 'frost_fang',    'Frost Fang',    'Ranked grinder.'),
  (17, 'vera_vortex',   'Vera Vortex',   'Streaming most nights.'),
  (18, 'pebble_pal',    'Pebble Pal',    'Cozy games, hard achievements.'),
  (19, 'iron_lotus',    'Iron Lotus',    'Party leader.'),
  (20, 'neon_nomad',    'Neon Nomad',    'Night City resident.'),
  (21, 'crow_cipher',   'Crow Cipher',   'Puzzle brain.'),
  (22, 'jade_jinx',     'Jade Jinx',     'Platformer purist.'),
  (23, 'storm_sprout',  'Storm Sprout',  'New to PC, learning fast.'),
  (24, 'atlas_ace',     'Atlas Ace',     'Strategy and patience.'),
  (25, 'blaze_bishop',  'Blaze Bishop',  'Dive tank.'),
  (26, 'cinder_cat',    'Cinder Cat',    'Clips or it did not happen.'),
  (27, 'halo_hex',      'Halo Hex',      'Hours > talent. For now.'),
  (28, 'mossy_mage',    'Mossy Mage',    'Terraria builder.'),
  (29, 'zephyr_zed',    'Zephyr Zed',    'Fast hands, short sessions.'),
  (30, 'tundra_tess',   'Tundra Tess',   'Helldivers for democracy.');

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000',
       ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       'authenticated', 'authenticated',
       username || '@demo.gg.invalid',
       '',                                   -- no password: demo players cannot sign in
       now(),
       '{"provider": "email", "providers": ["email"]}'::jsonb,
       jsonb_build_object('username', username, 'display_name', display_name),
       now() - make_interval(days => 40 - n),
       now()
from demo_names;

update public.profiles p
   set bio = d.bio,
       is_verified = d.n in (9, 17),       -- two PRO tags for the Ask an Expert demo
       verified_at = case when d.n in (9, 17) then now() end
  from demo_names d
 where p.id = ('00000000-0000-4000-8000-' || lpad(d.n::text, 12, '0'))::uuid;

-- Hidden traits that drive the fake data: skill (achievement quality) and grind (hours).
create temp table demo_players on commit drop as
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid as id, n,
         random() as skill, random() as grind
  from demo_names order by n;

-- ---------------------------------------------------------------------------
-- 2. Games and achievements (12 games from the starter list, 12 achievements each)
-- ---------------------------------------------------------------------------
create temp table demo_games on commit drop as
  select g.id as game_id, g.slug from public.games g
  where g.slug in ('counter-strike-2', 'dota-2', 'apex-legends', 'rocket-league', 'elden-ring',
                   'baldurs-gate-3', 'cyberpunk-2077', 'stardew-valley', 'terraria',
                   'hollow-knight', 'celeste', 'helldivers-2')
  order by g.id;

create temp table demo_ach (i int, label text, pct numeric) on commit drop;
insert into demo_ach values
  (1, 'First Steps', 92), (2, 'Warmed Up', 78), (3, 'Regular', 64), (4, 'Getting Good', 51),
  (5, 'Veteran', 40), (6, 'Sharp', 30), (7, 'Specialist', 21), (8, 'Elite', 14),
  (9, 'Master', 8.5), (10, 'Grandmaster', 4.2), (11, 'Mythic', 1.9), (12, 'Flawless', 0.6);

insert into public.game_achievements (game_id, api_name, display_name, global_percent)
select g.game_id, 'DEMO_' || lpad(a.i::text, 2, '0'), a.label,
       round(least(a.pct * (0.8 + random()::numeric * 0.4), 99.9), 3)
from demo_games g cross join demo_ach a;

-- ---------------------------------------------------------------------------
-- 3. Libraries: 3 to 7 games each, hours driven by grind
-- ---------------------------------------------------------------------------
insert into public.player_games (profile_id, game_id, source, playtime_minutes, last_played_at)
select p.id, g.game_id, 'demo',
       (60 * (4 + p.grind * 500 * (0.4 + random())))::int,
       now() - make_interval(days => (random() * 30)::int)
from demo_players p
cross join lateral (
  select dg.game_id from demo_games dg
  order by md5(dg.game_id::text || p.id::text)
  limit 3 + (p.n % 5)
) g;

-- Achievements: skill lifts the chance of rare unlocks a lot, hours lift coverage a little.
insert into public.player_achievements (profile_id, game_id, api_name, unlocked_at)
select pg.profile_id, ga.game_id, ga.api_name, now() - make_interval(days => (random() * 300)::int)
from public.player_games pg
join demo_players p on p.id = pg.profile_id
join public.game_achievements ga on ga.game_id = pg.game_id and ga.api_name like 'DEMO\_%'
where pg.source = 'demo'
  and random() < power(ga.global_percent / 100.0, 1.6 - 1.3 * p.skill)
                 * (0.55 + 0.45 * least(pg.playtime_minutes / 18000.0, 1));

-- Rotation shelf, main game, platforms (for teammates).
insert into public.profile_games (profile_id, game_id)
select profile_id, game_id from public.player_games where source = 'demo'
on conflict do nothing;

insert into public.profile_favorite_games (profile_id, game_id, position)
select distinct on (profile_id) profile_id, game_id, 0
from public.player_games where source = 'demo'
order by profile_id, playtime_minutes desc
on conflict do nothing;

insert into public.profile_platforms (profile_id, platform_id, handle)
select id, 'steam', null from demo_players
union all
select id, (array['playstation', 'xbox', 'nintendo', 'epic'])[1 + (n % 4)], null from demo_players where n % 3 <> 0
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 4. Skill scores
-- ---------------------------------------------------------------------------
do $$ begin perform public.refresh_skill_scores(); end $$;

-- ---------------------------------------------------------------------------
-- 5. Ask an Expert threads: asked by a player of the game, answered by the game's
--    top two players and one other player.
-- ---------------------------------------------------------------------------
create temp table demo_q (k int, slug text, body text) on commit drop;
insert into demo_q values
  (1, 'elden-ring',       'Best way to learn parries without losing my mind? Malenia keeps destroying me.'),
  (2, 'counter-strike-2', 'How do you practise spray control in under 20 minutes a day?'),
  (3, 'hollow-knight',    'Is Path of Pain worth it for the achievement, or should I skip it?'),
  (4, 'stardew-valley',   'Fastest route to the Golden Clock in year two?'),
  (5, 'rocket-league',    'Stuck in Diamond 2. What should I drill: aerials or recoveries?'),
  (6, 'celeste',          'Any tips for the Farewell chapter wavedashes?');

create temp table demo_qid (k int, id bigint, game_id bigint) on commit drop;
with ins as (
  insert into public.expert_questions (author_id, game_id, body, created_at)
  select (select pg.profile_id from public.player_games pg
           where pg.game_id = g.id and pg.source = 'demo'
           order by md5(pg.profile_id::text || q.k::text) limit 1),
         g.id, q.body, now() - make_interval(hours => q.k * 7)
  from demo_q q join public.games g on g.slug = q.slug
  returning id, game_id, body
)
insert into demo_qid select q.k, ins.id, ins.game_id from ins join demo_q q on q.body = ins.body;

insert into public.expert_answers (question_id, author_id, body, created_at)
select d.id, s.profile_id,
       (array['Drill it in short sessions and review your deaths. Consistency beats marathons.',
              'Pick one thing per session. I went from stuck to steady once I stopped autopiloting.',
              'Watch a pro run once, then copy only the first minute until it is clean.'])[s.r],
       now() - make_interval(hours => d.k * 7 - s.r)
from demo_qid d
cross join lateral (
  select k.profile_id, row_number() over (order by k.score desc)::int as r
  from public.skill_scores k
  where k.game_id = d.game_id and k.model_version = 'v1'
    and k.profile_id <> (select author_id from public.expert_questions where id = d.id)
  order by k.score desc limit 2
) s;

insert into public.expert_answers (question_id, author_id, body, created_at)
select d.id, s.profile_id, 'Same problem here, following this one.', now() - make_interval(hours => d.k * 6)
from demo_qid d
cross join lateral (
  select k.profile_id from public.skill_scores k
  where k.game_id = d.game_id and k.model_version = 'v1'
    and k.profile_id <> (select author_id from public.expert_questions where id = d.id)
  order by k.score asc limit 1
) s;

commit;
