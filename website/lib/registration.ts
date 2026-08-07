import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createCharge } from "@/lib/payments";
import { sendSystemMessage } from "@/lib/messages";
import { publicEnv } from "@/lib/env";
import { slugify } from "@/lib/format";
import type {
  Player,
  Registration,
  RegistrationForm,
  RegistrationStatus,
} from "@/lib/types";

/**
 * REGISTRATION — requirements §16.
 *
 * Covers both season registration and tryout signup (same table, different
 * `kind`), plus the waitlist and approval workflow. A registration is only
 * approvable once its required documents are signed and its fee is paid, which
 * is checked in `canApprove` rather than left to the admin to remember.
 */

export type RegistrationWithContext = Registration & {
  player: Pick<Player, "id" | "first_name" | "last_name" | "date_of_birth" | "age_division">;
  form_name: string;
  paid: boolean;
};

export async function listForms(
  options: { activeOnly?: boolean } = {},
): Promise<RegistrationForm[]> {
  const supabase = await createClient();

  let query = supabase.from("registration_forms").select("*").order("created_at", {
    ascending: false,
  });
  if (options.activeOnly) query = query.eq("active", true);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load registration forms: ${error.message}`);
  return data ?? [];
}

export async function getForm(idOrSlug: string): Promise<RegistrationForm | null> {
  const supabase = await createClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(idOrSlug);

  const { data } = await supabase
    .from("registration_forms")
    .select("*")
    .eq(isUuid ? "id" : "slug", idOrSlug)
    .maybeSingle();

  return data ?? null;
}

/** Is the form currently accepting submissions? */
export function isOpen(form: RegistrationForm): { open: boolean; reason?: string } {
  if (!form.active) return { open: false, reason: "This registration is closed." };
  const now = Date.now();
  if (form.opens_at && new Date(form.opens_at).getTime() > now) {
    return { open: false, reason: "Registration has not opened yet." };
  }
  if (form.closes_at && new Date(form.closes_at).getTime() < now) {
    return { open: false, reason: "Registration has closed." };
  }
  return { open: true };
}

export async function listRegistrations(
  options: { formId?: string; status?: RegistrationStatus } = {},
): Promise<RegistrationWithContext[]> {
  const supabase = await createClient();

  let query = supabase
    .from("registrations")
    .select(
      `*,
       players ( id, first_name, last_name, date_of_birth, age_division ),
       registration_forms ( name ),
       charges ( status )`,
    )
    .order("created_at", { ascending: false });

  if (options.formId) query = query.eq("form_id", options.formId);
  if (options.status) query = query.eq("status", options.status);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load registrations: ${error.message}`);

  type Row = Registration & {
    players: RegistrationWithContext["player"] | null;
    registration_forms: { name: string } | null;
    charges: { status: string } | null;
  };

  return ((data as unknown as Row[] | null) ?? [])
    .filter((row) => row.players)
    .map((row) => {
      const { players, registration_forms, charges, ...registration } = row;
      return {
        ...registration,
        player: players!,
        form_name: registration_forms?.name ?? "",
        paid: charges?.status === "paid",
      };
    });
}

/**
 * Submit a registration. If the form has a fee, a charge is created and the
 * caller is sent to Checkout; §16 "payment verification" then means the
 * registration cannot be approved until that charge is paid.
 */
export async function submitRegistration(input: {
  formId: string;
  playerId: string;
  submittedBy: string;
  answers: Record<string, string>;
}): Promise<{ registration: Registration; chargeId: string | null }> {
  const supabase = await createClient();
  const form = await getForm(input.formId);
  if (!form) throw new Error("Registration form not found.");

  const status = await nextStatus(form);

  let chargeId: string | null = null;
  if (form.fee_cents > 0) {
    const charge = await createCharge({
      profile_id: input.submittedBy,
      player_id: input.playerId,
      type: "registration",
      description: `${form.name} — registration fee`,
      amount_cents: form.fee_cents,
    });
    chargeId = charge.id;
  }

  const { data, error } = await supabase
    .from("registrations")
    .insert({
      form_id: input.formId,
      player_id: input.playerId,
      submitted_by: input.submittedBy,
      answers: input.answers,
      status: status.status,
      waitlist_position: status.waitlistPosition,
      charge_id: chargeId,
    })
    .select()
    .single();

  if (error) {
    if (error.message.includes("duplicate")) {
      throw new Error("That player is already registered for this form.");
    }
    throw new Error(`Failed to submit registration: ${error.message}`);
  }

  // §13 automatic message on registration.
  await sendSystemMessage({
    to: [input.submittedBy],
    subject: `Registration received — ${form.name}`,
    body:
      status.status === "waitlisted"
        ? `We received your registration for ${form.name}. The roster is currently full, so your player has been added to the waitlist at position ${status.waitlistPosition}. We will be in touch as spots open up.`
        : `We received your registration for ${form.name}.${
            form.fee_cents > 0
              ? " Your registration will be confirmed once the fee is paid and any required documents are signed."
              : " An administrator will review it shortly."
          }\n\nView your registrations: ${publicEnv.siteUrl}/account`,
    systemKind: "registration_received",
  });

  return { registration: data, chargeId };
}

