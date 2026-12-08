-- GG W2: drops and cosmetics, G TOKEN change rules, onboarding.
-- Run after 0005 (Supabase: SQL Editor > New query > paste > Run). Safe to run once.
--
--   1. G TOKEN: the first change opens 3 months after sign-up, then every 2 years.
--   2. Drops: catalogue completed, old gg backfilled into the ledger, helpers.
--   3. Onboarding: shown once after the first sign-up.

-- ---------------------------------------------------------------------------
-- 1. G TOKEN (username) change rules
-- 0002 measured the first change from username_changed_at, which is the time
-- 0002 ran for players who joined before it. The rule is "3 months after
-- sign-up", so the first change now counts from created_at.
-- The trigger profiles_username_guard (0002) calls this function, so the rule
-- is enforced in the database for every update, whatever the client sends.
-- ---------------------------------------------------------------------------

create or replace function public.username_next_change(p public.profiles)
returns timestamptz language sql stable set search_path = '' as $$
  select case
           when p.username_changes = 0 then p.created_at + interval '3 months'
           else p.username_changed_at + interval '2 years'
         end;
$$;

-- The bookkeeping columns are written by the trigger only.
revoke update (username_changes, username_changed_at) on public.profiles from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Drops and cosmetics
-- ---------------------------------------------------------------------------

-- One name per slot, so the catalogue can be re-seeded safely.
alter table public.cosmetics add constraint cosmetics_slot_name_key unique (slot, name);

-- More items, so each slot has enough Common ones (80% of drops) and every slot
-- has a Legendary. Assets are read by src/components/Cosmetics.tsx (SVG / CSS, no images).
insert into public.cosmetics (slot, name, rarity_id, asset) values
  ('frame', 'Steel Ring', 'common', '{"color": "#A7A1C7"}'),
  ('frame', 'Holo Halo', 'legendary', '{"holo": true, "animated": true}'),
  ('background', 'Deep Void', 'common', '{"from": "#08070F", "to": "#221C3D"}'),
  ('background', 'Holo Foil', 'legendary', '{"pattern": "holo"}'),
  ('name_color', 'Steel', 'common', '{"color": "#C9C4E8"}'),
  ('name_color', 'Violet Haze', 'epic', '{"color": "#B07BFF"}'),
  ('name_color', 'Holo', 'legendary', '{"holo": true}'),
  ('badge', 'Well Played', 'common', '{"glyph": "wp"}'),
  ('badge', 'Crown', 'legendary', '{"glyph": "crown"}'),
  ('effect', 'Soft Glow', 'common', '{"effect": "glow"}'),
  ('effect', 'Grid Pulse', 'common', '{"effect": "grid-pulse"}')
on conflict (slot, name) do nothing;

-- Mark every new drop as seen in one call (after the reveal).
create function public.mark_drops_seen()
returns void language sql security invoker set search_path = '' as $$
  update public.player_cosmetics set seen = true
  where profile_id = (select auth.uid()) and not seen;
$$;
grant execute on function public.mark_drops_seen() to authenticated;

-- gg given before 0002 never reached the ledger. Count each of them once now
-- (self-gg excluded, same rules as drop_on_gg) and roll the drops they earned.
-- On a fresh database this does nothing.
do $$
declare
  per int := (select gg_per_drop from public.drop_settings);
  r record;
begin
  insert into public.gg_ledger (post_id, liker_id, receiver_id, counted_at)
  select l.post_id, l.profile_id, p.author_id, l.created_at
  from public.post_likes l
  join public.posts p on p.id = l.post_id
  where l.profile_id <> p.author_id
  on conflict do nothing;

  for r in
    select pr.id, pr.gg_earned as old_total, count(g.post_id)::int as new_total
    from public.profiles pr
    join public.gg_ledger g on g.receiver_id = pr.id
    group by pr.id, pr.gg_earned
    having count(g.post_id) > pr.gg_earned
  loop
    update public.profiles set gg_earned = r.new_total where id = r.id;
    for i in 1 .. (r.new_total / per - r.old_total / per) loop
      perform public.roll_drop(r.id, null);
    end loop;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Onboarding (pick platforms and games, follow suggested players)
-- Shown once: null = not done yet. Players who joined before this are done.
-- ---------------------------------------------------------------------------

alter table public.profiles add column onboarded_at timestamptz;
update public.profiles set onboarded_at = created_at where onboarded_at is null;

-- Finish or skip. Only sets the date once; players cannot clear it.
create function public.complete_onboarding()
returns void language sql security definer set search_path = '' as $$
  update public.profiles set onboarded_at = now()
  where id = (select auth.uid()) and onboarded_at is null;
$$;
revoke execute on function public.complete_onboarding() from public, anon;
grant execute on function public.complete_onboarding() to authenticated;
