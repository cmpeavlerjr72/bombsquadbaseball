import Link from "next/link";
import type { Metadata } from "next";
import { register } from "@/app/(auth)/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

export const metadata: Metadata = { title: "Create an account" };

/**
 * §1 Parent/Guardian account registration.
 *
 * The account is the parent, not the player — one account then adds as many
 * players as it manages from the dashboard. That separation is what makes
 * "one account to manage multiple players" work without duplicate logins.
 */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <>
      <h1 className="text-xl font-extrabold tracking-tight text-ink">
        Create your account
      </h1>
      <p className="mt-1 text-sm text-muted">
        Register as a parent or guardian. You will add your players in the next step.
      </p>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}

      <form action={register} className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="First name" name="first_name" required />
          <FormField label="Last name" name="last_name" required />
        </div>

        <FormField
          label="Email"
          name="email"
          type="email"
          required
          hint="We send schedule changes and announcements here."
        />
        <FormField
          label="Mobile phone"
          name="phone"
          type="tel"
          hint="Optional. Needed only if you want urgent text alerts."
        />

        <FormField
          label="Password"
          name="password"
          type="password"
          required
          hint="At least 8 characters, including a letter and a number."
        />
        <FormField
          label="Confirm password"
          name="confirm_password"
          type="password"
          required
        />

        <Button type="submit" className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
