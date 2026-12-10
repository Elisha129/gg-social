export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  steam_id64: string | null;
  is_verified: boolean;
  username_changes: number;
  username_changed_at: string;
  gp_feed_mode: "my_games" | "picked" | "all";
  status: "active" | "suspended" | "banned";
  on_air_url?: string | null;
  on_air_title?: string | null;
  on_air_since?: string | null;
  created_at: string;
};

export type ProfileLite = Pick<Profile, "id" | "username" | "display_name" | "avatar_url" | "is_verified">;

export type Game = { id: number; name: string; slug: string; steam_appid: number | null; cover_url?: string | null; platforms?: string[] };
export type Platform = { id: string; name: string; sort: number };

export type ContentKind = "post" | "gp" | "story";

export type FeedPost = {
  id: number;
  author_id: string;
  kind: ContentKind;
  body: string;
  media_url: string | null;
  media_type: "image" | "video" | null;
  thumbnail_url: string | null;
  expires_at: string | null;
  status: "visible" | "hidden" | "removed";
  view_count: number;
  duration_s: number | null;
  game_id: number | null;
  created_at: string;
  like_count: number;
  comment_count: number;
};

/** A post with everything the card needs. */
export type PostView = FeedPost & {
  author: ProfileLite | null;
  game: Pick<Game, "id" | "name"> | null;
  liked_by_me: boolean;
};

export type CommentView = {
  id: number;
  post_id: number;
  author_id: string;
  body: string;
  created_at: string;
  author: ProfileLite | null;
};
