import "server-only";

import { publicEnv, serverEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * EMAIL ADAPTER — requirements §12 (announcement notifications) and §13
 * ("Email notification to the user's regular email when a new internal
 * message is received").
 *
 * The provider is not chosen yet, so this ships with a console driver that
 * logs instead of sending. Everything upstream — announcements, message
 * notifications, receipts — is already wired through `sendEmail`, so going
 * live is a matter of setting EMAIL_PROVIDER=resend and RESEND_API_KEY.
 *
 * To add a different provider, write another `case` in `deliver()`. Nothing
 * that calls sendEmail() needs to change.
 */

export type EmailMessage = {
  to: string;
  subject: string;
  /** Plain text body. HTML is generated from this by `wrapHtml`. */
  text: string;
  /** Optional pre-built HTML; falls back to the wrapped text body. */
  html?: string;
  profileId?: string | null;
};

export type SendResult = { ok: boolean; error?: string };

/**
 * Minimal branded HTML wrapper so notification mail is not a wall of text.
 *
 * The logo is referenced by absolute URL because an email client has no site
 * to resolve a relative path against. It sits on the dark brand ground, and a
 * text fallback in the `alt` covers the many clients that block images by
 * default — the header still reads as Bomb Squad either way.
 */
function wrapHtml(subject: string, text: string): string {
  const paragraphs = text
    .split("\n\n")
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6;">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");

  const logoUrl = `${publicEnv.siteUrl}/brand/wordmark-on-dark.png`;

  return `<!doctype html>
<html><body style="margin:0;background:#f6f6f7;padding:24px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0a0a0a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e6e6e8;border-radius:12px;overflow:hidden;">
    <div style="background:#0a0a0a;padding:20px 24px;text-align:center;">
      <img src="${logoUrl}" alt="Bomb Squad Baseball" width="200" height="53"
           style="display:inline-block;max-width:200px;height:auto;border:0;color:#ffffff;font-weight:800;text-transform:uppercase;">
    </div>
    <div style="border-top:4px solid #ba0c2f;padding:24px;">
      <h1 style="margin:0 0 16px;font-size:18px;">${escapeHtml(subject)}</h1>
      ${paragraphs}
    </div>
    <div style="border-top:1px solid #e6e6e8;padding:16px 24px;font-size:12px;color:#5b5b5b;">
      <a href="${publicEnv.siteUrl}" style="color:#ba0c2f;text-decoration:none;">${publicEnv.siteUrl.replace(/^https?:\/\//, "")}</a>
    </div>
  </div>
</body></html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function deliver(message: EmailMessage): Promise<SendResult> {
  const env = serverEnv();
  const html = message.html ?? wrapHtml(message.subject, message.text);

  switch (env.emailProvider) {
    case "resend": {
      if (!env.resendApiKey) {
        return { ok: false, error: "EMAIL_PROVIDER=resend but RESEND_API_KEY is unset" };
      }
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: env.emailFrom,
            to: [message.to],
            subject: message.subject,
            text: message.text,
            html,
          }),
        });
        if (!response.ok) {
          return { ok: false, error: `Resend responded ${response.status}: ${await response.text()}` };
        }
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    }

    default: {
      // Console driver — the default until the client picks a provider.
      console.info(
        `[email:console] to=${message.to} subject="${message.subject}"\n${message.text}`,
      );
      return { ok: true };
    }
  }
}

/**
 * Send one email and record the attempt in `notification_log` so staff can
 * prove a notice went out and debug a provider failure.
 */
export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const result = await deliver(message);

  try {
    const supabase = createAdminClient();
    await supabase.from("notification_log").insert({
      channel: serverEnv().emailProvider === "resend" ? "email" : "email:console",
      recipient: message.to,
      subject: message.subject,
      body: message.text.slice(0, 2000),
      status: result.ok ? "sent" : "failed",
      error: result.error ?? null,
      profile_id: message.profileId ?? null,
    });
  } catch (error) {
    // Logging must never break the thing it is logging.
    console.error("[email] failed to write notification_log", error);
  }

  return result;
}

/** Fan out one message to many recipients, one send per person. */
export async function sendBulkEmail(
  recipients: { email: string; profileId?: string | null }[],
  subject: string,
  text: string,
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;

  for (const recipient of recipients) {
    const result = await sendEmail({
      to: recipient.email,
      subject,
      text,
      profileId: recipient.profileId,
    });
    if (result.ok) sent += 1;
    else failed += 1;
  }

  return { sent, failed };
}
