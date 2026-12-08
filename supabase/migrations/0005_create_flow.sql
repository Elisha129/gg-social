-- ---------------------------------------------------------------------------
-- 0005 · Create flow (W1): POST's with an image, GP upload, stories.
--
-- Already in place from 0002 (not repeated here):
--   * posts.kind / media_url / media_type / thumbnail_url / duration_s / expires_at
--   * posts_content_check (GP needs a video, story needs media, POST needs text)
--   * posts_gp_length_check (GP: 0 < duration_s <= 60)
--   * posts_defaults trigger (story expires_at = now() + 24 hours)
--   * public "media" bucket (50 MB, video + image types) with per-player folder policies
--   * post_views (who saw what), used here for the story "seen" ring
--
-- This migration hardens what players can insert from the app.
-- ---------------------------------------------------------------------------

-- Story videos follow the same 60 second cap as GP's.
-- NOT VALID: checked for every new row, existing rows are left alone.
alter table public.posts add constraint posts_story_length_check
  check (kind <> 'story' or coalesce(media_type, '') <> 'video' or (duration_s > 0 and duration_s <= 60))
  not valid;

-- Media on content written by a player must live in that player's own folder of
-- the "media" bucket. Stops pointing a post at someone else's file or at any
-- outside URL. Rows written without a player session (migrations, seeds,
-- service role) are not checked.
create function public.posts_media_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  uid uuid := auth.uid();
  prefix text;
begin
  if uid is null then
    return new;
  end if;
  prefix := '/storage/v1/object/public/media/' || uid::text || '/';
  if new.media_url is not null
     and (strpos(new.media_url, prefix) = 0 or strpos(new.media_url, '..') > 0 or new.media_url !~ '^https?://') then
    raise exception 'media must be uploaded by the author' using errcode = '23514';
  end if;
  if new.thumbnail_url is not null
     and (strpos(new.thumbnail_url, prefix) = 0 or strpos(new.thumbnail_url, '..') > 0 or new.thumbnail_url !~ '^https?://') then
    raise exception 'thumbnail must be uploaded by the author' using errcode = '23514';
  end if;
  -- POST's carry images only; videos are GP's or stories.
  if new.kind = 'post' and new.media_type = 'video' then
    raise exception 'posts carry images only' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger posts_media_guard before insert on public.posts
  for each row execute function public.posts_media_guard();

-- Stories tray: live stories per author, newest first.
create index if not exists posts_story_live_idx
  on public.posts (author_id, expires_at desc)
  where kind = 'story' and status = 'visible';

-- Seen state for the viewer: "which of these did I watch".
create index if not exists post_views_profile_idx on public.post_views (profile_id, post_id);
