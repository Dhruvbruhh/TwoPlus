// Typed data-access layer. Every query is organization-scoped explicitly;
// RLS enforces the same scoping server-side as the security boundary.
import { removeStoredFiles } from "./stored-files";
import { getSupabase } from "./supabase";
import type {
  AppNotification,
  AttendanceRecord,
  Branch,
  ClassBookingRow,
  DashboardStats,
  DietMealWithItems,
  DietPlan,
  DietPlanListRow,
  Enquiry,
  Expense,
  FitnessMeasurement,
  GymClass,
  Invoice,
  InvoiceListRow,
  WaitlistRow,
  FollowUp,
  Member,
  MemberInternalNote,
  MemberMembership,
  MembershipPlan,
  MembershipRenewal,
  OrgContext,
  OrgMemberRow,
  OrgRole,
  Payment,
  PaymentMethod,
  PayrollEntry,
  ReportMonth,
  StaffCompensation,
  StaffInvite,
  StaffMember,
  WorkoutExercise,
  WorkoutPlan,
  WorkoutPlanListRow,
  DayClose,
  DayCloseSummary,
} from "./types";
import { dayKey } from "./types";

function err(message: string): Error {
  return new Error(message);
}

function throwIf(error: { message: string } | null, fallback: string) {
  if (error) throw err(error.message || fallback);
}

// The database does not have this function (or this signature) yet: the
// migration that adds it has not been applied. Callers fall back to the
// previous path so the live workspace keeps working until it is.
function missingFunction(error: { code?: string; message?: string } | null) {
  return !!error && (error.code === "PGRST202" || error.code === "42883");
}

// create_member writes members.photo_url, which only exists after 0005.
// PostgREST reports an unknown column in a write as PGRST204, before Postgres sees it.
function missingColumn(error: { code?: string } | null) {
  return !!error && (error.code === "42703" || error.code === "PGRST204");
}

// This project's PostgREST rejects aggregate functions ("PGRST123: Use of
// aggregate functions is not allowed"), so a total is summed in the browser
// from the rows themselves. A single `.limit(10_000)` would then silently
// under-report a busy gym: 200 visits a day is 36,000 rows in six months, and
// the sum would quietly stop at ten thousand. Page until a short page arrives
// instead. Callers must order by a unique column so pages cannot overlap.
const PAGE_SIZE = 1000;

async function selectAll<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{
    data: unknown;
    error: { message: string } | null;
  }>,
  fallback: string,
  limit = Infinity,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const size = Math.min(PAGE_SIZE, limit - from);
    const { data, error } = await fetchPage(from, from + size - 1);
    throwIf(error, fallback);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE || rows.length >= limit) return rows;
  }
}

// ---------------------------------------------------------------------------
// Onboarding
// ---------------------------------------------------------------------------

