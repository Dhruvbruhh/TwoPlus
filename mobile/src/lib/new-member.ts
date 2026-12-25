import type { SupabaseClient } from "@supabase/supabase-js";
import { dayKey } from "./format";
import { addDaysKey, joinedOn, requestId } from "./desk-rules";
import type { PaymentMethod, Plan } from "./desk";

export type NewMember = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  start: string;
  /** `method` null means not paid yet: the amount is saved as a due. */
  plan: { plan: Plan; amountMinor: number; method: PaymentMethod | null } | null;
};

/** What one submit has saved so far. Pass the same object on a retry. */
export type SaveProgress = { memberId: string | null; membershipId: string; paymentRequestId: string };

export const newSaveProgress = (): SaveProgress => ({ memberId: null, membershipId: requestId(), paymentRequestId: requestId() });

/**
 * Member, then plan, then the payment or due. Each step can be repeated without
 * saving twice, so a retry picks up where the last try stopped: create_member
 * refuses a phone that is already on file, which used to strand the form.
 * shortcut: three calls, not one transaction; move to a server function if gyms report half-saved members.
 */
export async function saveNewMember(
  db: Pick<SupabaseClient, "rpc" | "from">,
  orgId: string,
  input: NewMember,
  saved: SaveProgress,
  today: string = dayKey(),
): Promise<string> {
  if (!saved.memberId) {
    const { data, error } = await db.rpc("create_member", {
      p_organization_id: orgId,
      p_first_name: input.firstName.trim(),
      p_last_name: input.lastName.trim(),
      p_phone: input.phone.trim(),
      p_email: input.email.trim() || null,
      p_date_of_birth: null,
      p_gender: null,
      p_emergency_name: null,
      p_emergency_phone: null,
      p_joined_on: joinedOn(input.start, today),
      p_photo_url: null,
    });
    if (error) throw new Error(error.message || "Could not add the member");
    const id = (data as { id: string } | null)?.id;
    if (!id) throw new Error("Could not add the member");
    saved.memberId = id;
  }
  if (!input.plan) return saved.memberId;

  const { plan, amountMinor, method } = input.plan;
  const { error: planError } = await db.from("member_memberships").insert({
    id: saved.membershipId,
    organization_id: orgId,
    member_id: saved.memberId,
    plan_id: plan.id,
    plan_name: plan.name,
    price_minor: amountMinor,
    start_date: input.start,
    end_date: addDaysKey(input.start, plan.duration_days),
    status: "active",
  });
  // 23505: this same row was saved by an earlier try whose reply was lost.
  if (planError && planError.code !== "23505") throw new Error(planError.message || "Could not save the plan");

  if (amountMinor > 0) {
    const { error } = await db.rpc("record_payment", {
      p_organization_id: orgId,
      p_member_id: saved.memberId,
      p_amount_minor: amountMinor,
      p_method: method ?? "other",
      p_status: method ? "paid" : "pending",
      p_membership_id: saved.membershipId,
      p_invoice_id: null,
      p_paid_on: null,
      p_description: plan.name,
      p_request_id: saved.paymentRequestId,
    });
    if (error) throw new Error(error.message || "Could not save the payment");
  }
  return saved.memberId;
}