/** §16 Waitlist — once capacity is reached, further signups queue up. */
async function nextStatus(
  form: RegistrationForm,
): Promise<{ status: RegistrationStatus; waitlistPosition: number | null }> {
  if (!form.capacity) return { status: "submitted", waitlistPosition: null };

  const supabase = createAdminClient();
  const { count } = await supabase
    .from("registrations")
    .select("id", { count: "exact", head: true })
    .eq("form_id", form.id)
    .in("status", ["submitted", "approved"]);

  if ((count ?? 0) < form.capacity) {
    return { status: "submitted", waitlistPosition: null };
  }

  const { count: waitlisted } = await supabase
    .from("registrations")
    .select("id", { count: "exact", head: true })
    .eq("form_id", form.id)
    .eq("status", "waitlisted");

  return { status: "waitlisted", waitlistPosition: (waitlisted ?? 0) + 1 };
}

/**
 * §16 "Required document completion" and "Payment verification" — both must be
 * satisfied before a registration can be approved.
 */
export async function canApprove(
  registration: RegistrationWithContext,
  form: RegistrationForm,
): Promise<{ ok: boolean; blockers: string[] }> {
  const blockers: string[] = [];

  if (form.fee_cents > 0 && !registration.paid) {
    blockers.push("Registration fee has not been paid.");
  }

  if (form.required_document_ids.length > 0 && registration.submitted_by) {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("document_signatures")
      .select("document_id")
      .eq("profile_id", registration.submitted_by)
      .in("document_id", form.required_document_ids);

    const signed = new Set((data ?? []).map((s) => s.document_id));
    const missing = form.required_document_ids.filter((id) => !signed.has(id));
    if (missing.length > 0) {
      blockers.push(
        `${missing.length} required document${missing.length === 1 ? "" : "s"} not yet signed.`,
      );
    }
  }

  return { ok: blockers.length === 0, blockers };
}

export async function setRegistrationStatus(
  registrationId: string,
  status: RegistrationStatus,
  reviewedBy: string,
): Promise<void> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("registrations")
    .update({ status, reviewed_by: reviewedBy, reviewed_at: new Date().toISOString() })
    .eq("id", registrationId)
    .select("submitted_by, form_id")
    .single();

  if (error) throw new Error(`Failed to update registration: ${error.message}`);

  // Approving a registration promotes the player from prospect to registered.
  if (status === "approved") {
    const { data: registration } = await supabase
      .from("registrations")
      .select("player_id")
      .eq("id", registrationId)
      .maybeSingle();

    if (registration) {
      await supabase
        .from("players")
        .update({ status: "registered" })
        .eq("id", registration.player_id);
    }
  }

  if (data?.submitted_by) {
    const form = await getForm(data.form_id);
    await sendSystemMessage({
      to: [data.submitted_by],
      subject: `Registration ${status} — ${form?.name ?? "Bomb Squad"}`,
      body:
        status === "approved"
          ? `Your registration has been approved. Watch your dashboard for team assignment and upcoming events.`
          : `Your registration status is now: ${status}.`,
      systemKind: "registration_status",
    });
  }
}

// ---------------------------------------------------------------------------
// Form management (admin)
// ---------------------------------------------------------------------------

export async function createForm(input: {
  name: string;
  description?: string | null;
  season?: string | null;
  kind?: string;
  fee_cents?: number;
  capacity?: number | null;
  opens_at?: string | null;
  closes_at?: string | null;
  required_document_ids?: string[];
}): Promise<RegistrationForm> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("registration_forms")
    .insert({ ...input, slug: slugify(input.name) || "registration" })
    .select()
    .single();

  if (error) throw new Error(`Failed to create form: ${error.message}`);
  return data;
}

export async function updateForm(
  formId: string,
  input: Partial<RegistrationForm>,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("registration_forms").update(input).eq("id", formId);
  if (error) throw new Error(`Failed to update form: ${error.message}`);
}
