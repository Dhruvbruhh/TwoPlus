// Row shapes for the TwoPlus.fit database (see supabase/migrations/0001_init.sql).

export type OrgRole =
  | "owner"
  | "manager"
  | "trainer"
  | "receptionist"
  | "finance";

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
};

export type OrganizationStatus = "active" | "trial" | "suspended" | "cancelled";

export type Organization = {
  id: string;
  owner_id: string;
  name: string;
  phone: string | null;
  address: string | null;
  timezone: string;
  currency: string;
  /** Absent until migration 0002 is applied. */
  status?: OrganizationStatus;
  /** Absent until migration 0003 is applied. */
  theme_mode?: string;
  /** Absent until migration 0023 is applied. */
  logo_url?: string | null;
  /** GST identity. Absent until migration 0027 is applied. */
  gstin?: string | null;
  state_code?: string | null;
  legal_name?: string | null;
};

export type Branch = {
  id: string;
  organization_id: string;
  name: string;
  address: string | null;
  is_primary: boolean;
  is_archived: boolean;
};

export type OrgContext = {
  organization: Organization;
  branch: Branch | null;
  role: OrgRole;
};

export type MembershipPlan = {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  duration_days: number;
  price_minor: number;
  joining_fee_minor: number;
  is_active: boolean;
  /** Absent until migration 0027 is applied. */
  tax_rate_bp?: number;
  sac_code?: string | null;
};

export type MemberStatus = "active" | "suspended" | "archived";

export type Member = {
  id: string;
  organization_id: string;
  member_code: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string;
  date_of_birth: string | null;
  gender: "male" | "female" | "other" | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  trainer_id: string | null;
  status: MemberStatus;
  notes: string | null;
  joined_on: string;
  /** Absent until migration 0005 is applied. */
  photo_url?: string | null;
  /** Parent/guardian consent for members under 18 (migration 0019). */
  guardian_name?: string | null;
  guardian_phone?: string | null;
  guardian_consent_at?: string | null;
  /** Goal preset id (migration 0024). Absent until that migration is applied. */
  goal?: string | null;
  /** Health flags such as knee_pain (migration 0024). */
  health_flags?: string[] | null;
  /** Date a doctor cleared the member for training (migration 0024). */
  clearance_date?: string | null;
  /** veg | nonveg | egg | vegan (migration 0025). */
  diet_preference?: string | null;
};

export type MembershipStatus =
  | "scheduled"
  | "active"
  | "expired"
  | "frozen"
  | "cancelled";

export type MemberMembership = {
  id: string;
  organization_id: string;
  member_id: string;
  plan_id: string | null;
  plan_name: string;
  status: MembershipStatus;
  start_date: string;
  end_date: string;
  price_minor: number;
};

export type MemberInternalNote = {
  id: string;
  member_id: string;
  body: string;
  created_at: string;
};

export type MembershipRenewal = {
  id: string;
  membership_id: string;
  member_id: string;
  previous_end_date: string;
  new_end_date: string;
  extended_days: number;
  amount_minor: number;
  note: string | null;
  created_at: string;
};

export type PaymentMethod = "cash" | "upi" | "card" | "bank_transfer" | "other";
export type PaymentStatus = "paid" | "pending" | "failed" | "refunded";

export type Payment = {
  id: string;
  organization_id: string;
  member_id: string;
  membership_id: string | null;
  amount_minor: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentStatus;
  paid_on: string;
  description: string | null;
};

export type InvoiceStatus = "draft" | "issued" | "partial" | "paid" | "void";

export type Invoice = {
  id: string;
  organization_id: string;
  member_id: string;
  membership_id: string | null;
  invoice_number: string;
  issued_on: string;
  due_on: string | null;
  total_minor: number;
  status: InvoiceStatus;
  notes: string | null;
  /** GST split. Absent until migration 0027; taxable_minor is null until GST is applied. */
  tax_rate_bp?: number;
  taxable_minor?: number | null;
  cgst_minor?: number;
  sgst_minor?: number;
  igst_minor?: number;
  place_of_supply?: string | null;
  customer_gstin?: string | null;
  sac_code?: string | null;
};

