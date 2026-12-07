import Link from "next/link";
import { signOut } from "@/app/actions";
import { createClient, getUserId } from "@/lib/supabase/server";
import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";

export async function Header() {
  const userId = await getUserId();
  let username: string | null = null;
  if (userId) {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("username").eq("id", userId).single();
    username = data?.username ?? null;
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-void/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4">
        <Link href={userId ? "/feed" : "/"} className="shrink-0" aria-label="GG home">
          <Logo className="h-8 w-auto" />
        </Link>
        {userId ? (
          <>
            <NavLinks username={username} />
            <form action={signOut} className="ms-auto">
              <button className="btn-ghost btn-sm" type="submit">
                Sign out
              </button>
            </form>
          </>
        ) : (
          <nav className="ms-auto flex gap-2">
            <Link href="/login" className="btn-ghost btn-sm">
              Log in
            </Link>
            <Link href="/signup" className="btn-primary btn-sm">
              Sign up
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
