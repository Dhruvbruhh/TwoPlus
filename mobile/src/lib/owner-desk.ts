import { supabase } from "./supabase";
import { dayKey } from "./format";

/**
 * Owner back office in the app: close the day, plans, expenses and the month
 * at a glance. Same server calls and table writes as the web desk, so the
 * cash variance and every total come from the database, never from the app.
 */

export type DayTotals = {
  cash_minor: number;
  upi_minor: number;
  card_minor: number;
  bank_minor: number;
  other_minor: number;
  pending_minor: number;
  refunded_minor: number;
  expenses_minor: number;
  payment_count: number;
};
export type DayClose = DayTotals & { id: string; business_date: string; counted_cash_minor: number; cash_variance_minor: number; note: string | null; closed_at: string };
export type DayCloseSummary = { business_date: string; today: string; live: DayTotals; close: DayClose | null };

export const EXPENSE_CATEGORIES = ["Rent", "Utilities", "Equipment", "Salaries", "Marketing", "Maintenance", "Other"] as const;

export type OwnerPlan = { id: string; name: string; duration_days: number; price_minor: number; is_active: boolean };
export type Expense = { id: string; category: string; amount_minor: number; expense_date: string; description: string | null };

function fail(error: { message?: string; code?: string } | null, fallback: string): never | void {
  if (!error) return;
  if (error.code === "PGRST202" || /function .* does not exist/i.test(error.message ?? "")) {
    throw new Error("This needs a database update that has not been applied yet.");
  }
  throw new Error(error.message || fallback);
}

/** day_close_summary (0039): live totals for today and the saved close, if any. */
export async function getDayClose(orgId: string): Promise<DayCloseSummary> {
  const { data, error } = await supabase.rpc("day_close_summary", { p_organization_id: orgId, p_date: null });
  fail(error, "Could not load the day's totals");
  return data as DayCloseSummary;
}

/** close_day (0039): saves once; a retry for the same date returns the saved close. */
export async function closeDay(orgId: string, date: string, countedCashMinor: number, note: string): Promise<DayClose> {
  const { data, error } = await supabase.rpc("close_day", {
    p_organization_id: orgId,
    p_date: date,
    p_counted_cash_minor: countedCashMinor,
    p_note: note.trim() || null,
  });
  fail(error, "Could not close the day");
  return data as DayClose;
}

export async function listAllPlans(orgId: string): Promise<OwnerPlan[]> {
  const { data, error } = await supabase
    .from("membership_plans")
    .select("id, name, duration_days, price_minor, is_active")
    .eq("organization_id", orgId)
    .order("name");
  fail(error, "Could not load plans");
  return (data as OwnerPlan[]) ?? [];
}

export async function createPlan(orgId: string, input: { name: string; durationDays: number; priceMinor: number }) {
  const { error } = await supabase.from("membership_plans").insert({
    organization_id: orgId,
    name: input.name.trim(),
    description: null,
    duration_days: input.durationDays,
    price_minor: input.priceMinor,
  });
  fail(error, "Could not create the plan");
}

/** Plans are archived, never deleted: members on them keep their history. */
export async function setPlanActive(planId: string, active: boolean) {
  const { data, error } = await supabase.from("membership_plans").update({ is_active: active }).eq("id", planId).select("id");
  fail(error, "Could not update the plan");
  if (!(data as unknown[] | null)?.length) throw new Error("Only the owner can change plans");
}

export async function listMonthExpenses(orgId: string): Promise<Expense[]> {
  const first = `${dayKey().slice(0, 7)}-01`;
  const { data, error } = await supabase
    .from("expenses")
    .select("id, category, amount_minor, expense_date, description")
    .eq("organization_id", orgId)
    .gte("expense_date", first)
    .order("expense_date", { ascending: false })
    .limit(500);
  fail(error, "Could not load expenses");
  return (data as Expense[]) ?? [];
}

export async function createExpense(orgId: string, input: { category: string; amountMinor: number; description: string }) {
  const { data: user } = await supabase.auth.getUser();
  const { error } = await supabase.from("expenses").insert({
    organization_id: orgId,
    branch_id: null,
    category: input.category,
    description: input.description.trim() || null,
    amount_minor: input.amountMinor,
    expense_date: dayKey(),
    recorded_by: user.user?.id ?? null,
  });
  fail(error, "Could not save the expense");
}

export type MonthGlance = { collectedMinor: number; lastMonthMinor: number; expensesMinor: number; newMembers: number };

/** This month against last month, from confirmed payments only. */
export async function monthGlance(orgId: string): Promise<MonthGlance> {
  const today = dayKey();
  const first = `${today.slice(0, 7)}-01`;
  const prev = new Date(`${first}T00:00:00`);
  prev.setMonth(prev.getMonth() - 1);
  const prevFirst = dayKey(prev);
  const [paid, spent, joined] = await Promise.all([
    supabase.from("payments").select("amount_minor, paid_on").eq("organization_id", orgId).eq("status", "paid").gte("paid_on", prevFirst).limit(5000),
    supabase.from("expenses").select("amount_minor").eq("organization_id", orgId).gte("expense_date", first).limit(2000),
    supabase.from("members").select("id", { count: "exact", head: true }).eq("organization_id", orgId).gte("joined_on", first),
  ]);
  fail(paid.error ?? spent.error ?? joined.error, "Could not load the month");
  const rows = (paid.data as { amount_minor: number; paid_on: string }[]) ?? [];
  return {
    collectedMinor: rows.filter((p) => p.paid_on >= first).reduce((s, p) => s + p.amount_minor, 0),
    lastMonthMinor: rows.filter((p) => p.paid_on < first).reduce((s, p) => s + p.amount_minor, 0),
    expensesMinor: ((spent.data as { amount_minor: number }[]) ?? []).reduce((s, e) => s + e.amount_minor, 0),
    newMembers: joined.count ?? 0,
  };
}
