import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PROFILE_LITE, STATUS_REASON, statusReason } from "@/lib/data";
import type { CreateKind } from "@/lib/media";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { CreateForm } from "./CreateForm";
import { PageTitle } from "@/components/PageTitle";

export const metadata: Metadata = { title: "Create" };

const KINDS: CreateKind[] = ["post", "gp", "story"];

/** One place to create: POST (text + optional image), GP (clip up to 60 s) or Story (24 h). */
export default async function CreatePage({ searchParams }: PageProps<"/create">) {
  const sp = await searchParams;
  const type = KINDS.includes(sp.type as CreateKind) ? (sp.type as CreateKind) : "post";
  const me = await getUserId();
  if (!me) redirect(`/login?next=/create?type=${type}`);
  const supabase = await createClient();
  const [{ data: games }, { data: mine }] = await Promise.all([
    supabase.from("games").select("id, name").order("name"),
    supabase.from("profiles").select(`${PROFILE_LITE}, status, ${STATUS_REASON}`).eq("id", me).maybeSingle(),
  ]);
  const blocked = mine && mine.status !== "active";

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle eyebrow="Create" accent="it.">
        Drop
      </PageTitle>
      <div className="mt-5 sm:mt-8">
        {blocked ? (
          <div className="glass space-y-2 rounded-[22px] p-5" role="status">
            <p className="eyebrow text-cyan">{mine.status === "banned" ? "Account banned" : "Account suspended"}</p>
            <p className="text-sm">
              You cannot post right now{statusReason(mine) ? ` · Reason: ${statusReason(mine)}` : ""}.
            </p>
            <Link href="/feed" className="btn-ghost mt-2 min-h-10 px-5 text-xs">
              Back to feed
            </Link>
          </div>
        ) : (
          <CreateForm key={type} initialKind={type} userId={me} me={(mine as ProfileLite | null) ?? null} games={games ?? []} />
        )}
      </div>
    </div>
  );
}
