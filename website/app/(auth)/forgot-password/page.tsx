import Link from "next/link";
import type { Metadata } from "next";
import { requestPasswordReset } from "@/app/(auth)/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <>
      <h1 className="text-xl font-extrabold tracking-tight text-ink">
        Reset your password
      </h1>
      <p className="mt-1 text-sm text-muted">
        Enter your email and we will send you a link to choose a new password.
      </p>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}

      <form action={requestPasswordReset} className="mt-6 space-y-4">
        <FormField label="Email" name="email" type="email" required />
        <Button type="submit" className="w-full">
          Send reset link
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