// An invoice row as the directory renders it: the member's name comes back in
// the same query, and payments linked to it decide what is still owed.
export type InvoiceListRow = Invoice & {
  member: { first_name: string; last_name: string } | null;
  payments: { amount_minor: number; status: PaymentStatus }[];
};

export type AttendanceRecord = {
  id: string;
  organization_id: string;
  branch_id: string | null;
  member_id: string;
  check_in: string;
  check_out: string | null;
  method: string;
};

export type EnquiryStatus =
  | "new"
  | "contacted"
  | "follow_up"
  | "trial_booked"
  | "trial_done"
  | "converted"
  | "lost";

export type Enquiry = {
  id: string;
  organization_id: string;
  name: string;
  phone: string;
  email: string | null;
  interest: string | null;
  source:
    | "walk_in"
    | "referral"
    | "social"
    | "instagram"
    | "facebook"
    | "google"
    | "whatsapp"
    | "website"
    | "phone"
    | "other";
  status: EnquiryStatus;
  trial_at?: string | null;
  lost_reason?: string | null;
  follow_up_date: string | null;
  notes: string | null;
  converted_member_id: string | null;
  /** Returned by select *; optional because older rows may not carry it. */
  created_at?: string | null;
};

export type StaffMember = {
  id: string;
  organization_id: string;
  branch_id: string | null;
  // Set when the employee record is linked to a real login; that link is how a
  // trainer is matched to their own schedule.
  user_id: string | null;
  name: string;
  phone: string;
  email: string | null;
  job_role: string;
  employment_status: "active" | "inactive";
  joined_on: string;
};

export type StaffCompensation = {
  staff_id: string;
  base_salary_minor: number;
};

export type PayrollEntry = {
  id: string;
  staff_id: string;
  period_month: string;
  base_minor: number;
  commission_minor: number;
  deductions_minor: number;
  status: "draft" | "approved" | "paid";
  paid_on: string | null;
};

export type GymClass = {
  id: string;
  organization_id: string;
  branch_id: string | null;
  name: string;
  trainer_id: string | null;
  starts_at: string;
  duration_minutes: number;
  capacity: number;
  status: "scheduled" | "completed" | "cancelled";
};

export type ClassBookingRow = {
  id: string;
  class_id: string;
  member_id: string;
  status: "booked" | "cancelled" | "attended";
  member: { first_name: string; last_name: string } | null;
};

/** One planned call to a lead (0029). Done ones keep what happened. */
export type FollowUp = {
  id: string;
  enquiry_id: string;
  due_at: string;
  done_at: string | null;
  outcome: string | null;
};

/** One place in a class queue, oldest first. */
export type WaitlistRow = { id: string; class_id: string; member_id: string };

export type Expense = {
  id: string;
  organization_id: string;
  branch_id: string | null;
  category: string;
  description: string | null;
  amount_minor: number;
  expense_date: string;
};

// ---------------------------------------------------------------------------
// Training and nutrition (migration 0006)
// ---------------------------------------------------------------------------

export type WorkoutPlan = {
  id: string;
  organization_id: string;
  name: string;
  goal: string | null;
  description: string | null;
  is_archived: boolean;
  created_at: string;
};

export type WorkoutExercise = {
  id: string;
  plan_id: string;
  day_label: string | null;
  exercise_name: string;
  sets: number | null;
  reps: string | null;
  rest_seconds: number | null;
  instructions: string | null;
  position: number;
};

export type DietPlan = {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  target_calories: number | null;
  target_protein_g: number | null;
  target_carbs_g: number | null;
  target_fat_g: number | null;
  is_archived: boolean;
};

export type DietMeal = {
  id: string;
  plan_id: string;
  name: string;
  timing: string | null;
  coach_notes: string | null;
  position: number;
};

