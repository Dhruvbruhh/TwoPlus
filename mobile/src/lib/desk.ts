import { supabase } from "./supabase";
import { dayKey } from "./format";
import { addDaysKey } from "./desk-rules";
export * from "./desk-rules";

/**
 * Front desk in the app: members, renewals and money for owner and staff.
 * Every write is the web desk's own server call (create_member,
 * renew_membership, record_payment) or its exact table write, under the same
 * row-level security, so the app and the web can never disagree on a rupee.
 */

export type PaymentMethod = "cash" | "upi" | "card" | "bank_transfer" | "other";
export const METHODS: { id: PaymentMethod; label: string }[] = [
  { id: "upi", label: "UPI" },
  { id: "cash", label: "Cash" },
  { id: "card", label: "Card" },
  { id: "bank_transfer", label: "Bank" },
];

export type DeskMember = {
  id: string;
  name: string;
  phone: string | null;
  code: string;
  status: string;
  membershipId: string | null;
  planId: string | null;
  planName: string | null;
  endDate: string | null;
  dueMinor: number;
  pending: { id: string; amountMinor: number }[];
};

export type Plan = { id: string; name: string; duration_days: number; price_minor: number };

// ---- Reads ------------------------------------------------------------------

type MemberRow = { id: string; first_name: string; last_name: string | null; phone: string | null; member_code: string; status: string };
type MembershipRow = { id: string; member_id: string; plan_id: string | null; plan_name: string | null; end_date: string; status: string };
type PendingRow = { id: string; member_id: string; amount_minor: number };

/**
 * Everyone the desk can act on, with their latest membership and open dues.
 * shortcut: loads up to 1,000 members in one go, like the web desk; page it
 * when a gym passes that.
 */
export async function listDeskMembers(orgId: string): Promise<DeskMember[]> {
  const [members, memberships, pending] = await Promise.all([
    supabase
      .from("members")
      .select("id, first_name, last_name, phone, member_code, status")
      .eq("organization_id", orgId)
      .neq("status", "archived")
      .order("first_name")
      .limit(1000),
    supabase
      .from("member_memberships")
      .select("id, member_id, plan_id, plan_name, end_date, status")
      .eq("organization_id", orgId)
      .in("status", ["active", "expired", "frozen"])
      .order("end_date", { ascending: false })
      .limit(5000),
    supabase.from("payments").select("id, member_id, amount_minor").eq("organization_id", orgId).eq("status", "pending").limit(2000),
  ]);
  const err = members.error ?? memberships.error ?? pending.error;
  if (err) throw new Error(err.message || "Could not load members");
  const latest = new Map<string, MembershipRow>();
  for (const r of (memberships.data as MembershipRow[]) ?? []) {
    const seen = latest.get(r.member_id);
    if (!seen || r.end_date > seen.end_date) latest.set(r.member_id, r);
  }
  const owed = new Map<string, PendingRow[]>();
  for (const p of (pending.data as PendingRow[]) ?? []) owed.set(p.member_id, [...(owed.get(p.member_id) ?? []), p]);
  return ((members.data as MemberRow[]) ?? [])
    .filter((m) => m.status !== "archived")
    .map((m) => {
      const ms = latest.get(m.id);
      const dues = owed.get(m.id) ?? [];
      return {
        id: m.id,
        name: [m.first_name, m.last_name].filter(Boolean).join(" ") || "Member",
        phone: m.phone,
        code: m.member_code,
        status: m.status,
        membershipId: ms?.id ?? null,
        planId: ms?.plan_id ?? null,
        planName: ms?.plan_name ?? null,
        endDate: ms?.end_date ?? null,
        dueMinor: dues.reduce((sum, p) => sum + p.amount_minor, 0),
        pending: dues.map((p) => ({ id: p.id, amountMinor: p.amount_minor })),
      };
    });
}

export async function listPlans(orgId: string): Promise<Plan[]> {
  const { data, error } = await supabase
    .from("membership_plans")
    .select("id, name, duration_days, price_minor")
    .eq("organization_id", orgId)
    .eq("is_active", true)
    .order("name");
  if (error) throw new Error(error.message || "Could not load plans");
  return (data as Plan[]) ?? [];
}

