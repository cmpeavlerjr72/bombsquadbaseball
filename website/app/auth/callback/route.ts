import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Supabase redirects here from confirmation and password-reset emails with a
 * one-time `code`. Exchanging it establishes the session cookie; without this
 * step a confirmed user would land back on the login screen.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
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
