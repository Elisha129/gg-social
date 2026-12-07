export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  steam_id64: string | null;
  created_at: string;
};

export type ProfileLite = Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;

export type Game = { id: number; name: string; slug: string; steam_appid: number | null };
export type Platform = { id: string; name: string; sort: number };

export type FeedPost = {
  id: number;
  author_id: string;
  body: string;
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
