import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";

/**
 * PROXY — runs before every matched request.
 *
 * Two jobs:
 *   1. Refresh the Supabase auth session so a signed-in user's cookie never
 *      expires mid-visit. Server Components cannot write cookies, so this is
 *      the only place the refreshed token can be persisted.
 *   2. Bounce signed-out visitors away from portal routes before any page
 *      renders, and send signed-in users past the auth screens.
 *
 * Note: in Next.js 16 this file replaces `middleware.ts` and the exported
 * function must be named `proxy`. It runs on the Node.js runtime.
 *
 * This is a convenience gate, not the security boundary — Row-Level Security
 * in Postgres is what actually protects the data.
 */

/** Routes an anonymous visitor may reach. Everything else needs a session. */
const PUBLIC_ROUTES = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/check-email",
  "/sponsors",
  "/media",
];

/** Auth screens a signed-in user should not sit on. */
const AUTH_ROUTES = ["/login", "/register", "/forgot-password"];

function isPublic(pathname: string): boolean {
  if (PUBLIC_ROUTES.includes(pathname)) return true;
  // Public sub-pages: /media/<album>, plus the auth callback and API routes,
  // which authenticate themselves (Stripe signature, calendar token).
  return (
    pathname.startsWith("/media/") ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/api/")
  );
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Read through the validated accessors, not process.env directly. A missing
  // value here used to be passed straight to Supabase as `undefined`, which
  // failed with its generic "URL and Key are required" error and no hint about
  // WHICH variable was missing or where to set it. publicEnv names it.
  //
  // Note these are inlined at BUILD time: if they were absent when the app was
  // built, setting them afterwards and restarting changes nothing — the
  // deployment has to be rebuilt.
  const supabase = createServerClient(
    publicEnv.supabaseUrl,
    publicEnv.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // Supabase asks us to mark these responses uncacheable. Skipping
          // this risks a CDN serving one family's session to another.
          for (const [key, value] of Object.entries(headers ?? {})) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  if (!user && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (user && AUTH_ROUTES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Everything except static assets and image files. Without this the proxy
     * would run on every CSS and JS request and the redirect above would break
     * the page it is trying to protect.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
