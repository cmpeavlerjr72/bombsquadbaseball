import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Supabase client for Server Components, Server Actions, and Route Handlers.
 *
 * Requests made through this client carry the signed-in user's session, so
 * Row-Level Security applies. That is the point: server code gets exactly the
 * same visibility the user has, and no more.
 *
 * `cookies()` is async in Next.js 16, so this function is too — always await it.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    publicEnv.supabaseUrl,
    publicEnv.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components cannot set cookies. That is fine — proxy.ts
            // refreshes the session on every request, so the write here is
            // only ever a redundant refresh.
          }
        },
      },
    },
  );
}
