import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/** Landing point for the "confirm your email" and "reset your password" links. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // Same host the link was opened on (cookies are per host); nextUrl.origin can be the bind address.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const origin = host ? `${proto}://${host}` : request.nextUrl.origin;
  const next = safeNextPath(searchParams.get("next"));
  const supabase = await createClient();

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("missing code") };

  // Supabase marks the email confirmed before it sends the player here. The code
  // exchange only fails when the link is opened in another browser or app (no
  // saved verifier), so the player just needs to log in.
  // A password reset link that fails (expired, other device) goes back to "send a new link".
  const recovery = type === "recovery" || next.startsWith("/auth/new-password");
  if (error) return NextResponse.redirect(new URL(recovery ? "/login/forgot?expired=1" : "/login?confirmed=1", origin));
  return NextResponse.redirect(new URL(next, origin));
}