export type MoneyDay = {
  paid: { id: string; memberId: string; amountMinor: number; method: string }[];
  totalMinor: number;
};

export async function moneyToday(orgId: string): Promise<MoneyDay> {
  const { data, error } = await supabase
    .from("payments")
    .select("id, member_id, amount_minor, method")
    .eq("organization_id", orgId)
    .eq("status", "paid")
    .eq("paid_on", dayKey())
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message || "Could not load today's payments");
  const paid = ((data as { id: string; member_id: string; amount_minor: number; method: string }[]) ?? []).map((p) => ({
    id: p.id,
    memberId: p.member_id,
    amountMinor: p.amount_minor,
    method: p.method,
  }));
  return { paid, totalMinor: paid.reduce((s, p) => s + p.amountMinor, 0) };
}

// ---- Writes -----------------------------------------------------------------

/** record_payment (0018): replaying the request id returns the first payment. */
export async function recordDeskPayment(
  orgId: string,
  input: { memberId: string; membershipId: string | null; amountMinor: number; method: PaymentMethod; requestId: string; description?: string },
) {
  const { error } = await supabase.rpc("record_payment", {
    p_organization_id: orgId,
    p_member_id: input.memberId,
    p_amount_minor: input.amountMinor,
    p_method: input.method,
    p_status: "paid",
    p_membership_id: input.membershipId,
    p_invoice_id: null,
    p_paid_on: null,
    p_description: input.description ?? null,
    p_request_id: input.requestId,
  });
  if (error) throw new Error(error.message || "Could not record the payment");
}

/**
 * Marks an existing pending payment as received, as the web desk does. RLS
 * lets only owner, manager and finance update payments; a refused update
 * returns zero rows, so that is reported instead of a silent success.
 */
export async function settleDeskPayment(paymentId: string, method: PaymentMethod) {
  const { data, error } = await supabase
    .from("payments")
    .update({ status: "paid", method, paid_on: dayKey() })
    .eq("id", paymentId)
    .select("id");
  if (error) throw new Error(error.message || "Could not settle the payment");
  if (!(data as unknown[] | null)?.length) throw new Error("Your role cannot mark payments as received");
}

/** renew_membership (0018): moves the end date and logs the renewal in one transaction. */
export async function renewDeskMembership(
  orgId: string,
  input: { membershipId: string; newEndDate: string; amountMinor: number; requestId: string },
) {
  const { error } = await supabase.rpc("renew_membership", {
    p_organization_id: orgId,
    p_membership_id: input.membershipId,
    p_new_end_date: input.newEndDate,
    p_amount_minor: input.amountMinor,
    p_note: "Renewed from the app",
    p_request_id: input.requestId,
  });
  if (error) throw new Error(error.message || "Could not renew the membership");
}

/** create_member (0006) refuses a duplicate phone or email; then the plan, as the web desk does. */
export async function addDeskMember(
  orgId: string,
  input: { firstName: string; lastName: string; phone: string; email: string; plan: Plan | null; start: string },
): Promise<string> {
  const { data, error } = await supabase.rpc("create_member", {
    p_organization_id: orgId,
    p_first_name: input.firstName.trim(),
    p_last_name: input.lastName.trim(),
    p_phone: input.phone.trim(),
    p_email: input.email.trim() || null,
    p_date_of_birth: null,
    p_gender: null,
    p_emergency_name: null,
    p_emergency_phone: null,
    p_joined_on: input.start,
    p_photo_url: null,
  });
  if (error) throw new Error(error.message || "Could not add the member");
  const id = (data as { id: string } | null)?.id;
  if (!id) throw new Error("Could not add the member");
  if (input.plan) {
    const { error: msError } = await supabase.from("member_memberships").insert({
      organization_id: orgId,
      member_id: id,
      plan_id: input.plan.id,
      plan_name: input.plan.name,
      price_minor: input.plan.price_minor,
      start_date: input.start,
      end_date: addDaysKey(input.start, input.plan.duration_days),
      status: "active",
    });
    if (msError) throw new Error(`Member added, but the plan was not: ${msError.message}`);
  }
  return id;
}
