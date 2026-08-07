import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField, FormSelect, FormTextarea } from "@/components/ui/FormField";
import {
  HANDEDNESS,
  HAT_SIZES,
  POSITIONS,
  UNIFORM_SIZES,
} from "@/content/baseball";
import type { EmergencyContact, Player } from "@/lib/types";

/**
 * §2 Player Profiles — every field the requirements list, in one form shared
 * by "add player" and "edit player".
 *
 * Age division is not editable: it is computed from the date of birth by the
 * database, so showing it as an input would invite a value that disagrees with
 * the roster.
 */
export function PlayerForm({
  action,
  player,
  emergencyContacts = [],
  submitLabel,
}: {
  action: (formData: FormData) => void;
  player?: Player;
  emergencyContacts?: EmergencyContact[];
  submitLabel: string;
}) {
  // Always render three contact slots so adding a second or third needs no JS.
  const contacts = [0, 1, 2].map((index) => emergencyContacts[index]);

  return (
    <form action={action} className="space-y-6">
      {player && <input type="hidden" name="player_id" value={player.id} />}

      <Card>
        <h2 className="mb-4 text-lg font-bold text-ink">Player</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="First name" name="first_name" required defaultValue={player?.first_name} />
          <FormField label="Last name" name="last_name" required defaultValue={player?.last_name} />
          <FormField
            label="Preferred name"
            name="preferred_name"
            defaultValue={player?.preferred_name ?? ""}
            hint="What the coaches actually call them."
          />
          <FormField
            label="Date of birth"
            name="date_of_birth"
            type="date"
            required
            defaultValue={player?.date_of_birth}
            hint="Sets the age division automatically."
          />
          <FormField label="School" name="school" defaultValue={player?.school ?? ""} />
          <FormField
            label="Graduation year"
            name="grad_year"
            type="number"
            defaultValue={player?.grad_year ? String(player.grad_year) : ""}
          />
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-bold text-ink">On the field</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelect
            label="Primary position"
            name="primary_position"
            defaultValue={player?.primary_position ?? ""}
          >
            <option value="">Select…</option>
            {POSITIONS.map((position) => (
              <option key={position} value={position}>
                {position}
              </option>
            ))}
          </FormSelect>

          <FormSelect
            label="Secondary position"
            name="secondary_position"
            defaultValue={player?.secondary_position ?? ""}
          >
            <option value="">Select…</option>
            {POSITIONS.map((position) => (
              <option key={position} value={position}>
                {position}
              </option>
            ))}
          </FormSelect>

          <FormSelect label="Bats" name="bats" defaultValue={player?.bats ?? ""}>
            <option value="">Select…</option>
            {HANDEDNESS.map((hand) => (
              <option key={hand} value={hand}>
                {hand}
              </option>
            ))}
          </FormSelect>

          <FormSelect label="Throws" name="throws" defaultValue={player?.throws ?? ""}>
            <option value="">Select…</option>
            {HANDEDNESS.map((hand) => (
              <option key={hand} value={hand}>
                {hand}
              </option>
            ))}
          </FormSelect>

          <FormField
            label="Jersey number preference"
            name="jersey_number_preference"
            defaultValue={player?.jersey_number_preference ?? ""}
            hint="First choice — not guaranteed."
          />
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-bold text-ink">Uniform sizes</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormSelect
            label="Jersey"
            name="uniform_jersey_size"
            defaultValue={player?.uniform_jersey_size ?? ""}
          >
            <option value="">Select…</option>
            {UNIFORM_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </FormSelect>

          <FormSelect
            label="Pants"
            name="uniform_pant_size"
            defaultValue={player?.uniform_pant_size ?? ""}
          >
            <option value="">Select…</option>
            {UNIFORM_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </FormSelect>

          <FormSelect
            label="Hat"
            name="uniform_hat_size"
            defaultValue={player?.uniform_hat_size ?? ""}
          >
            <option value="">Select…</option>
            {HAT_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </FormSelect>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 text-lg font-bold text-ink">Medical</h2>
        <p className="mb-4 text-sm text-muted">
          Visible only to you and the coaching staff. Kept for emergencies at
          practices and tournaments.
        </p>
        <div className="space-y-4">
          <FormTextarea
            label="Allergies"
            name="allergies"
            rows={2}
            defaultValue={player?.allergies ?? ""}
            placeholder="Food, medication, insect stings…"
          />
          <FormTextarea
            label="Medical notes"
            name="medical_notes"
            rows={3}
            defaultValue={player?.medical_notes ?? ""}
            placeholder="Asthma, prior injuries, medication, anything a coach should know."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Physician name"
              name="physician_name"
              defaultValue={player?.physician_name ?? ""}
            />
            <FormField
              label="Physician phone"
              name="physician_phone"
              type="tel"
              defaultValue={player?.physician_phone ?? ""}
            />
            <FormField
              label="Insurance provider"
              name="insurance_provider"
              defaultValue={player?.insurance_provider ?? ""}
            />
            <FormField
              label="Policy number"
              name="insurance_policy_number"
              defaultValue={player?.insurance_policy_number ?? ""}
            />
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 text-lg font-bold text-ink">Emergency contacts</h2>
        <p className="mb-4 text-sm text-muted">
          At least one, in the order we should call them.
        </p>

        <div className="space-y-5">
          {contacts.map((contact, index) => (
            <fieldset key={index} className="grid gap-3 sm:grid-cols-4">
              <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">
                Contact {index + 1}
              </legend>
              <FormField label="Name" name="ec_name" defaultValue={contact?.name ?? ""} />
              <FormField
                label="Relationship"
                name="ec_relationship"
                defaultValue={contact?.relationship ?? ""}
              />
              <FormField
                label="Phone"
                name="ec_phone"
                type="tel"
                defaultValue={contact?.phone ?? ""}
              />
              <FormField
                label="Email"
                name="ec_email"
                type="email"
                defaultValue={contact?.email ?? ""}
              />
            </fieldset>
          ))}
        </div>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="submit">{submitLabel}</Button>
      </div>
    </form>
  );
}
