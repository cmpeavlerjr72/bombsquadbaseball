"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";

/**
 * AUTH ACTIONS — requirements §1 (registration, secure login/logout, password
 * reset, email verification, one account managing multiple players).
 *
 * Supabase Auth handles credential storage, verification emails, and reset
 * tokens. These actions validate input, call it, and translate its errors into
 * something a parent standing in a dugout can understand.
 *
 * Errors come back as a `?error=` query param so the forms stay plain server
 * components that work with or without JavaScript.
 */

function backTo(path: string, message: string, extra?: Record<string, string>): never {
  const params = new URLSearchParams({ error: message, ...extra });
  redirect(`${path}?${params.toString()}`);
}

const RegisterSchema = z.object({
  first_name: z.string().trim().min(1, "Enter your first name."),
  last_name: z.string().trim().min(1, "Enter your last name."),
  email: z.email("Enter a valid email address."),
  phone: z.string().trim().optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .regex(/[a-zA-Z]/, "Password must contain a letter.")
    .regex(/[0-9]/, "Password must contain a number."),
});

/** §1 Parent/Guardian account registration + email verification. */
export async function register(formData: FormData) {
  const parsed = RegisterSchema.safeParse({
    first_name: formData.get("first_name"),
    last_name: formData.get("last_name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    backTo("/register", parsed.error.issues[0].message);
  }

  const confirm = String(formData.get("confirm_password") ?? "");
  if (confirm !== parsed.data.password) {
    backTo("/register", "Passwords do not match.");
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Read by the handle_new_user() trigger to populate the profile row.
      data: {
        first_name: parsed.data.first_name,
        last_name: parsed.data.last_name,
        phone: parsed.data.phone || null,
      },
      emailRedirectTo: `${publicEnv.siteUrl}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    backTo("/register", error.message);
  }

  redirect(`/check-email?email=${encodeURIComponent(parsed.data.email)}`);
}

/** §1 Secure login. */
export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/dashboard");

  if (!email || !password) {
    backTo("/login", "Enter your email and password.");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Supabase distinguishes these; surfacing the difference is genuinely
    // helpful here and does not leak whether an account exists.
    const message =
      error.message === "Email not confirmed"
        ? "Please confirm your email address first — check your inbox for the link."
        : "That email and password combination is not correct.";
    backTo("/login", message, { email });
  }

  redirect(next.startsWith("/") ? next : "/dashboard");
}

/** §1 Password reset — step one, request the email. */
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) backTo("/forgot-password", "Enter your email address.");

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${publicEnv.siteUrl}/auth/callback?next=/reset-password`,
  });

  // Always report success: telling a stranger whether an address is registered
  // would let them enumerate the org's families.
  redirect(`/check-email?reset=1&email=${encodeURIComponent(email)}`);
}

/** §1 Password reset — step two, set the new password. */
export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");

  const parsed = RegisterSchema.shape.password.safeParse(password);
  if (!parsed.success) backTo("/reset-password", parsed.error.issues[0].message);
  if (password !== confirm) backTo("/reset-password", "Passwords do not match.");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    backTo("/reset-password", "That reset link has expired. Request a new one.");
  }

  redirect("/dashboard?updated=password");
}

/** Resend the verification email for an address that has not confirmed yet. */
export async function resendVerification(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) redirect("/login");

  const supabase = await createClient();
  await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${publicEnv.siteUrl}/auth/callback?next=/dashboard` },
  });

  redirect(`/check-email?resent=1&email=${encodeURIComponent(email)}`);
}
