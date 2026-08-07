import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Supabase client for Client Components.
 *
 * Only used where the browser genuinely needs to talk to Supabase directly —
 * file uploads to Storage and realtime subscriptions. Ordinary reads and
 * writes go through Server Components and Server Actions instead, which keeps
 * data-fetching logic on the server and out of the bundle.
 */
export function createClient() {
  return createBrowserClient<Database>(
    publicEnv.supabaseUrl,
    publicEnv.supabaseAnonKey,
  );
}
