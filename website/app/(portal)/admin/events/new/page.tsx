import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { newEvent } from "@/app/(portal)/admin/actions";
import { AudiencePicker } from "@/components/portal/AudiencePicker";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField, FormSelect, FormTextarea } from "@/components/ui/FormField";
import { getPermissionOverrides, requirePermission } from "@/lib/auth";
import { hasPermission, isAdminRole } from "@/lib/permissions";
import { listMyCoachedTeams, listTeams } from "@/lib/teams";
import { listGroups } from "@/lib/groups";
import { EVENT_TYPE_LABELS, type EventType } from "@/lib/types";

export const metadata: Metadata = { title: "New event" };

const TYPES = Object.keys(EVENT_TYPE_LABELS) as EventType[];

/** §9 Event Management — every field the requirements list. */
export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const profile = await requirePermission("events.create");
  const overrides = await getPermissionOverrides();

  const admin = isAdminRole(profile.role);
  const [teams, groups] = await Promise.all([
    admin ? listTeams() : listMyCoachedTeams(),
    admin ? listGroups() : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title="New event"
        description="Practices, games, tournaments, meetings, clinics, fundraisers, camps, and organization events."
      />

      {error && (
        <Alert tone="error" className="mb-6">
          {error}
        </Alert>
      )}

      <form action={newEvent} className="space-y-6">
        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">What and when</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelect label="Event type" name="type" required defaultValue="practice">
              {TYPES.map((type) => (
                <option key={type} value={type}>
                  {EVENT_TYPE_LABELS[type]}
                </option>
              ))}
            </FormSelect>
            <FormField label="Title" name="title" required placeholder="Practice — infield" />
            <FormField label="Date" name="event_date" type="date" required />
            <FormField
              label="Arrival time"
              name="arrival_time"
              type="time"
              hint="When players should be there, not first pitch."
            />
            <FormField label="Start time" name="start_time" type="time" />
            <FormField label="End time" name="end_time" type="time" />
            <FormSelect
              label="Repeats"
              name="repeat"
              defaultValue="none"
              hint="Weekly practice? Set it once here instead of creating each week by hand."
            >
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Every 2 weeks</option>
              <option value="monthly">Monthly</option>
            </FormSelect>
            <FormField
              label="Repeats through"
              name="repeat_until"
              type="date"
              hint="Copies of this event are created through this date (max 60)."
            />
          </div>

          <div className="mt-4">
            <FormTextarea
              label="Description"
              name="description"
              rows={3}
              placeholder="What this session covers, what to expect…"
            />
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Where</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Location name"
              name="location_name"
              placeholder="Legion Field — Diamond 2"
            />
            <FormField
              label="Address"
              name="location_address"
              placeholder="123 Grand Slam Way, Athens, GA"
              hint="A Google Maps link is generated automatically from this."
            />
            <FormField
              label="Maps link"
              name="maps_url"
              hint="Optional — only if you want to override the generated link."
            />
            <FormField
              label="Uniform"
              name="uniform"
              placeholder="Grey pants, red jersey, red hat"
            />
          </div>

          <div className="mt-4">
            <FormTextarea
              label="Notes"
              name="notes"
              rows={2}
              placeholder="Bring water. Parking is behind the concession stand."
            />
          </div>
        </Card>

        <AudiencePicker
          teams={teams}
          groups={groups}
          canMessageOrg={hasPermission(profile.role, "messages.message_org", overrides)}
        />

        <Card>
          <h2 className="mb-3 text-lg font-bold text-ink">Options</h2>
          <div className="space-y-3">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="rsvp_required"
                defaultChecked
                className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">Require an RSVP</span>
                <span className="block text-xs text-muted">
                  Parents answer attending / late / maybe / out for each player.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="notify"
                defaultChecked
                className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">
                  Email everyone now
                </span>
                <span className="block text-xs text-muted">
                  Sends the details to the audience chosen above.
                </span>
              </span>
            </label>
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Button href="/calendar" variant="ghost">
            Cancel
          </Button>
          <Button type="submit">Create event</Button>
        </div>
      </form>
    </>
  );
}