export type DietMealItem = {
  id: string;
  meal_id: string;
  food_item: string;
  portion: string | null;
  notes: string | null;
  position: number;
};

export type DietMealWithItems = DietMeal & { items: DietMealItem[] };

export type FitnessMeasurement = {
  id: string;
  organization_id: string;
  member_id: string;
  measured_on: string;
  weight_kg: number | null;
  height_cm: number | null;
  body_fat_pct: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  arms_cm: number | null;
  thighs_cm: number | null;
  notes: string | null;
};

// A plan row as the directory renders it: the assignment names and the child
// count come back in the same query, so no per-row follow-up request.
export type WorkoutPlanListRow = WorkoutPlan & {
  exercises: { count: number }[];
  assignments: {
    member_id: string;
    status: "active" | "ended";
    member: { first_name: string; last_name: string } | null;
  }[];
};

export type DietPlanListRow = DietPlan & {
  meals: { count: number }[];
  assignments: {
    member_id: string;
    status: "active" | "ended";
    member: { first_name: string; last_name: string } | null;
  }[];
};

export type DashboardStats = {
  totalMembers: number;
  activeMembers: number;
  activeMemberships: number;
  expiringSoon: number;
  expiredMemberships: number;
  attendanceToday: number;
  monthCollectionsMinor: number;
  pendingPaymentsMinor: number;
  monthExpensesMinor: number;
  newEnquiries: number;
  upcomingClasses: number;
};

export type AppNotification = {
  id: string;
  organization_id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: "info" | "warning" | "success" | "task";
  read_at: string | null;
  created_at: string;
};

// Returned by the list_org_members RPC (migration 0004). profiles is not
// readable across users, so the roster has to come from a definer function.
export type OrgMemberRow = {
  user_id: string;
  role: OrgRole;
  full_name: string;
  email: string | null;
};

export type StaffInvite = {
  id: string;
  staff_id: string;
  email: string;
  role: Exclude<OrgRole, "owner">;
  expires_at: string;
};

// One row per calendar month, built from records that actually exist. No
// projections or sample figures.
export type ReportMonth = {
  month: string;
  label: string;
  collectedMinor: number;
  pendingMinor: number;
  expensesMinor: number;
  visits: number;
  newMembers: number;
  /** Membership renewals recorded in the month, from membership_renewals. */
  renewals: number;
};

// ---------------------------------------------------------------------------
// Formatting helpers shared by the dashboard views
// ---------------------------------------------------------------------------

export function formatMoney(minor: number, currency = "INR"): string {
  const major = minor / 100;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: major % 1 === 0 ? 0 : 2,
    }).format(major);
  } catch {
    return `₹${major.toLocaleString("en-IN")}`;
  }
}

/**
 * A visit closed by the member's next check-in (0042) keeps check_out equal to
 * check_in: nobody recorded when they left, so say that instead of a time.
 */
export function leftUnrecorded(visit: { check_in: string; check_out: string | null }): boolean {
  return !!visit.check_out && new Date(visit.check_out).getTime() === new Date(visit.check_in).getTime();
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// The device's calendar day. toISOString() gives the UTC day, which in India is
// still yesterday until 05:30.
export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Membership end date for a plan, the same rule as renew_membership: start + duration_days. */
export function planEnd(start: string, durationDays: number): string {
  const [y, m, d] = start.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + durationDays));
}

export function daysUntil(isoDate: string): number {
  const target = new Date(`${isoDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function ageFromDob(dob: string | null): number | null {
  if (!dob) return null;
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

/** Money recorded for one gym-local day (0039). Cash flow, not profit. */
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

export type DayClose = DayTotals & {
  id: string;
  business_date: string;
  counted_cash_minor: number;
  cash_variance_minor: number;
  note: string | null;
  closed_at: string;
};

export type DayCloseSummary = {
  business_date: string;
  today: string;
  live: DayTotals;
  close: DayClose | null;
};
