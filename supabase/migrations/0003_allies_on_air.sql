-- GG: Allies (two-way bond that needs a yes) and ON AIR (live stream link on the profile).

-- ---------------------------------------------------------------------------
-- Allies
-- Follow is one-way and instant. Ally is a request: the other player accepts.
-- ---------------------------------------------------------------------------
create table public.allies (
  requester_id  uuid not null references public.profiles (id) on delete cascade,
  addressee_id  uuid not null references public.profiles (id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at    timestamptz not null default now(),
  accepted_at   timestamptz,
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
-- One bond per pair, whoever asked first.
create unique index allies_one_per_pair on public.allies
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index allies_addressee_idx on public.allies (addressee_id, status);

alter table public.allies enable row level security;
create policy "read accepted or own" on public.allies for select to authenticated
  using (status = 'accepted' or (select auth.uid()) in (requester_id, addressee_id));
create policy "ask" on public.allies for insert to authenticated
  with check (requester_id = (select auth.uid()) and status = 'pending' and (select public.is_active()));
create policy "accept" on public.allies for update to authenticated
  using (addressee_id = (select auth.uid()) and status = 'pending')
  with check (addressee_id = (select auth.uid()) and status = 'accepted');
create policy "cancel decline or remove" on public.allies for delete to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

-- Only the status can change, and accepting stamps the time.
revoke update on public.allies from anon, authenticated;
grant update (status) on public.allies to authenticated;

create function public.allies_stamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'accepted' and old.status <> 'accepted' then new.accepted_at := now(); end if;
  return new;
end;
$$;
create trigger allies_stamp before update on public.allies
  for each row execute function public.allies_stamp();

-- ---------------------------------------------------------------------------
-- ON AIR
-- A player links a Twitch, YouTube or Kick stream and goes ON AIR.
-- After 12 hours without a refresh the app treats them as off air.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column on_air_url   text check (on_air_url ~ '^https://([a-z0-9-]+\.)?(twitch\.tv|youtube\.com|youtu\.be|kick\.com)/'),
  add column on_air_title text check (char_length(on_air_title) <= 80),
  add column on_air_since timestamptz;

create index profiles_on_air_idx on public.profiles (on_air_since desc) where on_air_since is not null;

grant update (on_air_url, on_air_title, on_air_since) on public.profiles to authenticated;
