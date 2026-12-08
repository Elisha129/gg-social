import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PROFILE_LITE } from "@/lib/data";
import { getStoriesOf, getStoryTray } from "@/lib/stories";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { StoryViewer } from "./StoryViewer";

export const metadata: Metadata = { title: "Story" };

/** Full-screen story viewer for one player; moves on to the next ring in the tray. */
export default async function StoryPage({ params }: PageProps<"/stories/[username]">) {
  const { username } = await params;
  const me = await getUserId();
  if (!me) redirect(`/login?next=/stories/${encodeURIComponent(username)}`);
  const supabase = await createClient();

  const { data: author } = await supabase.from("profiles").select(PROFILE_LITE).eq("username", username.toLowerCase()).maybeSingle<ProfileLite>();
  const stories = author ? await getStoriesOf(supabase, author.id, me) : [];

  if (!author || stories.length === 0) {
    return (
      <div data-fullscreen className="fixed inset-0 z-50 grid place-items-center bg-void px-6 text-center">
        <div>
          <p className="type-title text-5xl">No live story.</p>
          <p className="mt-2 text-muted">Stories disappear after 24 hours.</p>
          <Link href="/feed" className="btn-ghost mt-6">
            Back to feed
          </Link>
        </div>
      </div>
    );
  }

  // Neighbours in the tray: yours, then the people you follow.
  const tray = await getStoryTray(supabase, me);
  const mineName = tray.mine?.count ? await myUsername(supabase, me) : null;
  const order = [mineName, ...tray.people.map((p) => p.profile.username)].filter((u): u is string => Boolean(u));
  const i = order.indexOf(author.username);
  const next = i >= 0 ? order[i + 1] : order.find((u) => u !== author.username);
  const prev = i > 0 ? order[i - 1] : undefined;

  return (
    <StoryViewer
      key={author.id}
      author={author}
      stories={stories}
      isMine={author.id === me}
      nextHref={next ? `/stories/${next}` : null}
      prevHref={prev ? `/stories/${prev}` : null}
    />
  );
}

async function myUsername(supabase: Awaited<ReturnType<typeof createClient>>, me: string) {
  const { data } = await supabase.from("profiles").select("username").eq("id", me).maybeSingle();
  return (data?.username as string | undefined) ?? null;
}
