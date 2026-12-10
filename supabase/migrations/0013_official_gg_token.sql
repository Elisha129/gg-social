-- 0013: the official GG account.
-- Its G TOKEN is "gg": two letters, below the 3-character minimum for players.
-- "gg" is already in reserved_tokens, so no player can claim it; only the official
-- account (set up by an admin in the SQL Editor) holds it.
alter table public.profiles drop constraint profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (username ~ '^[a-z0-9_]{3,20}$' or username = 'gg');
