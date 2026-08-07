import Link from "next/link";
import type { Metadata } from "next";
import { resendVerification } from "@/app/(auth)/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Check your email" };

/** Shown after registration (§1 email verification) and after a reset request. */
export default async function CheckEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; reset?: string; resent?: string }>;
}) {
  const params = await searchParams;
  const isReset = params.reset === "1";

  return (
    <>
      <h1 className="text-xl font-extrabold tracking-tight text-ink">
        Check your email
      </h1>

      <p className="mt-3 text-sm text-muted">
        {isReset ? (
          <>
            If an account exists for{" "}
            <span className="font-semibold text-ink">{params.email}</span>, we have sent
            a link to reset your password.
          </>
        ) : (
          <>
            We sent a confirmation link to{" "}
            <span className="font-semibold text-ink">{params.email}</span>. Click it to
            activate your account, then sign in.
          </>
        )}
      </p>

      {params.resent === "1" && (
        <Alert tone="success" className="mt-4">
          Sent again. It can take a minute to arrive.
        </Alert>
      )}

      <p className="mt-4 text-xs text-muted">
        No email after a few minutes? Check your spam folder.
      </p>

      {!isReset && params.email && (
        <form action={resendVerification} className="mt-4">
          <input type="hidden" name="email" value={params.email} />
          <Button type="submit" variant="ghost" size="sm" className="w-full">
            Resend confirmation email
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
