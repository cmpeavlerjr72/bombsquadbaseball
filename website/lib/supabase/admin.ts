import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Service-role Supabase client. BYPASSES Row-Level Security entirely.
 *
 * Use it only where there is no signed-in user to act as, and where the caller
 * has already established what is allowed:
 *
 *   - the Stripe webhook (Stripe is the caller, not a person)
 *   - sending internal messages to recipients the sender cannot read
 *   - the iCal feed, which authenticates by secret token rather than session
 *   - admin actions that legitimately touch other people's rows
 *
 * Every call site must do its own authorization check first. The `server-only`
 * import above makes it a build error to pull this into a Client Component.
 */
export function createAdminClient() {
  const { supabaseServiceRoleKey } = serverEnv();

  return createSupabaseClient<Database>(
    publicEnv.supabaseUrl,
    supabaseServiceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
