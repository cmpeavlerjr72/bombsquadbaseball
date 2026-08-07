import Link from "next/link";
import type { Metadata } from "next";
import { signIn } from "@/app/(auth)/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

export const metadata: Metadata = { title: "Sign in" };

const MESSAGES: Record<string, string> = {
  account_disabled:
    "This account has been disabled. Contact an administrator if you think that is a mistake.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; email?: string }>;
}) {
  const params = await searchParams;
  const error = params.error ? MESSAGES[params.error] ?? params.error : null;

  return (
    <>
      <h1 className="text-xl font-extrabold tracking-tight text-ink">Sign in</h1>
      <p className="mt-1 text-sm text-muted">
        Parent, coach, and administrator accounts all sign in here.
      </p>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}

      <form action={signIn} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={params.next ?? "/dashboard"} />

        <FormField
          label="Email"
          name="email"
          type="email"
          required
          defaultValue={params.email}
          placeholder="you@example.com"
        />
        <FormField label="Password" name="password" type="password" required />

        <Button type="submit" className="w-full">
          Sign in
        </Button>
      </form>

      <div className="mt-5 space-y-2 text-center text-sm">
        <p>
          <Link href="/forgot-password" className="font-semibold text-primary hover:underline">
            Forgot your password?
          </Link>
        </p>
        <p className="text-muted">
          New to Bomb Squad?{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </>
  );
}
