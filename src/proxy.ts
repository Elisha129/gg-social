import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";

// Pages a logged-out visitor can open. Legal pages and the help center must stay public
// (app stores and the privacy law expect them reachable without an account).
// /api/cron checks its own secret (CRON_SECRET) and answers 404 to everyone else.
const PUBLIC_PATHS = ["/", "/login", "/signup", "/auth", "/privacy", "/terms", "/help", "/guidelines", "/api/cron"];

export async function proxy(request: NextRequest) {
  if (!isSupabaseConfigured) return NextResponse.next();

  // The path, for server components that need it (the blocked screen lets /guidelines through).
  const path = request.nextUrl.pathname;
  const next = () => {
    const forwarded = new Headers(request.headers);
    forwarded.set("x-gg-path", path);
    return NextResponse.next({ request: { headers: forwarded } });
  };

  let response = next();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = next();
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Refreshes the session cookie when needed.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  // /control is a 404 for anyone who is not a signed-in admin, logged-out visitors included (S-12).
  if (!signedIn && (path === "/control" || path.startsWith("/control/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/_gg-not-found";
    return NextResponse.rewrite(url);
  }

  if (!signedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
