import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";

/**
 * Supabase redirects here from confirmation and password-reset emails with a
 * one-time `code`. Exchanging it establishes the session cookie; without this
 * step a confirmed user would land back on the login screen.
 *
 * Redirects are built from `publicEnv.siteUrl`, NOT `request.nextUrl.origin`.
 * Behind Render's proxy the app sees its own internal bind address, so `origin`
 * here is `https://localhost:10000` — every redirect out of this route sent the
 * browser to a dead address, which silently broke both email confirmation and
 * password reset in production while working perfectly in local dev.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = publicEnv.siteUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";
  const errorDescription = searchParams.get("error_description");

  if (errorDescription) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(errorDescription)}`,
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("That link is missing its confirmation code.")}`,
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        "That link has expired or was already used. Request a new one.",
      )}`,
    );
  }

  // Only allow relative redirects — an attacker-supplied absolute `next` would
  // turn our confirmation link into an open redirect.
  const destination = next.startsWith("/") ? next : "/dashboard";
  return NextResponse.redirect(`${origin}${destination}`);
}
