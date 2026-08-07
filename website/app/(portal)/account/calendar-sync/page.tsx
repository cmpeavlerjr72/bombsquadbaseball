import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { regenerateCalendarToken } from "@/app/(portal)/account/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Calendar sync" };

/**
 * §10 "Sync with Google Calendar" / "Sync with Apple Calendar".
 *
 * Both accept a subscription URL, so one feed covers both. The URL is a
 * secret — anyone with it can read this family's schedule — hence the warning
 * and the rotate button.
 */
export default async function CalendarSyncPage({
  searchParams,
}: {
  searchParams: Promise<{ rotated?: string }>;
}) {
  const flags = await searchParams;
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("calendar_tokens")
    .select("token")
    .eq("profile_id", profile.id)
    .maybeSingle();

  const feedUrl = data ? `${publicEnv.siteUrl}/api/calendar/${data.token}.ics` : null;
  const webcalUrl = feedUrl?.replace(/^https?:/, "webcal:");

  return (
    <>
      <PageHeader
        title="Calendar sync"
        description="Put every Bomb Squad practice, game, and tournament straight into the calendar app you already use."
      />

      {flags.rotated && (
        <Alert tone="success" className="mb-6">
          New link generated. The old one no longer works — re-subscribe with the
          address below.
        </Alert>
      )}

      {!feedUrl ? (
        <Alert tone="warning">
          Your calendar link is not ready yet. Sign out and back in to generate one.
        </Alert>
      ) : (
        <div className="space-y-6">
          <Card>
            <h2 className="mb-2 text-lg font-bold text-ink">Your private calendar link</h2>
            <p className="mb-3 text-sm text-muted">
              This link is unique to you and shows only the events your family is
              invited to. Treat it like a password.
            </p>

            <code className="block w-full overflow-x-auto rounded-md border border-border bg-surface-alt px-3 py-2 font-mono text-xs text-ink">
              {feedUrl}
            </code>

            <form action={regenerateCalendarToken} className="mt-4">
              <Button type="submit" variant="ghost" size="sm">
                Generate a new link
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-3 text-lg font-bold text-ink">Apple Calendar (iPhone, iPad, Mac)</h2>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink">
              <li>
                Tap{" "}
                <a href={webcalUrl} className="font-semibold text-primary hover:underline">
                  this subscribe link
                </a>{" "}
                on your device, or copy the address above.
              </li>
              <li>
                On a Mac: Calendar → File → New Calendar Subscription, then paste the
                address.
              </li>
              <li>Set auto-refresh to every hour so changes come through quickly.</li>
            </ol>
          </Card>

          <Card>
            <h2 className="mb-3 text-lg font-bold text-ink">Google Calendar</h2>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink">
              <li>Open Google Calendar on a computer.</li>
              <li>
                In the left sidebar, click <strong>+</strong> next to “Other calendars”
                → <strong>From URL</strong>.
              </li>
              <li>Paste the address above and click “Add calendar”.</li>
            </ol>
            <p className="mt-3 text-xs text-muted">
              Google refreshes subscribed calendars on its own schedule, so a brand
              new event can take a few hours to appear there.
            </p>
          </Card>
        </div>
      )}
    </>
  );
}
