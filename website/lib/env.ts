/**
 * ENV — one validated place to read environment variables.
 *
 * Never read `process.env` directly elsewhere: a typo there fails silently at
 * runtime, whereas a missing key here fails loudly and early with a message
 * that names the variable and where to find it.
 *
 * See `.env.example` for the full list and where each value comes from.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    const isPublic = name.startsWith("NEXT_PUBLIC_");
    throw new Error(
      `Missing required environment variable ${name}.\n` +
        `  Local:  copy .env.example to .env.local and fill it in.\n` +
        `  Render: add it under the service's Environment tab.` +
        (isPublic
          ? `\n  NOTE: NEXT_PUBLIC_* values are compiled in at BUILD time. ` +
            `Adding this variable and restarting will NOT fix it — you must ` +
            `trigger a new build (Manual Deploy → Clear build cache & deploy).`
          : ""),
    );
  }
  return value;
}

function optional(value: string | undefined, fallback = ""): string {
  return value ?? fallback;
}

/**
 * Public values — safe to reference from Client Components.
 *
 * These are getters rather than a plain object so a missing variable throws
 * where it is USED, not when this module is imported. `next build` evaluates
 * every module it bundles; validating eagerly would make the project
 * impossible to build until someone had credentials in hand.
 *
 * Note that NEXT_PUBLIC_* values are inlined into the browser bundle at build
 * time, so they must be present in the environment that runs `npm run build`.
 */
export const publicEnv = {
  get supabaseUrl(): string {
    return required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  },
  get supabaseAnonKey(): string {
    return required(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );
  },
  get siteUrl(): string {
    return optional(process.env.NEXT_PUBLIC_SITE_URL, "http://localhost:3000").replace(
      /\/$/,
      "",
    );
  },
  get stripePublishableKey(): string {
    return optional(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
  },
};

/**
 * Server-only values. Reading this from a Client Component would leak secrets,
 * so it throws if the bundle it lands in is not running on the server.
 */
export function serverEnv() {
  if (typeof window !== "undefined") {
    throw new Error("serverEnv() must only be called on the server.");
  }
  return {
    supabaseServiceRoleKey: required(
      "SUPABASE_SERVICE_ROLE_KEY",
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    ),
    stripeSecretKey: optional(process.env.STRIPE_SECRET_KEY),
    stripeWebhookSecret: optional(process.env.STRIPE_WEBHOOK_SECRET),

    emailProvider: optional(process.env.EMAIL_PROVIDER, "console"),
    resendApiKey: optional(process.env.RESEND_API_KEY),
    emailFrom: optional(
      process.env.EMAIL_FROM,
      "Bomb Squad Baseball <noreply@example.com>",
    ),

    smsProvider: optional(process.env.SMS_PROVIDER, "console"),
    twilioAccountSid: optional(process.env.TWILIO_ACCOUNT_SID),
    twilioAuthToken: optional(process.env.TWILIO_AUTH_TOKEN),
    twilioFromNumber: optional(process.env.TWILIO_FROM_NUMBER),
  };
}

/** True when Stripe is configured well enough to run a real checkout. */
export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}
