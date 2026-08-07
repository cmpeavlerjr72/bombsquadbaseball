import type { Metadata } from "next";
import { updatePassword } from "@/app/(auth)/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

export const metadata: Metadata = { title: "Choose a new password" };

/**
 * Reached from the emailed reset link, after /auth/callback has exchanged the
 * token for a session. Without that session `updateUser` fails, which is why
 * the action reports an expired link rather than a generic error.
 */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; invited?: string }>;
}) {
  const { error, invited } = await searchParams;

  // The same screen serves a forgotten password and a fresh invite; only the
  // wording differs, and an invited coach should not be told to "reset".
  const isInvite = invited === "1";

  return (
    <>
      <h1 className="text-xl font-extrabold tracking-tight text-ink">
        {isInvite ? "Welcome to Bomb Squad" : "Choose a new password"}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {isInvite
          ? "Set a password to finish setting up your account."
          : "Enter a new password for your account."}
      </p>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}

      <form action={updatePassword} className="mt-6 space-y-4">
        <FormField
          label="New password"
          name="password"
          type="password"
          required
          hint="At least 8 characters, including a letter and a number."
        />
        <FormField
          label="Confirm new password"
          name="confirm_password"
          type="password"
          required
        />
        <Button type="submit" className="w-full">
          {isInvite ? "Set password and continue" : "Update password"}
        </Button>
      </form>
    </>
  );
}