export async function createOrganization(input: {
  name: string;
  phone?: string;
  address?: string;
  timezone?: string;
  branchName?: string;
}): Promise<string> {
  const { data, error } = await getSupabase().rpc("create_organization", {
    p_name: input.name,
    p_phone: input.phone || null,
    p_address: input.address || null,
    p_timezone: input.timezone || "Asia/Kolkata",
    p_branch_name: input.branchName || null,
  });
  throwIf(error, "Could not create the gym organization");
  return data as string;
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export type ListMembersOptions = {
  status?: "active" | "suspended" | "archived";
};

export async function listMembers(
  orgId: string,
  options: ListMembersOptions = {},
): Promise<Member[]> {
  const [members, health] = await Promise.all([
    selectAll<Member>((from, to) => {
      let q = getSupabase()
        .from("members")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .order("id");
      if (options.status) q = q.eq("status", options.status);
      return q.range(from, to);
    }, "Could not load members"),
    listMemberHealth(orgId),
  ]);
  return members.map((m) => ({ ...m, ...health.get(m.id) }));
}

// Health flags live apart from the member row so only owners, managers and
// trainers read them (migration 0033). Other roles get no rows, not an error.
async function listMemberHealth(orgId: string) {
  type Row = Pick<Member, "health_flags" | "clearance_date"> & { member_id: string };
  const rows = await selectAll<Row>(async (from, to) => {
    const page = await getSupabase()
      .from("member_health")
      .select("member_id, health_flags, clearance_date")
      .eq("organization_id", orgId)
      .order("member_id")
      .range(from, to);
    // Before 0033 the flags are still on the member row itself.
    const missing = page.error?.code === "PGRST205" || page.error?.code === "42P01";
    return missing ? { data: [], error: null } : page;
  }, "Could not load health details");
  return new Map(rows.map(({ member_id, ...rest }) => [member_id, rest]));
}

export async function createMember(
  orgId: string,
  input: {
    first_name: string;
    last_name?: string;
    email?: string;
    phone: string;
    date_of_birth?: string;
    gender?: "male" | "female" | "other";
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    joined_on?: string;
    member_code?: string;
    photo_url?: string;
  },
): Promise<Member> {
  const supabase = getSupabase();
  // Preferred path: create_member (0006) refuses a duplicate phone/email and
  // numbers the code from a locked counter, so a double submit cannot make a
  // second member. A custom code still goes through the direct insert.
  if (!input.member_code?.trim()) {
    const rpc = await supabase.rpc("create_member", {
      p_organization_id: orgId,
      p_first_name: input.first_name.trim(),
      p_last_name: input.last_name?.trim() || "",
      p_phone: input.phone.trim(),
      p_email: input.email?.trim() || null,
      p_date_of_birth: input.date_of_birth || null,
      p_gender: input.gender ?? null,
      p_emergency_name: input.emergency_contact_name || null,
      p_emergency_phone: input.emergency_contact_phone || null,
      p_joined_on: input.joined_on || null,
      p_photo_url: input.photo_url?.trim() || null,
    });
    if (!rpc.error) return rpc.data as Member;
    if (!missingFunction(rpc.error) && !missingColumn(rpc.error)) {
      throwIf(rpc.error, "Could not create the member");
    }
  }
  const code =
    input.member_code?.trim() ||
    `GYM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const { data, error } = await supabase
    .from("members")
    .insert({
      organization_id: orgId,
      member_code: code,
      first_name: input.first_name.trim(),
      last_name: input.last_name?.trim() || "",
      email: input.email?.trim() || null,
      phone: input.phone.trim(),
      date_of_birth: input.date_of_birth || null,
      gender: input.gender ?? null,
      emergency_contact_name: input.emergency_contact_name || null,
      emergency_contact_phone: input.emergency_contact_phone || null,
      joined_on: input.joined_on || dayKey(),
      // Omitted unless set, so workspaces without migration 0005 keep working.
      ...(input.photo_url?.trim() ? { photo_url: input.photo_url.trim() } : {}),
    })
    .select("*")
    .single();
  throwIf(error, "Could not create the member");
  return data as Member;
}

// Workspace appearance. The "org update owner" RLS policy already permits this
// for owners; staff get a silent 0-row update, which we surface as an error.
export async function saveOrganizationTheme(
  orgId: string,
  theme: { mode: string },
): Promise<void> {
  const { data, error } = await getSupabase()
    .from("organizations")
    .update({
      theme_mode: theme.mode,
    })
    .eq("id", orgId)
    .select("id");
  throwIf(error, "Could not save the workspace appearance");
  if (!data || data.length === 0) {
    throw err("Only the workspace owner can change its appearance.");
  }
}

// Gym profile: name, phone, address and logo live on the organization row.
// The logo column arrives in migration 0023; until it is applied, the rest of
// the profile still saves.
export async function updateOrganization(
  orgId: string,
  patch: {
    name?: string;
    phone?: string | null;
    address?: string | null;
    logo_url?: string | null;
  },
): Promise<void> {
  const { logo_url, ...rest } = patch;
  const write = async (body: Record<string, unknown>) => {
    const { data, error } = await getSupabase()
      .from("organizations")
      .update(body)
      .eq("id", orgId)
      .select("id");
    throwIf(error, "Could not save the gym details");
    if (!data || data.length === 0) {
      throw err("Only the workspace owner can change the gym details.");
    }
  };
  if (!logo_url) {
    await write(rest);
    return;
  }
  const { data, error } = await getSupabase()
    .from("organizations")
    .update({ ...rest, logo_url })
    .eq("id", orgId)
    .select("id");
  if (error && missingColumn(error)) {
    await write(rest);
    return;
  }
  throwIf(error, "Could not save the gym details");
  if (!data || data.length === 0) {
    throw err("Only the workspace owner can change the gym details.");
  }
}

// The state comes from the GSTIN itself: its first two digits are the state code.
export async function saveGstDetails(
  orgId: string,
  input: { gstin: string | null; legal_name: string | null },
): Promise<void> {
  const { data, error } = await getSupabase()
    .from("organizations")
    .update({ ...input, state_code: input.gstin?.slice(0, 2) ?? null })
    .eq("id", orgId)
    .select("id");
  if (missingColumn(error)) {
    throw err("GST needs migration 0027, which has not been applied to this database yet.");
  }
  throwIf(error, "Could not save the GST details");
  if (!data?.length) throw err("Only the workspace owner can change the GST details.");
}

export async function updateMember(
  memberId: string,
  patch: Partial<
    Pick<
      Member,
      | "first_name"
      | "last_name"
      | "email"
      | "phone"
      | "status"
      | "notes"
      | "date_of_birth"
      | "photo_url"
      | "trainer_id"
      | "guardian_name"
      | "guardian_phone"
      | "guardian_consent_at"
      | "goal"
      | "health_flags"
      | "clearance_date"
      | "diet_preference"
    >
  >,
): Promise<void> {
  // An empty photo is dropped rather than written as null, so a workspace
  // without migration 0005 can still edit every other field.
  const { photo_url, ...rest } = patch;
  const body = photo_url ? { ...rest, photo_url } : rest;
  let { error } = await getSupabase()
    .from("members")
    .update(body)
    .eq("id", memberId);
  // Goal/safety columns arrive in migration 0024. If it is not applied yet,
  // save the rest of the edit and drop the new fields instead of failing.
  if (error && missingColumn(error)) {
    const fallback: Record<string, unknown> = { ...body };
    delete fallback.goal;
    delete fallback.health_flags;
    delete fallback.clearance_date;
    delete fallback.diet_preference;
    const retry = await getSupabase()
      .from("members")
      .update(fallback)
      .eq("id", memberId);
    error = retry.error;
  }
  throwIf(error, "Could not update the member");
}

/**
 * Saves goal, health flags and clearance through a narrow RPC so a trainer can
 * edit them on their own members without a blanket members-update policy.
 * Falls back to a normal update for owner/manager/receptionist workspaces that
 * have not applied migration 0024 yet.
 */
export async function saveMemberGoal(
  memberId: string,
  input: {
    goal: string | null;
    healthFlags: string[];
    clearanceDate: string | null;
    dietPreference?: string | null;
  },
): Promise<void> {
  if (input.dietPreference !== undefined) {
    const diet = await getSupabase().rpc("set_member_diet_preference", {
      p_member_id: memberId,
      p_diet_preference: input.dietPreference,
    });
    // Before migration 0025 the preference has nowhere to live; skip it.
    if (diet.error && !missingFunction(diet.error)) {
      throwIf(diet.error, "Could not save the diet preference");
    }
  }
  const rpc = await getSupabase().rpc("set_member_safety", {
    p_member_id: memberId,
    p_goal: input.goal,
    p_health_flags: input.healthFlags,
    p_clearance_date: input.clearanceDate,
  });
  if (!rpc.error) return;
  if (!missingFunction(rpc.error)) throwIf(rpc.error, "Could not save the goal");
  await updateMember(memberId, {
    goal: input.goal,
    health_flags: input.healthFlags,
    clearance_date: input.clearanceDate,
  });
}

// ---------------------------------------------------------------------------
// Membership plans & member memberships
// ---------------------------------------------------------------------------

export async function listPlans(
  orgId: string,
  options: { includeInactive?: boolean } = {},
): Promise<MembershipPlan[]> {
  let q = getSupabase()
    .from("membership_plans")
    .select("*")
    .eq("organization_id", orgId);
  if (!options.includeInactive) q = q.eq("is_active", true);
  const { data, error } = await q.order("name");
  throwIf(error, "Could not load membership plans");
  return (data ?? []) as MembershipPlan[];
}

export async function createPlan(
  orgId: string,
  input: {
    name: string;
    duration_days: number;
    price_minor: number;
    description?: string;
    tax_rate_bp?: number;
    sac_code?: string | null;
  },
): Promise<MembershipPlan> {
  const { data, error } = await getSupabase()
    .from("membership_plans")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      description: input.description || null,
      duration_days: input.duration_days,
      price_minor: input.price_minor,
      // Undefined fields are dropped from the request, so this is safe before 0027.
      tax_rate_bp: input.tax_rate_bp,
      sac_code: input.sac_code,
    })
    .select("*")
    .single();
  throwIf(error, "Could not create the plan");
  return data as MembershipPlan;
}

export async function updatePlan(
  planId: string,
  patch: Partial<
    Pick<
      MembershipPlan,
      | "name"
      | "description"
      | "duration_days"
      | "price_minor"
      | "is_active"
      | "tax_rate_bp"
      | "sac_code"
    >
  >,
): Promise<void> {
  const { error } = await getSupabase()
    .from("membership_plans")
    .update(patch)
    .eq("id", planId);
  throwIf(error, "Could not update the plan");
}

export async function listMembershipsForMember(
  orgId: string,
  memberId: string,
): Promise<MemberMembership[]> {
  const { data, error } = await getSupabase()
    .from("member_memberships")
    .select("*")
    .eq("organization_id", orgId)
    .eq("member_id", memberId)
    .order("end_date", { ascending: false });
  throwIf(error, "Could not load memberships");
  return (data ?? []) as MemberMembership[];
}

export async function listMemberships(
  orgId: string,
  options: { expiringWithinDays?: number } = {},
): Promise<MemberMembership[]> {
  return selectAll<MemberMembership>((from, to) => {
    let q = getSupabase()
      .from("member_memberships")
      .select("*")
      .eq("organization_id", orgId)
      .order("end_date", { ascending: true })
      .order("id");
    if (options.expiringWithinDays != null) {
      const until = new Date();
      until.setDate(until.getDate() + options.expiringWithinDays);
      q = q.gte("end_date", dayKey())
        .lte("end_date", dayKey(until));
    }
    return q.range(from, to);
  }, "Could not load memberships");
}

// `id` makes a retry safe: the same id writes the same row again, with the
// form's latest values, instead of giving the member the plan twice.
export async function assignMembership(
  orgId: string,
  input: {
    id: string;
    member_id: string;
    plan_id: string;
    plan_name: string;
    price_minor: number;
    start_date: string;
    end_date: string;
  },
): Promise<MemberMembership> {
  const { data, error } = await getSupabase()
    .from("member_memberships")
    .upsert({
      id: input.id,
      organization_id: orgId,
      member_id: input.member_id,
      plan_id: input.plan_id,
      plan_name: input.plan_name,
      price_minor: input.price_minor,
      start_date: input.start_date,
      end_date: input.end_date,
      status: "active",
    })
    .select("*")
    .single();
  throwIf(error, "Could not assign the membership");
  return data as MemberMembership;
}

// A renewal moves the end date and logs what changed in one server
// transaction (renew_membership, 0018). The request id makes a retried submit
// return the first result instead of renewing twice. There is no client-side
// fallback: two separate writes could leave a date with no history row.
export async function updateMembershipExpiry(
  membershipId: string,
  endDate: string,
  opts: { amount_minor?: number; note?: string; request_id?: string } = {},
): Promise<void> {
  const supabase = getSupabase();
  const { data: current, error: readError } = await supabase
    .from("member_memberships")
    .select("organization_id, end_date")
    .eq("id", membershipId)
    .single();
  throwIf(readError, "Could not load the membership");
  if (!current) throw err("That membership no longer exists");
  const { error } = await supabase.rpc("renew_membership", {
    p_organization_id: current.organization_id,
    p_membership_id: membershipId,
    p_new_end_date: endDate,
    p_amount_minor: opts.amount_minor ?? 0,
    p_note: opts.note?.trim() || null,
    p_request_id: opts.request_id ?? null,
  });
  if (missingFunction(error)) {
    throw err(
      "Renewing a membership needs the transactional renewal function. Migration 0018 has not been applied to this database yet.",
    );
  }
  throwIf(error, "Could not renew the membership");
}

export async function listRenewals(
  orgId: string,
  memberId: string,
  limit = 20,
): Promise<MembershipRenewal[]> {
  const { data, error } = await getSupabase()
    .from("membership_renewals")
    .select("*")
    .eq("organization_id", orgId)
    .eq("member_id", memberId)
    .order("created_at", { ascending: false })
    .limit(limit);
  throwIf(error, "Could not load the renewal history");
  return (data ?? []) as MembershipRenewal[];
}

// Freezing records the date, so resuming can add the paused days back to the
// end date (0028). Writing the status directly would cost the member those days.
export async function freezeMembership(membershipId: string): Promise<void> {
  const { error } = await getSupabase().rpc("freeze_membership", {
    p_membership_id: membershipId,
  });
  if (missingFunction(error)) {
    throw err("Freezing needs migration 0028, which has not been applied to this database yet.");
  }
  throwIf(error, "Could not freeze the membership");
}

export async function resumeMembership(membershipId: string): Promise<void> {
  const { error } = await getSupabase().rpc("resume_membership", {
    p_membership_id: membershipId,
  });
  if (missingFunction(error)) {
    throw err("Unfreezing needs migration 0028, which has not been applied to this database yet.");
  }
  // 22000: frozen before 0028, so there is no freeze date to count days from.
  if (error?.code === "22000") {
    const { error: updateError } = await getSupabase()
      .from("member_memberships")
      .update({ status: "active" })
      .eq("id", membershipId)
      .eq("status", "frozen");
    throwIf(updateError, "Could not unfreeze the membership");
    return;
  }
  throwIf(error, "Could not unfreeze the membership");
}

// Staff-only notes. RLS restricts both read and write to owner and manager, so
// other roles get an empty list rather than an error.
export async function listInternalNotes(
  orgId: string,
  memberId: string,
  limit = 20,
): Promise<MemberInternalNote[]> {
  const { data, error } = await getSupabase()
    .from("member_internal_notes")
    .select("id, member_id, body, created_at")
    .eq("organization_id", orgId)
    .eq("member_id", memberId)
    .order("created_at", { ascending: false })
    .limit(limit);
  throwIf(error, "Could not load the internal notes");
  return (data ?? []) as MemberInternalNote[];
}

export async function addInternalNote(
  orgId: string,
  memberId: string,
  body: string,
): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const { error } = await supabase.from("member_internal_notes").insert({
    organization_id: orgId,
    member_id: memberId,
    body: body.trim(),
    created_by: userData.user?.id ?? null,
  });
  throwIf(error, "Could not save the note");
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export async function listPayments(
  orgId: string,
  options: {
    status?: Payment["status"];
    memberId?: string;
    limit?: number;
  } = {},
): Promise<Payment[]> {
  const page = (from: number, to: number) => {
    let q = getSupabase()
      .from("payments")
      .select("*")
      .eq("organization_id", orgId)
      .order("paid_on", { ascending: false })
      .order("id");
    if (options.status) q = q.eq("status", options.status);
    if (options.memberId) q = q.eq("member_id", options.memberId);
    return q.range(from, to);
  };
  return selectAll<Payment>(page, "Could not load payments", options.limit);
}

// Records a manually-verified payment. Online gateway capture is intentionally
// not simulated: status reflects what staff actually recorded.
export async function recordPayment(
  orgId: string,
  input: {
    member_id: string;
    membership_id?: string | null;
    invoice_id?: string | null;
    amount_minor: number;
    method: PaymentMethod;
    status: Payment["status"];
    paid_on?: string;
    description?: string;
    request_id?: string;
  },
): Promise<Payment> {
  const supabase = getSupabase();
  // 0018: replaying the same request id returns the first payment, so a
  // timeout followed by a second tap cannot credit the member twice.
  const rpc = await supabase.rpc("record_payment", {
    p_organization_id: orgId,
    p_member_id: input.member_id,
    p_amount_minor: input.amount_minor,
    p_method: input.method,
    p_status: input.status,
    p_membership_id: input.membership_id ?? null,
    p_invoice_id: input.invoice_id ?? null,
    p_paid_on: input.paid_on || null,
    p_description: input.description || null,
    p_request_id: input.request_id ?? null,
  });
  if (!rpc.error) return rpc.data as Payment;
  if (!missingFunction(rpc.error)) throwIf(rpc.error, "Could not record the payment");
  // shortcut: pre-0018 databases take the direct insert, which has no replay
  // guard; apply 0018 before relying on retry safety.
  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("payments")
    .insert({
      organization_id: orgId,
      member_id: input.member_id,
      membership_id: input.membership_id ?? null,
      invoice_id: input.invoice_id ?? null,
      amount_minor: input.amount_minor,
      method: input.method,
      status: input.status,
      paid_on: input.paid_on || dayKey(),
      description: input.description || null,
      recorded_by: userData.user?.id ?? null,
    })
    .select("*")
    .single();
  throwIf(error, "Could not record the payment");
  return data as Payment;
}

// Marks an already-recorded pending payment as received. There is no gateway:
// staff confirm the money arrived, and this only changes what the workspace says.
// RLS limits payment updates to owner, manager and finance, so a receptionist
// gets a policy error rather than a silent no-op — hence the zero-row check.
export async function settlePayment(
  paymentId: string,
  input: { method: PaymentMethod; paid_on?: string },
): Promise<void> {
  const { data, error } = await getSupabase()
    .from("payments")
    .update({
      status: "paid",
      method: input.method,
      paid_on: input.paid_on || dayKey(),
    })
    .eq("id", paymentId)
    .select("id");
  throwIf(error, "Could not settle the payment");
  if (!data?.length) throw err("You cannot settle this payment");
}

/** Refunds a whole confirmed payment; a retry returns the refund already made. */
export async function refundPayment(paymentId: string, reason: string): Promise<void> {
  const { error } = await getSupabase().rpc("refund_payment", {
    p_payment_id: paymentId,
    p_reason: reason,
  });
  if (missingFunction(error)) {
    throw err("Refunds need migration 0041, which has not been applied to this database yet.");
  }
  throwIf(error, "Could not refund the payment");
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

export async function listAttendance(
  orgId: string,
  options: { since?: string; limit?: number } = {},
): Promise<AttendanceRecord[]> {
  const page = (from: number, to: number) => {
    let q = getSupabase()
      .from("attendance")
      .select("*")
      .eq("organization_id", orgId)
      .order("check_in", { ascending: false })
      .order("id");
    if (options.since) q = q.gte("check_in", options.since);
    return q.range(from, to);
  };
  return selectAll<AttendanceRecord>(page, "Could not load attendance", options.limit);
}

export async function checkInMember(
  orgId: string,
  memberId: string,
  branchId?: string | null,
): Promise<AttendanceRecord> {
  const { data, error } = await getSupabase()
    .from("attendance")
    .insert({
      organization_id: orgId,
      member_id: memberId,
      branch_id: branchId ?? null,
      method: "manual",
    })
    .select("*")
    .single();
  if (error) {
    if (error.message?.includes("attendance_open_checkin_idx")) {
      throw err("This member already has an open check-in");
    }
    throw err(error.message || "Could not record the check-in");
  }
  return data as AttendanceRecord;
}

export async function checkOutMember(attendanceId: string): Promise<void> {
  // RLS can silently filter the row out (a role without the update policy
  // writes zero rows without erroring), so count what actually changed.
  const { data, error } = await getSupabase()
    .from("attendance")
    .update({ check_out: new Date().toISOString() })
    .eq("id", attendanceId)
    .select("id");
  throwIf(error, "Could not record the check-out");
  if (!data?.length) throw err("Could not record the check-out: no open check-in found");
}

// Recent visits for the member drawer. Reads only that member's rows.
export async function listMemberAttendance(
  orgId: string,
  memberId: string,
  limit = 10,
): Promise<AttendanceRecord[]> {
  const { data, error } = await getSupabase()
    .from("attendance")
    .select("*")
    .eq("organization_id", orgId)
    .eq("member_id", memberId)
    .order("check_in", { ascending: false })
    .limit(limit);
  throwIf(error, "Could not load this member's attendance");
  return (data ?? []) as AttendanceRecord[];
}

// ---------------------------------------------------------------------------
// Enquiries
// ---------------------------------------------------------------------------

export async function listEnquiries(
  orgId: string,
  options: { status?: Enquiry["status"] } = {},
): Promise<Enquiry[]> {
  return selectAll<Enquiry>((from, to) => {
    let q = getSupabase()
      .from("enquiries")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .order("id");
    if (options.status) q = q.eq("status", options.status);
    return q.range(from, to);
  }, "Could not load enquiries");
}

export async function createEnquiry(
  orgId: string,
  input: {
    name: string;
    phone: string;
    email?: string;
    interest?: string;
    source?: Enquiry["source"];
    follow_up_date?: string;
    notes?: string;
  },
): Promise<Enquiry> {
  const { data, error } = await getSupabase()
    .from("enquiries")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || null,
      interest: input.interest || null,
      source: input.source ?? "walk_in",
      follow_up_date: input.follow_up_date || null,
      notes: input.notes || null,
    })
    .select("*")
    .single();
  throwIf(error, "Could not create the enquiry");
  return data as Enquiry;
}

export async function updateEnquiry(
  enquiryId: string,
  patch: Partial<Pick<Enquiry, "status" | "follow_up_date" | "notes" | "converted_member_id">>,
): Promise<void> {
  const { error } = await getSupabase()
    .from("enquiries")
    .update(patch)
    .eq("id", enquiryId);
  throwIf(error, "Could not update the enquiry");
}

export async function bookTrial(enquiryId: string, trialAt: string): Promise<void> {
  const { error } = await getSupabase().rpc("book_trial", {
    p_enquiry_id: enquiryId,
    p_trial_at: trialAt,
  });
  if (missingFunction(error)) {
    throw err("Booking a trial needs migration 0029, which has not been applied to this database yet.");
  }
  throwIf(error, "Could not book the trial");
}

export async function markEnquiryLost(enquiryId: string, reason: string): Promise<void> {
  const { error } = await getSupabase().rpc("mark_enquiry_lost", {
    p_enquiry_id: enquiryId,
    p_reason: reason,
  });
  if (missingFunction(error)) {
    throw err("Saving a lost reason needs migration 0029, which has not been applied to this database yet.");
  }
  throwIf(error, "Could not mark the enquiry lost");
}

const FOLLOW_UP_COLUMNS = "id, enquiry_id, due_at, done_at, outcome";
const noFollowUpTable = (error: { code?: string } | null) =>
  error?.code === "PGRST205" || error?.code === "42P01";

// One lead's follow-ups, oldest first. Null until migration 0029 is applied.
export async function listFollowUps(enquiryId: string): Promise<FollowUp[] | null> {
  const { data, error } = await getSupabase()
    .from("enquiry_follow_ups")
    .select(FOLLOW_UP_COLUMNS)
    .eq("enquiry_id", enquiryId)
    .order("due_at")
    .order("created_at");
  if (noFollowUpTable(error)) return null;
  throwIf(error, "Could not load the follow-ups");
  return (data ?? []) as FollowUp[];
}

// Every follow-up still to do in the gym. Null until migration 0029 is applied.
export async function listOpenFollowUps(orgId: string): Promise<FollowUp[] | null> {
  const { data, error } = await getSupabase()
    .from("enquiry_follow_ups")
    .select(FOLLOW_UP_COLUMNS)
    .eq("organization_id", orgId)
    .is("done_at", null)
    .order("due_at")
    .limit(1000);
  if (noFollowUpTable(error)) return null;
  throwIf(error, "Could not load the follow-ups");
  return (data ?? []) as FollowUp[];
}

export async function scheduleFollowUp(enquiryId: string, dueAt: string): Promise<void> {
  const { error } = await getSupabase().rpc("schedule_follow_up", {
    p_enquiry_id: enquiryId,
    p_due_at: dueAt,
  });
  // Before 0029 there is no history table, so keep the date on the lead as before.
  if (missingFunction(error))
    return updateEnquiry(enquiryId, { status: "follow_up", follow_up_date: dueAt.slice(0, 10) });
  throwIf(error, "Could not book the follow-up");
}

export async function completeFollowUp(followUpId: string, outcome: string): Promise<void> {
  const { error } = await getSupabase().rpc("complete_follow_up", {
    p_follow_up_id: followUpId,
    p_outcome: outcome,
  });
  if (missingFunction(error)) {
    throw err("Closing a follow-up needs migration 0029, which has not been applied to this database yet.");
  }
  throwIf(error, "Could not mark the follow-up done");
}

// Creates (or re-links) the member, assigns the optional plan and marks the
// enquiry converted in one transaction (0018/0022). The operation id makes a
// retry return the same member. There is no multi-step fallback: a failure
// halfway through would leave a member with no linked enquiry.
export async function convertEnquiry(input: {
  enquiry_id: string;
  first_name?: string;
  last_name?: string;
  plan_id?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  request_id?: string;
}): Promise<Member> {
  const { data, error } = await getSupabase().rpc("convert_enquiry", {
    p_enquiry_id: input.enquiry_id,
    p_first_name: input.first_name ?? null,
    p_last_name: input.last_name ?? null,
    p_plan_id: input.plan_id ?? null,
    p_start_date: input.start_date ?? null,
    p_end_date: input.end_date ?? null,
    p_request_id: input.request_id ?? null,
  });
  if (missingFunction(error)) {
    throw err(
      "Converting an enquiry needs the transactional conversion function. Migration 0022 has not been applied to this database yet.",
    );
  }
  throwIf(error, "Could not convert the enquiry");
  return data as Member;
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

export async function listStaff(orgId: string): Promise<StaffMember[]> {
  const { data, error } = await getSupabase()
    .from("staff")
    .select("*")
    .eq("organization_id", orgId)
    .order("name");
  throwIf(error, "Could not load staff");
  return (data ?? []) as StaffMember[];
}

export async function createStaffMember(
  orgId: string,
  input: {
    name: string;
    phone: string;
    email?: string;
    job_role: string;
    branch_id?: string | null;
    joined_on?: string;
  },
): Promise<StaffMember> {
  const { data, error } = await getSupabase()
    .from("staff")
    .insert({
      organization_id: orgId,
      branch_id: input.branch_id ?? null,
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || null,
      job_role: input.job_role.trim() || "Trainer",
      joined_on: input.joined_on || dayKey(),
    })
    .select("*")
    .single();
  throwIf(error, "Could not add the staff member");
  return data as StaffMember;
}

// ---------------------------------------------------------------------------
// Payroll (0030): RLS returns rows to owner and finance only
// ---------------------------------------------------------------------------

// PGRST205 / 42P01: the table is not there, PGRST202 / 42883: the function.
function throwIfPayroll(error: { code?: string; message: string } | null, fallback: string) {
  if (missingFunction(error) || error?.code === "PGRST205" || error?.code === "42P01") {
    throw err("Payroll needs migration 0030, which has not been applied to this database yet.");
  }
  throwIf(error, fallback);
}

export async function listStaffCompensation(orgId: string): Promise<StaffCompensation[]> {
  const { data, error } = await getSupabase()
    .from("staff_compensation")
    .select("staff_id, base_salary_minor")
    .eq("organization_id", orgId);
  throwIfPayroll(error, "Could not load salaries");
  return (data ?? []) as StaffCompensation[];
}

export async function saveStaffSalary(
  orgId: string,
  staffId: string,
  baseSalaryMinor: number,
): Promise<void> {
  const { error } = await getSupabase()
    .from("staff_compensation")
    .upsert(
      {
        organization_id: orgId,
        staff_id: staffId,
        base_salary_minor: baseSalaryMinor,
        effective_from: dayKey(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "staff_id" },
    );
  throwIfPayroll(error, "Could not save the salary");
}

export async function listPayroll(orgId: string, month: string): Promise<PayrollEntry[]> {
  const { data, error } = await getSupabase()
    .from("payroll_entries")
    .select("id, staff_id, period_month, base_minor, commission_minor, deductions_minor, status, paid_on")
    .eq("organization_id", orgId)
    .eq("period_month", month);
  throwIfPayroll(error, "Could not load payroll");
  return (data ?? []) as PayrollEntry[];
}

export async function generatePayroll(orgId: string, month: string): Promise<number> {
  const { data, error } = await getSupabase().rpc("generate_payroll", {
    p_organization_id: orgId,
    p_month: month,
  });
  throwIfPayroll(error, "Could not create payroll");
  return Number(data ?? 0);
}

export async function updatePayrollDraft(
  entryId: string,
  patch: Pick<PayrollEntry, "base_minor" | "commission_minor" | "deductions_minor">,
): Promise<void> {
  const { data, error } = await getSupabase()
    .from("payroll_entries")
    .update(patch)
    .eq("id", entryId)
    .eq("status", "draft")
    .select("id");
  throwIfPayroll(error, "Could not save the draft");
  // No row matched: somebody approved it while this form was open.
  if (!data?.length) throw err("This entry is no longer a draft. Reload and check it.");
}

export async function approvePayroll(entryId: string): Promise<void> {
  const { error } = await getSupabase().rpc("approve_payroll_entry", { p_entry_id: entryId });
  throwIfPayroll(error, "Could not approve the entry");
}

export async function markPayrollPaid(entryId: string, paidOn: string): Promise<void> {
  const { error } = await getSupabase().rpc("mark_payroll_paid", {
    p_entry_id: entryId,
    p_paid_on: paidOn,
  });
  throwIfPayroll(error, "Could not mark the entry paid");
}

// ---------------------------------------------------------------------------
// Classes
// ---------------------------------------------------------------------------

export async function updateStaffMember(
  staffId: string,
  patch: Partial<
    Pick<
      StaffMember,
      | "name"
      | "phone"
      | "email"
      | "job_role"
      | "employment_status"
      // Written by an owner or manager to tie this record to a real login, so
      // the trainer's own schedule can match it. Null unlinks.
      | "user_id"
    >
  >,
): Promise<void> {
  const { error } = await getSupabase()
    .from("staff")
    .update(patch)
    .eq("id", staffId);
  throwIf(error, "Could not update the team member");
}

export async function listClasses(
  orgId: string,
  options: { upcomingOnly?: boolean } = {},
): Promise<GymClass[]> {
  return selectAll<GymClass>((from, to) => {
    let q = getSupabase()
      .from("classes")
      .select("*")
      .eq("organization_id", orgId)
      .order("starts_at", { ascending: true })
      .order("id");
    if (options.upcomingOnly) q = q.gte("starts_at", new Date().toISOString());
    return q.range(from, to);
  }, "Could not load classes");
}

export async function createClass(
  orgId: string,
  input: {
    name: string;
    starts_at: string;
    capacity: number;
    duration_minutes?: number;
    trainer_id?: string | null;
    branch_id?: string | null;
  },
): Promise<GymClass> {
  const { data, error } = await getSupabase()
    .from("classes")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      starts_at: input.starts_at,
      capacity: input.capacity,
      duration_minutes: input.duration_minutes ?? 60,
      trainer_id: input.trainer_id ?? null,
      branch_id: input.branch_id ?? null,
    })
    .select("*")
    .single();
  throwIf(error, "Could not schedule the class");
  return data as GymClass;
}

// Bookings for every class in one query, so the counts and the attendee names
// come from the same read and cannot disagree.
export async function listClassBookings(
  orgId: string,
): Promise<ClassBookingRow[]> {
  return selectAll<ClassBookingRow>(
    (from, to) =>
      getSupabase()
        .from("class_bookings")
        .select("id, class_id, member_id, status, member:members(first_name, last_name)")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: true })
        .order("id")
        .range(from, to),
    "Could not load class bookings",
  );
}

// The whole gym's queue, oldest first. Empty until migration 0028 is applied, so
// the class list still loads.
export async function listClassWaitlist(orgId: string): Promise<WaitlistRow[]> {
  const { data, error } = await getSupabase()
    .from("class_waitlist")
    .select("id, class_id, member_id")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: true })
    .order("id")
    .limit(1000);
  if (error?.code === "PGRST205" || error?.code === "42P01") return [];
  throwIf(error, "Could not load the waitlist");
  return (data ?? []) as WaitlistRow[];
}

export async function addToClassWaitlist(classId: string, memberId: string): Promise<void> {
  const { error } = await getSupabase().rpc("add_to_class_waitlist", {
    p_class_id: classId,
    p_member_id: memberId,
  });
  if (missingFunction(error)) {
    throw err(
      "That class is full. The waitlist needs migration 0037, which has not been applied to this database yet.",
    );
  }
  throwIf(error, "Could not add the member to the waitlist");
}

export async function removeFromClassWaitlist(waitlistId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from("class_waitlist")
    .delete()
    .eq("id", waitlistId)
    .select("id");
  throwIf(error, "Could not change the waitlist");
  if (!data?.length) {
    throw err("That member is no longer waiting, or your role cannot change the waitlist.");
  }
}

// Cancelled rows are flipped rather than deleted, so a member who drops out and
// rejoins later does not hit the unique (class_id, member_id) constraint.
export async function bookMemberIntoClass(
  orgId: string,
  classId: string,
  memberId: string,
): Promise<void> {
  const { error } = await getSupabase()
    .from("class_bookings")
    .upsert(
      {
        organization_id: orgId,
        class_id: classId,
        member_id: memberId,
        status: "booked",
      },
      { onConflict: "class_id,member_id" },
    );
  throwIf(error, "Could not book the member into that class");
}

// Marking a booking attended is a class-level record only. It deliberately does
// not write an attendance row: that table allows one open check-in per member
// and drives the floor/visit count, so a class sign-in alone must not fabricate
// a gym visit.
export async function setClassBookingStatus(
  bookingId: string,
  status: "booked" | "attended" | "cancelled",
): Promise<void> {
  const { error } = await getSupabase()
    .from("class_bookings")
    .update({ status })
    .eq("id", bookingId);
  throwIf(error, "Could not update that booking");
}

// ---------------------------------------------------------------------------
// Branches
// ---------------------------------------------------------------------------

export async function listBranches(orgId: string): Promise<Branch[]> {
  const { data, error } = await getSupabase()
    .from("branches")
    .select("id, organization_id, name, address, is_primary, is_archived")
    .eq("organization_id", orgId)
    .order("is_primary", { ascending: false })
    .order("name", { ascending: true })
    .limit(100);
  throwIf(error, "Could not load branches");
  return (data ?? []) as Branch[];
}

export async function createBranch(
  orgId: string,
  input: { name: string; address?: string },
): Promise<Branch> {
  const { data, error } = await getSupabase()
    .from("branches")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      address: input.address?.trim() || null,
    })
    .select("*")
    .single();
  throwIf(error, "Could not add the branch");
  return data as Branch;
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

export async function listExpenses(
  orgId: string,
  options: { since?: string } = {},
): Promise<Expense[]> {
  return selectAll<Expense>((from, to) => {
    let q = getSupabase()
      .from("expenses")
      .select("*")
      .eq("organization_id", orgId)
      .order("expense_date", { ascending: false })
      .order("id");
    if (options.since) q = q.gte("expense_date", options.since);
    return q.range(from, to);
  }, "Could not load expenses");
}

export async function createExpense(
  orgId: string,
  input: {
    category: string;
    amount_minor: number;
    expense_date?: string;
    description?: string;
    branch_id?: string | null;
  },
): Promise<Expense> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("expenses")
    .insert({
      organization_id: orgId,
      branch_id: input.branch_id ?? null,
      category: input.category.trim(),
      description: input.description || null,
      amount_minor: input.amount_minor,
      expense_date: input.expense_date || dayKey(),
      recorded_by: userData.user?.id ?? null,
    })
    .select("*")
    .single();
  throwIf(error, "Could not record the expense");
  return data as Expense;
}

// ---------------------------------------------------------------------------
// Team roster & roles
// ---------------------------------------------------------------------------

// Needs migration 0004: profiles is readable only for your own row, so names
// have to come from a definer function rather than a join.
export async function listOrgMembers(orgId: string): Promise<OrgMemberRow[]> {
  const { data, error } = await getSupabase().rpc("list_org_members", {
    p_org_id: orgId,
  });
  throwIf(error, "Could not load the team roster");
  return (data ?? []) as OrgMemberRow[];
}

// RLS allows this for the workspace owner only. A blocked update returns zero
// rows without an error, so treat that as a refusal instead of success.
export async function updateOrgMemberRole(
  orgId: string,
  userId: string,
  role: OrgRole,
): Promise<void> {
  const { data, error } = await getSupabase()
    .from("organization_members")
    .update({ role })
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .select("user_id");
  throwIf(error, "Could not change that role");
  if (!data?.length) {
    throw err("Only the workspace owner can change access roles.");
  }
}

// Removing access also unlinks the staff record, so the person can be invited
// again (migration 0035). RLS allows it for the owner only.
export async function removeOrgMember(orgId: string, userId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from("organization_members")
    .delete()
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .select("user_id");
  throwIf(error, "Could not remove that person's access");
  if (!data?.length) throw err("Only the workspace owner can remove access.");
}

// ---------------------------------------------------------------------------
// Staff invites (migration 0035)
// ---------------------------------------------------------------------------

export async function listStaffInvites(orgId: string): Promise<StaffInvite[]> {
  const { data, error } = await getSupabase()
    .from("staff_invites")
    .select("id, staff_id, email, role, expires_at")
    .eq("organization_id", orgId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  throwIf(error, "Could not load staff invites");
  return (data ?? []) as StaffInvite[];
}

export async function createStaffInvite(
  orgId: string,
  input: { staff_id: string; email: string; role: StaffInvite["role"] },
): Promise<void> {
  const { error } = await getSupabase().rpc("create_staff_invite", {
    p_organization_id: orgId,
    p_staff_id: input.staff_id,
    p_email: input.email,
    p_role: input.role,
  });
  throwIf(error, "Could not create the invite");
}

export async function revokeStaffInvite(inviteId: string): Promise<void> {
  const { error } = await getSupabase().rpc("revoke_staff_invite", {
    p_invite_id: inviteId,
  });
  throwIf(error, "Could not cancel the invite");
}

// ---------------------------------------------------------------------------
// In-app reminders (notifications)
// ---------------------------------------------------------------------------

// Needs the INSERT policy from migration 0004 before anything can be created.
export async function listNotifications(orgId: string): Promise<AppNotification[]> {
  const { data, error } = await getSupabase()
    .from("notifications")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(100);
  throwIf(error, "Could not load reminders");
  return (data ?? []) as AppNotification[];
}

export async function createNotification(
  orgId: string,
  input: {
    user_id: string;
    title: string;
    body?: string;
    type?: AppNotification["type"];
  },
): Promise<void> {
  const { error } = await getSupabase()
    .from("notifications")
    .insert({
      organization_id: orgId,
      user_id: input.user_id,
      title: input.title.trim(),
      body: input.body?.trim() || null,
      type: input.type ?? "task",
    });
  throwIf(error, "Could not create the reminder");
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await getSupabase()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);
  throwIf(error, "Could not mark the reminder as read");
}

// ---------------------------------------------------------------------------
// Monthly reports
// ---------------------------------------------------------------------------

// Aggregates the last N calendar months from rows that exist. Nothing is
// projected or estimated: an empty month simply sums to zero.
export async function loadMonthlyReports(
  orgId: string,
  months = 6,
): Promise<ReportMonth[]> {
  const supabase = getSupabase();
  const first = new Date();
  first.setDate(1);
  first.setMonth(first.getMonth() - (months - 1));
  const since = dayKey(first);
  const sinceInstant = new Date(`${since}T00:00:00`).toISOString();

  const [payments, expenses, attendance, members, renewals] = await Promise.all([
    selectAll<{ amount_minor: number; status: string; paid_on: string }>(
      (from, to) =>
        supabase
          .from("payments")
          .select("id, amount_minor, status, paid_on")
          .eq("organization_id", orgId)
          .gte("paid_on", since)
          .order("id")
          .range(from, to),
      "Could not load payment reports",
    ),
    selectAll<{ amount_minor: number; expense_date: string }>(
      (from, to) =>
        supabase
          .from("expenses")
          .select("id, amount_minor, expense_date")
          .eq("organization_id", orgId)
          .gte("expense_date", since)
          .order("id")
          .range(from, to),
      "Could not load expense reports",
    ),
    selectAll<{ check_in: string }>(
      (from, to) =>
        supabase
          .from("attendance")
          .select("id, check_in")
          .eq("organization_id", orgId)
          .gte("check_in", sinceInstant)
          .order("id")
          .range(from, to),
      "Could not load attendance reports",
    ),
    selectAll<{ joined_on: string }>(
      (from, to) =>
        supabase
          .from("members")
          .select("id, joined_on")
          .eq("organization_id", orgId)
          .gte("joined_on", since)
          .order("id")
          .range(from, to),
      "Could not load membership reports",
    ),
    selectAll<{ created_at: string }>(
      (from, to) =>
        supabase
          .from("membership_renewals")
          .select("id, created_at")
          .eq("organization_id", orgId)
          .gte("created_at", sinceInstant)
          .order("id")
          .range(from, to),
      "Could not load renewal reports",
    ),
  ]);

  const buckets: ReportMonth[] = Array.from({ length: months }, (_, i) => {
    const day = new Date(first);
    day.setMonth(first.getMonth() + i);
    return {
      month: `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}`,
      label: day.toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
      collectedMinor: 0,
      pendingMinor: 0,
      expensesMinor: 0,
      visits: 0,
      newMembers: 0,
      renewals: 0,
    };
  });
  const byMonth = new Map(buckets.map((b) => [b.month, b]));
  const monthOf = (iso: string) => iso.slice(0, 7);

  for (const p of payments) {
    const bucket = byMonth.get(monthOf(p.paid_on));
    if (!bucket) continue;
    if (p.status === "paid") bucket.collectedMinor += p.amount_minor;
    if (p.status === "pending") bucket.pendingMinor += p.amount_minor;
  }
  for (const e of expenses) {
    const bucket = byMonth.get(monthOf(e.expense_date));
    if (bucket) bucket.expensesMinor += e.amount_minor;
  }
  for (const a of attendance) {
    const bucket = byMonth.get(monthOf(dayKey(new Date(a.check_in))));
    if (bucket) bucket.visits += 1;
  }
  for (const m of members) {
    const bucket = byMonth.get(monthOf(m.joined_on));
    if (bucket) bucket.newMembers += 1;
  }
  for (const r of renewals) {
    const bucket = byMonth.get(monthOf(dayKey(new Date(r.created_at))));
    if (bucket) bucket.renewals += 1;
  }
  return buckets;
}

// ---------------------------------------------------------------------------
// Dashboard statistics
// ---------------------------------------------------------------------------

export async function loadDashboardStats(org: OrgContext): Promise<DashboardStats> {
  const orgId = org.organization.id;
  const supabase = getSupabase();
  const today = new Date();
  const todayStr = dayKey(today);
  const monthStart = `${todayStr.slice(0, 7)}-01`;
  const inSevenDays = dayKey(new Date(today.getTime() + 7 * 86_400_000));
  // Timestamps need the instant the local day began, not a bare UTC date.
  const startOf = (day: string) => new Date(`${day}T00:00:00`).toISOString();

  const [
    members,
    activeMembershipsRes,
    expiringRes,
    expiredRes,
    attendanceRes,
    paidRows,
    pendingRows,
    expenseRows,
    enquiriesRes,
    classesRes,
  ] = await Promise.all([
    selectAll<{ status: string }>(
      (from, to) =>
        supabase
          .from("members")
          .select("id, status")
          .eq("organization_id", orgId)
          .order("id")
          .range(from, to),
      "Could not load member statistics",
    ),
    supabase
      .from("member_memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "active"),
    supabase
      .from("member_memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "active")
      .gte("end_date", todayStr)
      .lte("end_date", inSevenDays),
    supabase
      .from("member_memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "active")
      .lt("end_date", todayStr),
    supabase
      .from("attendance")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .gte("check_in", startOf(todayStr)),
    selectAll<{ amount_minor: number }>(
      (from, to) =>
        supabase
          .from("payments")
          .select("id, amount_minor")
          .eq("organization_id", orgId)
          .eq("status", "paid")
          .gte("paid_on", monthStart)
          .order("id")
          .range(from, to),
      "Could not load payment statistics",
    ),
    selectAll<{ amount_minor: number }>(
      (from, to) =>
        supabase
          .from("payments")
          .select("id, amount_minor")
          .eq("organization_id", orgId)
          .eq("status", "pending")
          .order("id")
          .range(from, to),
      "Could not load payment statistics",
    ),
    selectAll<{ amount_minor: number }>(
      (from, to) =>
        supabase
          .from("expenses")
          .select("id, amount_minor")
          .eq("organization_id", orgId)
          .gte("expense_date", monthStart)
          .order("id")
          .range(from, to),
      "Could not load expense statistics",
    ),
    supabase
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .gte("created_at", startOf(monthStart)),
    supabase
      .from("classes")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "scheduled")
      .gte("starts_at", new Date().toISOString()),
  ]);

  const sumMinor = (rows: { amount_minor: number }[]) =>
    rows.reduce((acc, r) => acc + r.amount_minor, 0);

  return {
    totalMembers: members.length,
    activeMembers: members.filter((m) => m.status === "active").length,
    activeMemberships: activeMembershipsRes.count ?? 0,
    expiringSoon: expiringRes.count ?? 0,
    expiredMemberships: expiredRes.count ?? 0,
    attendanceToday: attendanceRes.count ?? 0,
    monthCollectionsMinor: sumMinor(paidRows),
    pendingPaymentsMinor: sumMinor(pendingRows),
    monthExpensesMinor: sumMinor(expenseRows),
    newEnquiries: enquiriesRes.count ?? 0,
    upcomingClasses: classesRes.count ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Workout plans (migration 0006)
// ---------------------------------------------------------------------------

// One query for the whole directory: exercise count and current assignee come
// back nested, so the table does not fan out into a request per plan.
export async function listWorkoutPlans(
  orgId: string,
  options: { includeArchived?: boolean } = {},
): Promise<WorkoutPlanListRow[]> {
  let q = getSupabase()
    .from("workout_plans")
    .select(
      "id, organization_id, name, goal, description, is_archived, created_at, exercises:workout_exercises(count), assignments:member_workout_assignments(member_id, status, member:members(first_name, last_name))",
    )
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });
  if (!options.includeArchived) q = q.eq("is_archived", false);
  const { data, error } = await q;
  throwIf(error, "Could not load workout plans");
  return (data ?? []) as unknown as WorkoutPlanListRow[];
}

export async function listWorkoutExercises(planId: string): Promise<WorkoutExercise[]> {
  const { data, error } = await getSupabase()
    .from("workout_exercises")
    .select("*")
    .eq("plan_id", planId)
    .order("position");
  throwIf(error, "Could not load the exercises");
  return (data ?? []) as WorkoutExercise[];
}

// Creates the plan and its exercises together. A plan with no exercises is
// still valid, so an empty list is allowed.
export async function createWorkoutPlan(
  orgId: string,
  input: {
    name: string;
    goal?: string;
    description?: string;
    exercises?: {
      day_label?: string;
      exercise_name: string;
      sets?: number | null;
      reps?: string;
      rest_seconds?: number | null;
    }[];
  },
): Promise<WorkoutPlan> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("workout_plans")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      goal: input.goal?.trim() || null,
      description: input.description?.trim() || null,
      created_by: userData.user?.id ?? null,
    })
    .select("*")
    .single();
  throwIf(error, "Could not create the workout plan");
  const plan = data as WorkoutPlan;
  const rows = input.exercises ?? [];
  if (rows.length) {
    const { error: exError } = await supabase.from("workout_exercises").insert(
      rows.map((e, i) => ({
        plan_id: plan.id,
        day_label: e.day_label?.trim() || null,
        exercise_name: e.exercise_name.trim(),
        sets: e.sets ?? null,
        reps: e.reps?.trim() || null,
        rest_seconds: e.rest_seconds ?? null,
        position: i,
      })),
    );
    // The plan row already exists, so report the partial state instead of
    // letting the caller think nothing was written.
    if (exError) {
      throw err(
        `The plan "${plan.name}" was created, but its exercises were not saved: ${exError.message}`,
      );
    }
  }
  return plan;
}

export async function addWorkoutExercise(
  planId: string,
  input: {
    day_label?: string;
    exercise_name: string;
    sets?: number | null;
    reps?: string;
    rest_seconds?: number | null;
    instructions?: string;
  },
): Promise<void> {
  const supabase = getSupabase();
  // Append at the end: position drives the order the member reads.
  const { data: last, error: readError } = await supabase
    .from("workout_exercises")
    .select("position")
    .eq("plan_id", planId)
    .order("position", { ascending: false })
    .limit(1);
  throwIf(readError, "Could not read the existing exercises");
  const { error } = await supabase.from("workout_exercises").insert({
    plan_id: planId,
    day_label: input.day_label?.trim() || null,
    exercise_name: input.exercise_name.trim(),
    sets: input.sets ?? null,
    reps: input.reps?.trim() || null,
    rest_seconds: input.rest_seconds ?? null,
    instructions: input.instructions?.trim() || null,
    position: ((last?.[0] as { position: number } | undefined)?.position ?? -1) + 1,
  });
  throwIf(error, "Could not add the exercise");
}

export async function assignWorkoutPlan(
  orgId: string,
  input: {
    member_id: string;
    plan_id: string;
    trainer_id?: string | null;
    effective_from?: string;
    notes?: string;
  },
): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  // One active plan per member: end the previous one first, otherwise the
  // member app would show two "current" plans at once.
  const { error: endError } = await supabase
    .from("member_workout_assignments")
    .update({ status: "ended", ended_on: dayKey() })
    .eq("organization_id", orgId)
    .eq("member_id", input.member_id)
    .eq("status", "active");
  throwIf(endError, "Could not end the previous workout plan");
  const { error } = await supabase.from("member_workout_assignments").insert({
    organization_id: orgId,
    member_id: input.member_id,
    plan_id: input.plan_id,
    trainer_id: input.trainer_id ?? null,
    assigned_by: userData.user?.id ?? null,
    effective_from: input.effective_from || dayKey(),
    notes: input.notes?.trim() || null,
  });
  throwIf(error, "Could not assign the workout plan");
}

// ---------------------------------------------------------------------------
// Diet plans (migration 0006)
// ---------------------------------------------------------------------------

export async function listDietPlans(
  orgId: string,
  options: { includeArchived?: boolean } = {},
): Promise<DietPlanListRow[]> {
  let q = getSupabase()
    .from("diet_plans")
    .select(
      "id, organization_id, name, description, target_calories, target_protein_g, target_carbs_g, target_fat_g, is_archived, meals:diet_meals(count), assignments:member_diet_assignments(member_id, status, member:members(first_name, last_name))",
    )
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });
  if (!options.includeArchived) q = q.eq("is_archived", false);
  const { data, error } = await q;
  throwIf(error, "Could not load diet plans");
  return (data ?? []) as unknown as DietPlanListRow[];
}

export async function listDietMeals(planId: string): Promise<DietMealWithItems[]> {
  const { data, error } = await getSupabase()
    .from("diet_meals")
    .select("*, items:diet_meal_items(*)")
    .eq("plan_id", planId)
    .order("position");
  throwIf(error, "Could not load the meals");
  const meals = (data ?? []) as unknown as DietMealWithItems[];
  // Embedded children come back unordered, so sort them here.
  return meals.map((m) => ({
    ...m,
    items: [...(m.items ?? [])].sort((a, b) => a.position - b.position),
  }));
}

export async function createDietPlan(
  orgId: string,
  input: {
    name: string;
    description?: string;
    target_calories?: number | null;
    target_protein_g?: number | null;
    target_carbs_g?: number | null;
    target_fat_g?: number | null;
  },
): Promise<DietPlan> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("diet_plans")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      target_calories: input.target_calories ?? null,
      target_protein_g: input.target_protein_g ?? null,
      target_carbs_g: input.target_carbs_g ?? null,
      target_fat_g: input.target_fat_g ?? null,
      created_by: userData.user?.id ?? null,
    })
    .select("*")
    .single();
  throwIf(error, "Could not create the diet plan");
  return data as DietPlan;
}

// Adds one meal with its items in a single form submission.
export async function addDietMeal(
  planId: string,
  input: {
    name: string;
    timing?: string;
    coach_notes?: string;
    items?: { food_item: string; portion?: string }[];
  },
): Promise<void> {
  const supabase = getSupabase();
  const { data: existing, error: countError } = await supabase
    .from("diet_meals")
    .select("position")
    .eq("plan_id", planId)
    .order("position", { ascending: false })
    .limit(1);
  throwIf(countError, "Could not read the existing meals");
  const nextPosition =
    ((existing?.[0] as { position: number } | undefined)?.position ?? -1) + 1;
  const { data, error } = await supabase
    .from("diet_meals")
    .insert({
      plan_id: planId,
      name: input.name.trim(),
      timing: input.timing?.trim() || null,
      coach_notes: input.coach_notes?.trim() || null,
      position: nextPosition,
    })
    .select("id")
    .single();
  throwIf(error, "Could not add the meal");
  const mealId = (data as { id: string }).id;
  const items = input.items ?? [];
  if (items.length) {
    const { error: itemError } = await supabase.from("diet_meal_items").insert(
      items.map((it, i) => ({
        meal_id: mealId,
        food_item: it.food_item.trim(),
        portion: it.portion?.trim() || null,
        position: i,
      })),
    );
    if (itemError) {
      throw err(
        `The meal "${input.name}" was added, but its items were not saved: ${itemError.message}`,
      );
    }
  }
}

export async function assignDietPlan(
  orgId: string,
  input: {
    member_id: string;
    plan_id: string;
    trainer_id?: string | null;
    effective_from?: string;
    notes?: string;
  },
): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const { error: endError } = await supabase
    .from("member_diet_assignments")
    .update({ status: "ended", ended_on: dayKey() })
    .eq("organization_id", orgId)
    .eq("member_id", input.member_id)
    .eq("status", "active");
  throwIf(endError, "Could not end the previous diet plan");
  const { error } = await supabase.from("member_diet_assignments").insert({
    organization_id: orgId,
    member_id: input.member_id,
    plan_id: input.plan_id,
    trainer_id: input.trainer_id ?? null,
    assigned_by: userData.user?.id ?? null,
    effective_from: input.effective_from || dayKey(),
    notes: input.notes?.trim() || null,
  });
  throwIf(error, "Could not assign the diet plan");
}

// ---------------------------------------------------------------------------
// Fitness measurements (migration 0006)
// ---------------------------------------------------------------------------

export async function listMeasurements(
  orgId: string,
  memberId: string,
  limit = 20,
): Promise<FitnessMeasurement[]> {
  const { data, error } = await getSupabase()
    .from("fitness_measurements")
    .select("*")
    .eq("organization_id", orgId)
    .eq("member_id", memberId)
    .order("measured_on", { ascending: false })
    .limit(limit);
  throwIf(error, "Could not load measurements");
  return (data ?? []) as FitnessMeasurement[];
}

// One row per member per day is enforced by a unique constraint, so a repeat
// measurement on the same date updates rather than duplicates.
export async function recordMeasurement(
  orgId: string,
  input: {
    member_id: string;
    measured_on?: string;
    weight_kg?: number | null;
    height_cm?: number | null;
    body_fat_pct?: number | null;
    chest_cm?: number | null;
    waist_cm?: number | null;
    hips_cm?: number | null;
    arms_cm?: number | null;
    thighs_cm?: number | null;
    notes?: string;
  },
): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase.from("fitness_measurements").upsert(
    {
      organization_id: orgId,
      member_id: input.member_id,
      measured_on: input.measured_on || dayKey(),
      weight_kg: input.weight_kg ?? null,
      height_cm: input.height_cm ?? null,
      body_fat_pct: input.body_fat_pct ?? null,
      chest_cm: input.chest_cm ?? null,
      waist_cm: input.waist_cm ?? null,
      hips_cm: input.hips_cm ?? null,
      arms_cm: input.arms_cm ?? null,
      thighs_cm: input.thighs_cm ?? null,
      notes: input.notes?.trim() || null,
      recorded_by: userData.user?.id ?? null,
    },
    { onConflict: "member_id,measured_on" },
  )
  .select("id");
  // An upsert blocked by RLS (role without the matching update policy) returns
  // zero rows without an error, which would otherwise look like success.
  throwIf(error, "Could not save the measurement");
  if (!data?.length) throw err("Could not save the measurement");
}

// ---------------------------------------------------------------------------
// Invoices (migration 0006)
// ---------------------------------------------------------------------------

export async function listInvoices(orgId: string): Promise<InvoiceListRow[]> {
  return selectAll<InvoiceListRow>(
    (from, to) =>
      getSupabase()
        .from("invoices")
        // Every column, so the list still loads before 0027 adds the GST ones.
        .select("*, member:members(first_name, last_name), payments(amount_minor, status)")
        .eq("organization_id", orgId)
        .order("issued_on", { ascending: false })
        .order("id")
        .range(from, to),
    "Could not load invoices",
  );
}

// The invoice number must be unique per gym. It comes from a per-gym, per-year
// counter row taken with FOR UPDATE, so two concurrent creates queue instead of
// reading the same count. The request id makes a retried create return the first
// invoice. There is no client-side numbering fallback for the same reason.
export async function createInvoice(
  orgId: string,
  input: {
    member_id: string;
    membership_id?: string | null;
    total_minor: number;
    issued_on?: string;
    due_on?: string;
    notes?: string;
    request_id?: string;
  },
): Promise<Invoice> {
  const { data, error } = await getSupabase().rpc("create_invoice", {
    p_organization_id: orgId,
    p_member_id: input.member_id,
    p_total_minor: input.total_minor,
    p_membership_id: input.membership_id ?? null,
    p_issued_on: input.issued_on || null,
    p_due_on: input.due_on || null,
    p_notes: input.notes?.trim() || null,
    p_request_id: input.request_id ?? null,
  });
  if (missingFunction(error)) {
    throw err(
      "Raising an invoice needs the transactional invoice function. Migration 0018 has not been applied to this database yet.",
    );
  }
  throwIf(error, "Could not create the invoice");
  return data as Invoice;
}

// Splits the tax out of the existing total, which never changes (0027).
export async function applyInvoiceGst(
  invoiceId: string,
  input: {
    tax_rate_bp: number;
    place_of_supply: string | null;
    customer_gstin: string | null;
    sac_code: string | null;
  },
): Promise<void> {
  const { error } = await getSupabase().rpc("apply_invoice_gst", {
    p_invoice_id: invoiceId,
    p_tax_rate_bp: input.tax_rate_bp,
    p_place_of_supply: input.place_of_supply,
    p_customer_gstin: input.customer_gstin,
    p_sac_code: input.sac_code,
  });
  if (missingFunction(error)) {
    throw err("GST needs migration 0027, which has not been applied to this database yet.");
  }
  throwIf(error, "Could not save the GST on this invoice");
}

// Voiding keeps the row so the numbering series and the audit trail survive.
export async function voidInvoice(invoiceId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from("invoices")
    .update({ status: "void" })
    .eq("id", invoiceId)
    .select("id");
  throwIf(error, "Could not void the invoice");
  if (!data?.length) {
    throw err(
      "Only an owner, manager or finance can void this invoice, or it no longer exists.",
    );
  }
}

// Owner-only, destructive, and irreversible. Requires migration 0010, which adds
// the delete policy and the delete_organization RPC. Until it is applied the RPC
// is absent, so the message names the real cause instead of a generic failure.
export async function removeWorkspace(orgId: string): Promise<void> {
  await removeStoredFiles(getSupabase(), orgId);
  const { error } = await getSupabase().rpc("delete_organization", {
    target: orgId,
  });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") {
      throw err(
        "Removing a workspace is not enabled on this database yet. Migration 0010 still has to be applied.",
      );
    }
    if (error.code === "42501") {
      throw err("Only the workspace owner can remove this workspace.");
    }
    throw err(error.message || "Could not remove the workspace");
  }
}

// --- End-of-day close (0039) -------------------------------------------------

function throwIfDayClose(error: { code?: string; message: string } | null, fallback: string) {
  if (missingFunction(error)) {
    throw err("Closing the day needs migration 0039, which has not been applied to this database yet.");
  }
  throwIf(error, fallback);
}

/** Live totals for a gym-local date (today when omitted) and its saved close, if any. */
export async function getDayClose(orgId: string, date?: string): Promise<DayCloseSummary> {
  const { data, error } = await getSupabase().rpc("day_close_summary", {
    p_organization_id: orgId,
    p_date: date || null,
  });
  throwIfDayClose(error, "Could not load the day's totals");
  return data as DayCloseSummary;
}

/** Saves the close once; a retry for the same date returns the saved close. */
export async function closeDay(orgId: string, date: string, countedCashMinor: number, note: string): Promise<DayClose> {
  const { data, error } = await getSupabase().rpc("close_day", {
    p_organization_id: orgId,
    p_date: date,
    p_counted_cash_minor: countedCashMinor,
    p_note: note || null,
  });
  throwIfDayClose(error, "Could not close the day");
  return data as DayClose;
}
