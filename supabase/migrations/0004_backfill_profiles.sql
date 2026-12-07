-- Players who signed up before the schema existed have no profile, so they
-- cannot post. Give each of them one, the same way the signup trigger does.
do $$
declare
  u record;
  base text;
  uname text;
begin
  for u in select * from auth.users au where not exists (select 1 from public.profiles p where p.id = au.id) loop
    base := lower(regexp_replace(
              coalesce(u.raw_user_meta_data ->> 'username', split_part(u.email, '@', 1)),
              '[^a-zA-Z0-9_]', '', 'g'));
    if char_length(base) < 3 then base := 'player' || base; end if;
    uname := left(base, 20);
    while exists (select 1 from public.profiles where username = uname) loop
      uname := left(base, 15) || floor(random() * 90000 + 10000)::text;
    end loop;
    insert into public.profiles (id, username, display_name)
    values (u.id, uname, left(coalesce(nullif(u.raw_user_meta_data ->> 'display_name', ''), uname), 40));
  end loop;
end;
$$;
