import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";

/**
 * §1 Secure logout. POST-only on purpose: a GET sign-out can be triggered by
 * any image tag or link prefetch on another site, logging people out at random.
 *
 * Uses `publicEnv.siteUrl` for the same reason as the callback route: behind
 * Render's proxy `request.nextUrl.origin` is the internal `localhost:10000`.
 */
export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(`${publicEnv.siteUrl}/login`, { status: 303 });
}
