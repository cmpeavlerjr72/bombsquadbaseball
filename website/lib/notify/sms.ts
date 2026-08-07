import "server-only";

import { serverEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * SMS ADAPTER — requirements §12 (text message announcements) and §13
 * ("Optional SMS notification for urgent messages").
 *
 * Same shape as the email adapter: a console driver by default, with Twilio
 * behind SMS_PROVIDER=twilio. Callers never know which is active.
 *
 * Consent matters here — only send to profiles with `sms_opt_in` set. The
 * helpers that build recipient lists filter on it; do not bypass them.
 */

export type SmsMessage = {
  to: string;
  body: string;
  profileId?: string | null;
};

export type SendResult = { ok: boolean; error?: string };

async function deliver(message: SmsMessage): Promise<SendResult> {
  const env = serverEnv();

  switch (env.smsProvider) {
    case "twilio": {
      if (!env.twilioAccountSid || !env.twilioAuthToken || !env.twilioFromNumber) {
        return { ok: false, error: "SMS_PROVIDER=twilio but Twilio credentials are incomplete" };
      }
      try {
        const response = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization:
                "Basic " +
                Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64"),
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              To: message.to,
              From: env.twilioFromNumber,
              Body: message.body,
            }),
          },
        );
        if (!response.ok) {
          return { ok: false, error: `Twilio responded ${response.status}: ${await response.text()}` };
        }
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    }

    default: {
      console.info(`[sms:console] to=${message.to}\n${message.body}`);
      return { ok: true };
    }
  }
}

export async function sendSms(message: SmsMessage): Promise<SendResult> {
  const result = await deliver(message);

  try {
    const supabase = createAdminClient();
    await supabase.from("notification_log").insert({
      channel: serverEnv().smsProvider === "twilio" ? "sms" : "sms:console",
      recipient: message.to,
      subject: null,
      body: message.body.slice(0, 2000),
      status: result.ok ? "sent" : "failed",
      error: result.error ?? null,
      profile_id: message.profileId ?? null,
    });
  } catch (error) {
    console.error("[sms] failed to write notification_log", error);
  }

  return result;
}

export async function sendBulkSms(
  recipients: { phone: string; profileId?: string | null }[],
  body: string,
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;

  for (const recipient of recipients) {
    const result = await sendSms({ to: recipient.phone, body, profileId: recipient.profileId });
    if (result.ok) sent += 1;
    else failed += 1;
  }

  return { sent, failed };
}
