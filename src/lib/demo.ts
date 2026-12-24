// Demo mode: a sample gym that lives entirely in this browser tab. It is a data
// source behind the same functions as src/lib/api.ts (switched in ./data.ts), so
// every screen keeps working unchanged and writes only touch memory.
//
// The seed is relative to today so the pitch always has check-ins "today",
// memberships expiring this week and people who have not visited in a while.
import { splitGst } from "./gst";
import { GOALS } from "./goal-presets";
import { dayKey } from "./types";
import type {
  AppNotification,
  DayClose,
  DayTotals,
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
  PayrollEntry,
  ReportMonth,
  StaffInvite,
  StaffMember,
  StaffCompensation,
  WorkoutExercise,
  WorkoutPlan,
  WorkoutPlanListRow,
} from "./types.ts";
import type { Session } from "@supabase/supabase-js";

export type DemoRole = "owner" | "coach";

const DAY = 86_400_000;
const ORG_ID = "demo-gym";
const BRANCH_ID = "demo-main";

let demo: DemoRole | null = null;
let store: DemoStore | null = null;

function roleFromLocation(): DemoRole | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const requested = params.get("role");
  // A bare /demo link (shared on WhatsApp) opens the owner view, not the login page.
  if (window.location.pathname === "/demo") {
    const role: DemoRole = requested === "coach" ? "coach" : "owner";
    window.sessionStorage.setItem("twoplus-demo-role", role);
    return role;
  }
  const saved = window.sessionStorage.getItem("twoplus-demo-role");
  return saved === "owner" || saved === "coach" ? saved : null;
}

demo = roleFromLocation();

export function isDemo(): boolean {
  return demo !== null;
}

export function demoRole(): DemoRole | null {
  return demo;
}

export function startDemo(role: DemoRole): void {
  demo = role;
  store = null;
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem("twoplus-demo-role", role);
  }
}

export function exitDemo(): void {
  demo = null;
  store = null;
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem("twoplus-demo-role");
  }
}

function demoUserId(): string {
  return demo === "coach" ? "demo-user-coach-1" : "demo-user-owner";
}

export function demoSession(): Session | null {
  if (!demo) return null;
  return {
    access_token: "demo",
    refresh_token: "demo",
    expires_in: 86_400,
    expires_at: Math.floor(Date.now() / 1000) + 86_400,
    token_type: "bearer",
    user: {
      id: demoUserId(),
      email: demo === "coach" ? "coach@demogym.test" : "owner@demogym.test",
      app_metadata: {},
      user_metadata: { full_name: demo === "coach" ? "Rhea Coach" : "Arjun Owner" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    },
  } as unknown as Session;
}

export function demoOrganization(): OrgContext {
  const data = gym();
  return {
    organization: data.organization,
    branch: data.branch,
    role: demo === "coach" ? "trainer" : "owner",
  };
}

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

type DemoStore = {
  organization: OrgContext["organization"];
  branch: Branch;
  plans: MembershipPlan[];
  members: Member[];
  memberships: MemberMembership[];
  renewals: MembershipRenewal[];
  notes: MemberInternalNote[];
  payments: Payment[];
  attendance: AttendanceRecord[];
  enquiries: Enquiry[];
  staff: StaffMember[];
  salaries: StaffCompensation[];
  payroll: PayrollEntry[];
  dayCloses: DayClose[];
  classes: GymClass[];
  bookings: ClassBookingRow[];
  waitlist: WaitlistRow[];
  followUps: FollowUp[];
  expenses: Expense[];
  roster: OrgMemberRow[];
  invites: StaffInvite[];
  notifications: AppNotification[];
  workoutPlans: WorkoutPlan[];
  exercises: WorkoutExercise[];
  workoutAssignments: {
    member_id: string;
    plan_id: string;
    status: "active" | "ended";
  }[];
  dietPlans: DietPlan[];
  meals: DietMealWithItems[];
  dietAssignments: { member_id: string; plan_id: string; status: "active" | "ended" }[];
  measurements: FitnessMeasurement[];
  invoices: Invoice[];
  invoicePayments: Record<string, { amount_minor: number; status: Payment["status"] }[]>;
};

let counter = 0;
const id = (prefix: string) => `${prefix}-${++counter}`;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function dayString(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY);
}

function at(date: Date, hour: number, minute = 0): Date {
  const d = new Date(date);
  d.setHours(hour, minute, 0, 0);
  return d;
}

const NAMES = [
  "Aarav Mehta", "Diya Sharma", "Kabir Nair", "Isha Rao", "Rohan Verma",
  "Ananya Iyer", "Vihaan Gupta", "Meera Joshi", "Arjun Singh", "Saanvi Patel",
  "Aditya Kulkarni", "Nisha Menon", "Rahul Das", "Pooja Bhat", "Karan Malhotra",
  "Tara Reddy", "Siddharth Bose", "Kavya Pillai", "Manav Shah", "Ritika Jain",
  "Dev Chawla", "Sneha Kapoor", "Yash Thakur", "Aisha Khan", "Nikhil Kamat",
  "Priya Desai", "Aryan Saxena", "Neha Sinha", "Varun Shetty", "Maya Fernandes",
  "Rohit Anand", "Simran Kaur", "Abhay Prakash", "Lena D'Souza", "Gaurav Yadav",
  "Shreya Rane", "Imran Qureshi", "Divya Menon", "Sameer Bhatia", "Anjali Nanda",
];

function gym(): DemoStore {
  if (store) return store;
  counter = 0;
  const rand = mulberry32(20_261_208);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const now = new Date();

  const organization: OrgContext["organization"] = {
    id: ORG_ID,
    owner_id: "demo-user-owner",
    name: "Iron House Gym",
    phone: "+91 98765 43210",
    address: "2nd Floor, 14 MG Road, Bengaluru 560001",
    timezone: "Asia/Kolkata",
    currency: "INR",
    status: "active",
    theme_mode: "light",
    logo_url: null,
  };
  const branch: Branch = {
    id: BRANCH_ID,
    organization_id: ORG_ID,
    name: "MG Road",
    address: organization.address,
    is_primary: true,
    is_archived: false,
  };

  const plans: MembershipPlan[] = [
    { id: "plan-monthly", organization_id: ORG_ID, name: "Monthly", description: "Full gym access for 30 days", duration_days: 30, price_minor: 150_000, joining_fee_minor: 50_000, is_active: true },
    { id: "plan-quarterly", organization_id: ORG_ID, name: "Quarterly", description: "Three months, best for habit building", duration_days: 90, price_minor: 400_000, joining_fee_minor: 0, is_active: true },
    { id: "plan-annual", organization_id: ORG_ID, name: "Annual", description: "A full year with two free PT sessions", duration_days: 365, price_minor: 1_200_000, joining_fee_minor: 0, is_active: true },
    { id: "plan-pt", organization_id: ORG_ID, name: "PT 10 sessions", description: "Ten one-to-one sessions with a coach", duration_days: 45, price_minor: 500_000, joining_fee_minor: 0, is_active: true },
  ];

  const coachNames = ["Rhea Kapoor", "Vikram Sethi", "Farah Ali"];
  const staff: StaffMember[] = coachNames.map((name, i) => ({
    id: `staff-coach-${i + 1}`,
    organization_id: ORG_ID,
    branch_id: BRANCH_ID,
    user_id: `demo-user-coach-${i + 1}`,
    name,
    phone: `+91 90000 0000${i + 1}`,
    email: `coach${i + 1}@demogym.test`,
    job_role: "Trainer",
    employment_status: "active",
    joined_on: dayString(addDays(today, -300 + i * 30)),
  }));

  const members: Member[] = [];
  const memberships: MemberMembership[] = [];
  const payments: Payment[] = [];
  const attendance: AttendanceRecord[] = [];
  const measurements: FitnessMeasurement[] = [];
  const notes: MemberInternalNote[] = [];

  // A few no-shows so the coach dashboard and absence reminder have something
  // real to point at. 12/15/18 belong to coach 1.
  const absentSince = new Map<number, number>([[12, 24], [15, 17], [18, 31], [16, 0]]);

  // A spread of ages and health flags so the goal and safety cards have real
  // data in demo mode. Indexes match the seed below.
  const demoDob = (i: number) => {
    if (i === 3) return "2010-05-12"; // teen
    if (i === 7) return "1958-03-08"; // 65+
    if (i === 11) return "1965-07-19"; // 50-64
    if (i === 15) return "1948-11-02"; // 65+
    if (i === 19) return "2009-09-21"; // teen
    return `${1988 + (i % 15)}-0${(i % 9) + 1}-1${i % 9}`;
  };
  const demoFlags = (i: number) => {
    const flags: string[] = [];
    if (i % 7 === 1) flags.push("knee_pain");
    if (i % 11 === 2) flags.push("lower_back_pain");
    if (i % 13 === 3) flags.push("shoulder_injury");
    if (i === 4) flags.push("high_bp");
    if (i === 6) flags.push("diabetes");
    if (i === 10) flags.push("heart_condition");
    if (i === 14) flags.push("osteoporosis");
    if (i === 18) flags.push("pregnancy");
    if (i === 22) flags.push("recent_surgery");
    if (i === 26) flags.push("asthma");
    return flags;
  };

  for (let i = 0; i < NAMES.length; i++) {
    const [first, ...rest] = NAMES[i].split(" ");
    const joined = addDays(today, -(10 + Math.floor(rand() * 400)));
    const member: Member = {
      id: `member-${i + 1}`,
      organization_id: ORG_ID,
      member_code: `IH-${String(i + 1).padStart(3, "0")}`,
      first_name: first,
      last_name: rest.join(" "),
      email: `${first.toLowerCase()}.${i + 1}@example.test`,
      phone: `+91 98${String(10_000_000 + i * 137_911).slice(0, 8)}`,
      date_of_birth: demoDob(i),
      gender: i % 2 === 0 ? "male" : "female",
      address: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      trainer_id: staff[i % 3].id,
      status: i === 39 ? "suspended" : "active",
      notes: null,
      joined_on: dayString(joined),
      goal: GOALS[i % GOALS.length].id,
      health_flags: demoFlags(i),
      clearance_date: null,
      diet_preference: (["veg", "nonveg", "egg", "vegan"] as const)[i % 4],
    };
    members.push(member);

    const plan = plans[i % 4 === 3 ? 3 : i % 3];
    let end: Date;
    if (i < 5) end = addDays(today, i + 1); // expiring this week
    else if (i < 8) end = addDays(today, -(i - 4)); // just expired
    else if (i === 8) end = addDays(today, 20); // frozen below
    else end = addDays(today, 18 + Math.floor(rand() * 320));
    const start = addDays(end, -plan.duration_days);
    const membership: MemberMembership = {
      id: `membership-${i + 1}`,
      organization_id: ORG_ID,
      member_id: member.id,
      plan_id: plan.id,
      plan_name: plan.name,
      status: i === 8 ? "frozen" : end < today ? "expired" : "active",
      start_date: dayString(start),
      end_date: dayString(end),
      price_minor: plan.price_minor,
    };
    memberships.push(membership);

    // Two earlier receipts per member keep the revenue trend real rather than
    // flat, and six members carry a pending due on top.
    for (let m = 1; m <= 2; m++) {
      const paidOn = addDays(today, -(m * 27 + Math.floor(rand() * 8)));
      payments.push({
        id: id("payment"),
        organization_id: ORG_ID,
        member_id: member.id,
        membership_id: membership.id,
        amount_minor: plan.price_minor,
        currency: "INR",
        method: m === 1 ? "upi" : rand() > 0.5 ? "cash" : "card",
        status: "paid",
        paid_on: dayString(paidOn),
        description: `${plan.name} membership`,
      });
    }
    if (i % 3 === 0) {
      payments.push({
        id: id("payment"),
        organization_id: ORG_ID,
        member_id: member.id,
        membership_id: membership.id,
        amount_minor: plan.price_minor,
        currency: "INR",
        method: rand() > 0.5 ? "upi" : "card",
        status: "paid",
        paid_on: dayString(addDays(today, -(1 + (i % 5)))),
        description: `${plan.name} membership`,
      });
    }
    if (i % 7 === 2 && i < 30) {
      payments.push({
        id: id("payment"),
        organization_id: ORG_ID,
        member_id: member.id,
        membership_id: membership.id,
        amount_minor: plan.price_minor,
        currency: "INR",
        method: "upi",
        status: "pending",
        paid_on: dayString(addDays(today, -3)),
        description: "Renewal balance",
      });
    }

    const skip = absentSince.get(i);
    if (skip !== 0) {
      for (let d = 1; d <= 60; d++) {
        if (skip !== undefined && d < skip) continue;
        if (rand() > 0.34) continue;
        const when = at(addDays(today, -d), 6 + Math.floor(rand() * 14), Math.floor(rand() * 60));
        attendance.push({
          id: id("visit"),
          organization_id: ORG_ID,
          branch_id: BRANCH_ID,
          member_id: member.id,
          check_in: when.toISOString(),
          check_out: rand() > 0.35 ? new Date(when.getTime() + 55 * 60_000).toISOString() : null,
          method: "manual",
        });
      }
    }
    if (skip !== undefined && skip > 1) {
      // One older visit so the list can say "24 days since last visit" rather
      // than treating a long-standing member as never seen.
      const when = at(addDays(today, -(skip + 2)), 7, 30)
      attendance.push({
        id: id("visit"),
        organization_id: ORG_ID,
        branch_id: BRANCH_ID,
        member_id: member.id,
        check_in: when.toISOString(),
        check_out: new Date(when.getTime() + 55 * 60_000).toISOString(),
        method: "manual",
      })
    }
    if (i < 16 && !absentSince.has(i)) {
      const when = at(today, 6 + Math.floor(rand() * 6), Math.floor(rand() * 60));
      if (when < now) {
        attendance.push({
          id: id("visit"),
          organization_id: ORG_ID,
          branch_id: BRANCH_ID,
          member_id: member.id,
          check_in: when.toISOString(),
          check_out: rand() > 0.5 ? new Date(when.getTime() + 50 * 60_000).toISOString() : null,
          method: "manual",
        });
      }
    }

    if (i < 12) {
      measurements.push({
        id: id("measure"),
        organization_id: ORG_ID,
        member_id: member.id,
        measured_on: dayString(addDays(today, -(i % 4 === 0 ? 3 : 25))),
        weight_kg: 55 + (i % 20),
        height_cm: 160 + (i % 18),
        body_fat_pct: 18 + (i % 9),
        chest_cm: 90 + (i % 10),
        waist_cm: 74 + (i % 12),
        hips_cm: 96 + (i % 8),
        arms_cm: 28 + (i % 6),
        thighs_cm: 50 + (i % 9),
        notes: null,
      });
    }
    if (i < 6) {
      notes.push({
        id: id("note"),
        member_id: member.id,
        body: i % 2 === 0 ? "Prefers early mornings. Watch the left knee on squats." : "Wants to add 5 kg lean mass before summer.",
        created_at: addDays(today, -(i + 2)).toISOString(),
      });
    }
  }

  const enquiries: Enquiry[] = [
    { id: "enq-1", organization_id: ORG_ID, name: "Tanvi Shah", phone: "+91 99000 11111", email: null, interest: "Quarterly plan", source: "walk_in", status: "new", follow_up_date: null, notes: "Asked about couples pricing", converted_member_id: null, created_at: addDays(today, -4).toISOString() },
    { id: "enq-2", organization_id: ORG_ID, name: "Rehan Ali", phone: "+91 99000 22222", email: null, interest: "Personal training", source: "social", status: "new", follow_up_date: null, notes: null, converted_member_id: null, created_at: addDays(today, -3).toISOString() },
    { id: "enq-3", organization_id: ORG_ID, name: "Sara D'Costa", phone: "+91 99000 33333", email: null, interest: "Annual plan", source: "referral", status: "contacted", follow_up_date: dayString(addDays(today, -2)), notes: null, converted_member_id: null, created_at: addDays(today, -2).toISOString() },
    { id: "enq-4", organization_id: ORG_ID, name: "Kunal Bose", phone: "+91 99000 44444", email: null, interest: "Monthly plan", source: "website", status: "follow_up", follow_up_date: dayString(today), notes: "Wants a trial first", converted_member_id: null, created_at: addDays(today, -1).toISOString() },
    { id: "enq-5", organization_id: ORG_ID, name: "Ritika Sen", phone: "+91 99000 55555", email: null, interest: "Monthly plan", source: "phone", status: "converted", follow_up_date: null, notes: null, converted_member_id: "member-1", created_at: addDays(today, -8).toISOString() },
    { id: "enq-6", organization_id: ORG_ID, name: "Omkar Patil", phone: "+91 99000 66666", email: null, interest: "PT 10 sessions", source: "social", status: "lost", follow_up_date: null, notes: null, converted_member_id: null, created_at: addDays(today, -20).toISOString() },
  ];

  const classes: GymClass[] = [
    { id: "class-1", organization_id: ORG_ID, branch_id: BRANCH_ID, name: "Strength basics", trainer_id: "staff-coach-1", starts_at: at(today, 7).toISOString(), duration_minutes: 60, capacity: 8, status: "scheduled" },
    { id: "class-2", organization_id: ORG_ID, branch_id: BRANCH_ID, name: "PT · Aarav", trainer_id: "staff-coach-1", starts_at: at(today, 9, 30).toISOString(), duration_minutes: 45, capacity: 1, status: "scheduled" },
    { id: "class-3", organization_id: ORG_ID, branch_id: BRANCH_ID, name: "Evening HIIT", trainer_id: "staff-coach-1", starts_at: at(today, 18).toISOString(), duration_minutes: 45, capacity: 10, status: "scheduled" },
    { id: "class-4", organization_id: ORG_ID, branch_id: BRANCH_ID, name: "Mobility", trainer_id: "staff-coach-2", starts_at: at(today, 8).toISOString(), duration_minutes: 40, capacity: 8, status: "scheduled" },
    { id: "class-5", organization_id: ORG_ID, branch_id: BRANCH_ID, name: "PT · Diya", trainer_id: "staff-coach-1", starts_at: at(addDays(today, 1), 8).toISOString(), duration_minutes: 45, capacity: 1, status: "scheduled" },
  ];
  const bookings: ClassBookingRow[] = [
    { id: "booking-1", class_id: "class-1", member_id: "member-1", status: "booked", member: { first_name: "Aarav", last_name: "Mehta" } },
    { id: "booking-2", class_id: "class-1", member_id: "member-4", status: "booked", member: { first_name: "Isha", last_name: "Rao" } },
    { id: "booking-3", class_id: "class-1", member_id: "member-13", status: "booked", member: { first_name: "Rahul", last_name: "Das" } },
    { id: "booking-4", class_id: "class-2", member_id: "member-1", status: "booked", member: { first_name: "Aarav", last_name: "Mehta" } },
    { id: "booking-5", class_id: "class-3", member_id: "member-4", status: "booked", member: { first_name: "Isha", last_name: "Rao" } },
    { id: "booking-6", class_id: "class-3", member_id: "member-7", status: "booked", member: { first_name: "Vihaan", last_name: "Gupta" } },
    { id: "booking-7", class_id: "class-5", member_id: "member-4", status: "booked", member: { first_name: "Isha", last_name: "Rao" } },
  ];

  const expenses: Expense[] = [
    { id: "exp-1", organization_id: ORG_ID, branch_id: BRANCH_ID, category: "Rent", description: "Floor rent", amount_minor: 85_000_00, expense_date: dayString(addDays(today, -5)) },
    { id: "exp-2", organization_id: ORG_ID, branch_id: BRANCH_ID, category: "Salaries", description: "Coaching team", amount_minor: 1_35_000_00, expense_date: dayString(addDays(today, -4)) },
    { id: "exp-3", organization_id: ORG_ID, branch_id: BRANCH_ID, category: "Utilities", description: "Electricity", amount_minor: 18_400_00, expense_date: dayString(addDays(today, -3)) },
    { id: "exp-4", organization_id: ORG_ID, branch_id: BRANCH_ID, category: "Maintenance", description: "Treadmill service", amount_minor: 6_500_00, expense_date: dayString(addDays(today, -28)) },
    { id: "exp-5", organization_id: ORG_ID, branch_id: BRANCH_ID, category: "Rent", description: "Floor rent", amount_minor: 85_000_00, expense_date: dayString(addDays(today, -35)) },
    { id: "exp-6", organization_id: ORG_ID, branch_id: BRANCH_ID, category: "Salaries", description: "Coaching team", amount_minor: 1_35_000_00, expense_date: dayString(addDays(today, -34)) },
  ];

  const workoutPlans: WorkoutPlan[] = [
    { id: "workout-1", organization_id: ORG_ID, name: "Beginner full body", goal: "Build a habit", description: "Three days a week, full body.", is_archived: false, created_at: addDays(today, -60).toISOString() },
    { id: "workout-2", organization_id: ORG_ID, name: "Push pull legs", goal: "Strength", description: "Four days a week.", is_archived: false, created_at: addDays(today, -45).toISOString() },
    { id: "workout-3", organization_id: ORG_ID, name: "Fat loss circuit", goal: "Lose fat", description: "Conditioning with short rests.", is_archived: false, created_at: addDays(today, -30).toISOString() },
  ];
  const exercises: WorkoutExercise[] = [
    { id: "ex-1", plan_id: "workout-1", day_label: "Day A", exercise_name: "Goblet squat", sets: 3, reps: "10", rest_seconds: 60, instructions: null, position: 0 },
    { id: "ex-2", plan_id: "workout-1", day_label: "Day A", exercise_name: "Incline press", sets: 3, reps: "8", rest_seconds: 90, instructions: null, position: 1 },
    { id: "ex-3", plan_id: "workout-1", day_label: "Day B", exercise_name: "Lat pulldown", sets: 3, reps: "10", rest_seconds: 60, instructions: null, position: 2 },
    { id: "ex-4", plan_id: "workout-2", day_label: "Push", exercise_name: "Bench press", sets: 4, reps: "6", rest_seconds: 120, instructions: null, position: 0 },
    { id: "ex-5", plan_id: "workout-2", day_label: "Pull", exercise_name: "Deadlift", sets: 3, reps: "5", rest_seconds: 150, instructions: null, position: 1 },
    { id: "ex-6", plan_id: "workout-3", day_label: "Circuit", exercise_name: "Kettlebell swing", sets: 4, reps: "15", rest_seconds: 30, instructions: null, position: 0 },
  ];
  const workoutAssignments = members.slice(0, 18).map((m, i) => ({
    member_id: m.id,
    plan_id: workoutPlans[i % 3].id,
    status: "active" as const,
  }));

  const dietPlans: DietPlan[] = [
    { id: "diet-1", organization_id: ORG_ID, name: "Lean maintenance", description: "Balanced Indian meals", target_calories: 2200, target_protein_g: 140, target_carbs_g: 230, target_fat_g: 65, is_archived: false },
    { id: "diet-2", organization_id: ORG_ID, name: "Cut phase", description: "Higher protein, lower carbs", target_calories: 1800, target_protein_g: 150, target_carbs_g: 160, target_fat_g: 55, is_archived: false },
  ];
  const meals: DietMealWithItems[] = [
    { id: "meal-1", plan_id: "diet-1", name: "Breakfast", timing: "8:00", coach_notes: null, position: 0, items: [
      { id: "item-1", meal_id: "meal-1", food_item: "Poha with peanuts", portion: "1 bowl", notes: null, position: 0 },
      { id: "item-2", meal_id: "meal-1", food_item: "Greek yoghurt", portion: "200 g", notes: null, position: 1 },
    ] },
    { id: "meal-2", plan_id: "diet-1", name: "Lunch", timing: "13:00", coach_notes: null, position: 1, items: [
      { id: "item-3", meal_id: "meal-2", food_item: "Dal, rice, salad", portion: "1 plate", notes: null, position: 0 },
    ] },
    { id: "meal-3", plan_id: "diet-2", name: "Breakfast", timing: "7:30", coach_notes: null, position: 0, items: [
      { id: "item-4", meal_id: "meal-3", food_item: "Egg bhurji", portion: "3 eggs", notes: null, position: 0 },
    ] },
  ];
  const dietAssignments = members.slice(0, 12).map((m, i) => ({
    member_id: m.id,
    plan_id: dietPlans[i % 2].id,
    status: "active" as const,
  }));

  const invoices: Invoice[] = members.slice(0, 6).map((m, i) => ({
    id: `invoice-${i + 1}`,
    organization_id: ORG_ID,
    member_id: m.id,
    membership_id: memberships[i].id,
    invoice_number: `INV-2026-${String(i + 1).padStart(3, "0")}`,
    issued_on: dayString(addDays(today, -(i + 2))),
    due_on: dayString(addDays(today, 5 - i)),
    total_minor: plans[i % 3].price_minor,
    status: i < 3 ? "paid" : "issued",
    notes: null,
  }));
  const invoicePayments: DemoStore["invoicePayments"] = {};
  invoices.forEach((inv, i) => {
    invoicePayments[inv.id] = i < 3 ? [{ amount_minor: inv.total_minor, status: "paid" }] : [];
  });

  const renewals: MembershipRenewal[] = members.slice(0, 2).map((m, i) => ({
    id: `renewal-${i + 1}`,
    membership_id: memberships[i].id,
    member_id: m.id,
    previous_end_date: dayString(addDays(today, -30)),
    new_end_date: memberships[i].end_date,
    extended_days: 30,
    amount_minor: 150_000,
    note: "Renewed at front desk",
    created_at: addDays(today, -(3 + i * 12)).toISOString(),
  }));

  const notifications: AppNotification[] = [
    { id: "notif-1", organization_id: ORG_ID, user_id: "demo-user-owner", title: "5 memberships end this week", body: "Open the owner dashboard to send renewal reminders.", type: "warning", read_at: null, created_at: addDays(today, -1).toISOString() },
    { id: "notif-2", organization_id: ORG_ID, user_id: "demo-user-owner", title: "Monthly rent recorded", body: "₹85,000 rent for the current month.", type: "info", read_at: null, created_at: addDays(today, -2).toISOString() },
    { id: "notif-3", organization_id: ORG_ID, user_id: "demo-user-coach-1", title: "3 check-ins today", body: "Your members are on the floor.", type: "success", read_at: null, created_at: addDays(today, -1).toISOString() },
  ];

  const roster: OrgMemberRow[] = [
    { user_id: "demo-user-owner", role: "owner", full_name: "Arjun Owner", email: "owner@demogym.test" },
    { user_id: "demo-user-manager", role: "manager", full_name: "Neel Manager", email: "manager@demogym.test" },
    { user_id: "demo-user-coach-1", role: "trainer", full_name: "Rhea Kapoor", email: "coach1@demogym.test" },
    { user_id: "demo-user-coach-2", role: "trainer", full_name: "Vikram Sethi", email: "coach2@demogym.test" },
    { user_id: "demo-user-coach-3", role: "trainer", full_name: "Farah Ali", email: "coach3@demogym.test" },
    { user_id: "demo-user-desk", role: "receptionist", full_name: "Meghna Desk", email: "desk@demogym.test" },
  ];

  store = {
    organization,
    branch,
    plans,
    members,
    memberships,
    renewals,
    notes,
    payments,
    attendance,
    enquiries,
    staff,
    salaries: staff.map((s, i) => ({ staff_id: s.id, base_salary_minor: 2_000_000 + i * 250_000 })),
    payroll: [],
    dayCloses: [],
    classes,
    bookings,
    waitlist: [{ id: "wait-1", class_id: "class-5", member_id: "member-2" }],
    followUps: [
      { id: "fu-1", enquiry_id: "enq-4", due_at: addDays(today, -1).toISOString(), done_at: addDays(today, -1).toISOString(), outcome: "Called. Wants a trial first." },
      { id: "fu-2", enquiry_id: "enq-4", due_at: today.toISOString(), done_at: null, outcome: null },
      { id: "fu-3", enquiry_id: "enq-3", due_at: addDays(today, -2).toISOString(), done_at: null, outcome: null },
    ],
    expenses,
    roster,
    invites: [],
    notifications,
    workoutPlans,
    exercises,
    workoutAssignments,
    dietPlans,
    meals,
    dietAssignments,
    measurements,
    invoices,
    invoicePayments,
  };
  return store;
}

// ---------------------------------------------------------------------------
// API surface (same names and shapes as ./api.ts)
// ---------------------------------------------------------------------------

const todayStr = () => dayString(new Date());
const nowIso = () => new Date().toISOString();

function planRows<T extends WorkoutPlan | DietPlan>(
  plans: T[],
  assignments: { member_id: string; plan_id: string; status: "active" | "ended" }[],
  children: { id: string }[],
  childKey: "exercises" | "meals",
): (T & Record<string, unknown>)[] {
  return plans.map((plan) => ({
    ...plan,
    [childKey]: [{ count: children.filter((c) => "plan_id" in c && (c as unknown as { plan_id: string }).plan_id === plan.id).length }],
    assignments: assignments
      .filter((a) => a.plan_id === plan.id)
      .map((a) => {
        const member = gym().members.find((m) => m.id === a.member_id);
        return {
          member_id: a.member_id,
          status: a.status,
          member: member ? { first_name: member.first_name, last_name: member.last_name } : null,
        };
      }),
  }));
}

function sum(rows: { amount_minor: number }[]): number {
  return rows.reduce((total, row) => total + row.amount_minor, 0);
}

export const demoApi: Record<string, (...args: any[]) => any> = {
  // Members -----------------------------------------------------------------
  async listMembers(_orgId: string, options: { status?: Member["status"] } = {}) {
    let rows = [...gym().members].sort((a, b) => b.joined_on.localeCompare(a.joined_on));
    if (options.status) rows = rows.filter((m) => m.status === options.status);
    return rows;
  },
  async createMember(_orgId: string, input: Partial<Member> & { first_name: string; phone: string }) {
    const member: Member = {
      id: id("member"),
      organization_id: ORG_ID,
      member_code: `IH-${String(gym().members.length + 1).padStart(3, "0")}`,
      last_name: "",
      email: null,
      date_of_birth: null,
      gender: null,
      address: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      trainer_id: null,
      status: "active",
      notes: null,
      ...input,
      joined_on: input.joined_on ?? todayStr(),
    } as Member;
    gym().members.push(member);
    return member;
  },
  async updateMember(memberId: string, patch: Partial<Member>) {
    const member = gym().members.find((m) => m.id === memberId);
    if (!member) throw new Error("That member no longer exists");
    Object.assign(member, patch);
  },
  async saveMemberGoal(memberId: string, input: { goal: string | null; healthFlags: string[]; clearanceDate: string | null; dietPreference?: string | null }) {
    const member = gym().members.find((m) => m.id === memberId);
    if (!member) throw new Error("That member no longer exists");
    member.goal = input.goal;
    member.health_flags = input.healthFlags;
    member.clearance_date = input.clearanceDate;
    if (input.dietPreference !== undefined) member.diet_preference = input.dietPreference;
  },

  // Plans & memberships ------------------------------------------------------
  async listPlans(_orgId: string, options: { includeInactive?: boolean } = {}) {
    return gym().plans.filter((p) => options.includeInactive || p.is_active).sort((a, b) => a.name.localeCompare(b.name));
  },
  async createPlan(_orgId: string, input: { name: string; duration_days: number; price_minor: number; description?: string; tax_rate_bp?: number; sac_code?: string | null }) {
    const plan: MembershipPlan = {
      id: id("plan"),
      organization_id: ORG_ID,
      name: input.name,
      description: input.description ?? null,
      duration_days: input.duration_days,
      price_minor: input.price_minor,
      joining_fee_minor: 0,
      is_active: true,
      tax_rate_bp: input.tax_rate_bp ?? 0,
      sac_code: input.sac_code ?? null,
    };
    gym().plans.push(plan);
    return plan;
  },
  async updatePlan(planId: string, patch: Partial<MembershipPlan>) {
    const plan = gym().plans.find((p) => p.id === planId);
    if (!plan) throw new Error("That plan no longer exists");
    Object.assign(plan, patch);
  },
  async listMemberships(_orgId: string, options: { expiringWithinDays?: number } = {}) {
    let rows = [...gym().memberships].sort((a, b) => a.end_date.localeCompare(b.end_date));
    if (options.expiringWithinDays != null) {
      const end = dayString(addDays(new Date(), options.expiringWithinDays));
      rows = rows.filter((m) => m.end_date >= todayStr() && m.end_date <= end);
    }
    return rows;
  },
  async listMembershipsForMember(_orgId: string, memberId: string) {
    return gym().memberships.filter((m) => m.member_id === memberId).sort((a, b) => b.end_date.localeCompare(a.end_date));
  },
  async assignMembership(_orgId: string, input: { id?: string; member_id: string; plan_id: string; plan_name: string; price_minor: number; start_date: string; end_date: string }) {
    const membership: MemberMembership = {
      id: id("membership"),
      organization_id: ORG_ID,
      status: "active",
      ...input,
    };
    gym().memberships = gym().memberships.filter((m) => m.id !== membership.id);
    gym().memberships.push(membership);
    return membership;
  },
  async updateMembershipExpiry(membershipId: string, endDate: string, opts: { amount_minor?: number; note?: string } = {}) {
    const membership = gym().memberships.find((m) => m.id === membershipId);
    if (!membership) throw new Error("That membership no longer exists");
    gym().renewals.unshift({
      id: id("renewal"),
      membership_id: membership.id,
      member_id: membership.member_id,
      previous_end_date: membership.end_date,
      new_end_date: endDate,
      extended_days: Math.round((new Date(endDate).getTime() - new Date(membership.end_date).getTime()) / DAY),
      amount_minor: opts.amount_minor ?? 0,
      note: opts.note ?? null,
      created_at: nowIso(),
    });
    membership.end_date = endDate;
    membership.status = "active";
  },
  async freezeMembership(membershipId: string) {
    const membership = gym().memberships.find((m) => m.id === membershipId);
    if (membership) membership.status = "frozen";
  },
  async resumeMembership(membershipId: string) {
    const membership = gym().memberships.find((m) => m.id === membershipId);
    if (membership) membership.status = "active";
  },
  async listRenewals(_orgId: string, memberId: string, limit = 20) {
    return gym().renewals.filter((r) => r.member_id === memberId).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  },
  async listInternalNotes(_orgId: string, memberId: string, limit = 20) {
    return gym().notes.filter((n) => n.member_id === memberId).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  },
  async addInternalNote(_orgId: string, memberId: string, body: string) {
    gym().notes.unshift({ id: id("note"), member_id: memberId, body: body.trim(), created_at: nowIso() });
  },

  // Payments and invoices ----------------------------------------------------
  async listPayments(_orgId: string, options: { status?: Payment["status"]; memberId?: string; limit?: number } = {}) {
    let rows = [...gym().payments].sort((a, b) => b.paid_on.localeCompare(a.paid_on));
    if (options.status) rows = rows.filter((p) => p.status === options.status);
    if (options.memberId) rows = rows.filter((p) => p.member_id === options.memberId);
    return rows.slice(0, options.limit ?? 200);
  },
  async recordPayment(_orgId: string, input: { member_id: string; membership_id?: string | null; amount_minor: number; method: Payment["method"]; status: Payment["status"]; paid_on?: string; description?: string }) {
    const payment: Payment = {
      id: id("payment"),
      organization_id: ORG_ID,
      member_id: input.member_id,
      membership_id: input.membership_id ?? null,
      amount_minor: input.amount_minor,
      currency: "INR",
      method: input.method,
      status: input.status,
      paid_on: input.paid_on ?? todayStr(),
      description: input.description ?? null,
    };
    gym().payments.unshift(payment);
    return payment;
  },
  async settlePayment(paymentId: string, input: { method: Payment["method"]; paid_on?: string }) {
    const payment = gym().payments.find((p) => p.id === paymentId);
    if (!payment) throw new Error("That payment no longer exists");
    payment.status = "paid";
    payment.method = input.method;
    payment.paid_on = input.paid_on ?? todayStr();
  },
  async refundPayment(paymentId: string, reason: string) {
    const payment = gym().payments.find((p) => p.id === paymentId);
    if (!payment) throw new Error("That payment no longer exists");
    if (payment.status === "refunded") return;
    if (payment.status !== "paid") throw new Error("Only a confirmed payment can be refunded");
    if (reason.trim().length < 3) throw new Error("Enter a reason for the refund");
    payment.status = "refunded";
  },
  async listInvoices(_orgId: string) {
    return gym().invoices.map((invoice) => {
      const member = gym().members.find((m) => m.id === invoice.member_id);
      return {
        ...invoice,
        member: member ? { first_name: member.first_name, last_name: member.last_name } : null,
        payments: gym().invoicePayments[invoice.id] ?? [],
      };
    }) as InvoiceListRow[];
  },
  async createInvoice(_orgId: string, input: { member_id: string; membership_id?: string | null; total_minor: number; issued_on?: string; due_on?: string; notes?: string }) {
    const invoice: Invoice = {
      id: id("invoice"),
      organization_id: ORG_ID,
      member_id: input.member_id,
      membership_id: input.membership_id ?? null,
      invoice_number: `INV-2026-${String(gym().invoices.length + 1).padStart(3, "0")}`,
      issued_on: input.issued_on ?? todayStr(),
      due_on: input.due_on ?? null,
      total_minor: input.total_minor,
      status: "issued",
      notes: input.notes ?? null,
    };
    gym().invoices.unshift(invoice);
    gym().invoicePayments[invoice.id] = [];
    return invoice;
  },
  async applyInvoiceGst(invoiceId: string, input: { tax_rate_bp: number; place_of_supply: string | null; customer_gstin: string | null; sac_code: string | null }) {
    const invoice = gym().invoices.find((i) => i.id === invoiceId);
    if (!invoice) throw new Error("That invoice does not exist");
    Object.assign(invoice, input, splitGst(invoice.total_minor, input.tax_rate_bp));
  },
  async voidInvoice(invoiceId: string) {
    const invoice = gym().invoices.find((i) => i.id === invoiceId);
    if (invoice) invoice.status = "void";
  },

  // Attendance ---------------------------------------------------------------
  async listAttendance(_orgId: string, options: { since?: string; limit?: number } = {}) {
    let rows = [...gym().attendance].sort((a, b) => b.check_in.localeCompare(a.check_in));
    if (options.since) rows = rows.filter((a) => a.check_in >= options.since!);
    return rows.slice(0, options.limit ?? 200);
  },
  async listMemberAttendance(_orgId: string, memberId: string, limit = 10) {
    return gym().attendance.filter((a) => a.member_id === memberId).sort((a, b) => b.check_in.localeCompare(a.check_in)).slice(0, limit);
  },
  async checkInMember(_orgId: string, memberId: string) {
    // Same rule as 0042: an open visit older than 3 hours closes at its own
    // check-in time; a newer one still blocks a second check-in.
    const cutoff = Date.now() - 3 * 3600_000;
    for (const a of gym().attendance) {
      if (a.member_id === memberId && !a.check_out && Date.parse(a.check_in) < cutoff) a.check_out = a.check_in;
    }
    const open = gym().attendance.find((a) => a.member_id === memberId && !a.check_out);
    if (open) throw new Error("This member already has an open check-in");
    const row: AttendanceRecord = {
      id: id("visit"),
      organization_id: ORG_ID,
      branch_id: BRANCH_ID,
      member_id: memberId,
      check_in: nowIso(),
      check_out: null,
      method: "manual",
    };
    gym().attendance.unshift(row);
    return row;
  },
  async checkOutMember(attendanceId: string) {
    const row = gym().attendance.find((a) => a.id === attendanceId);
    if (!row) throw new Error("Could not record the check-out: no open check-in found");
    row.check_out = nowIso();
  },

  // Enquiries ----------------------------------------------------------------
  async listEnquiries(_orgId: string, options: { status?: Enquiry["status"] } = {}) {
    return gym().enquiries
      .filter((e) => !options.status || e.status === options.status)
      .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  },
  async createEnquiry(_orgId: string, input: { name: string; phone: string; email?: string; interest?: string; source?: Enquiry["source"]; follow_up_date?: string; notes?: string }) {
    const enquiry: Enquiry = {
      id: id("enq"),
      organization_id: ORG_ID,
      name: input.name,
      phone: input.phone,
      email: input.email ?? null,
      interest: input.interest ?? null,
      source: input.source ?? "walk_in",
      status: "new",
      follow_up_date: input.follow_up_date ?? null,
      notes: input.notes ?? null,
      converted_member_id: null,
      created_at: nowIso(),
    };
    gym().enquiries.unshift(enquiry);
    return enquiry;
  },
  async updateEnquiry(enquiryId: string, patch: Partial<Enquiry>) {
    const enquiry = gym().enquiries.find((e) => e.id === enquiryId);
    if (!enquiry) throw new Error("That enquiry no longer exists");
    Object.assign(enquiry, patch);
  },
  async bookTrial(enquiryId: string, trialAt: string) {
    const enquiry = gym().enquiries.find((e) => e.id === enquiryId);
    if (!enquiry) throw new Error("That enquiry no longer exists");
    Object.assign(enquiry, { status: "trial_booked", trial_at: trialAt });
  },
  async markEnquiryLost(enquiryId: string, reason: string) {
    const enquiry = gym().enquiries.find((e) => e.id === enquiryId);
    if (!enquiry) throw new Error("That enquiry no longer exists");
    Object.assign(enquiry, { status: "lost", lost_reason: reason });
  },
  async listFollowUps(enquiryId: string) {
    return gym().followUps
      .filter((f) => f.enquiry_id === enquiryId)
      .sort((a, b) => a.due_at.localeCompare(b.due_at));
  },
  async listOpenFollowUps(_orgId: string) {
    return gym().followUps.filter((f) => !f.done_at).sort((a, b) => a.due_at.localeCompare(b.due_at));
  },
  async scheduleFollowUp(enquiryId: string, dueAt: string) {
    const enquiry = gym().enquiries.find((e) => e.id === enquiryId);
    if (!enquiry) throw new Error("That enquiry no longer exists");
    gym().followUps.push({ id: id("fu"), enquiry_id: enquiryId, due_at: dueAt, done_at: null, outcome: null });
    if (enquiry.status === "new" || enquiry.status === "contacted") enquiry.status = "follow_up";
    enquiry.follow_up_date = dueAt.slice(0, 10);
  },
  async completeFollowUp(followUpId: string, outcome: string) {
    const row = gym().followUps.find((f) => f.id === followUpId);
    if (!row) throw new Error("That follow-up does not exist");
    Object.assign(row, { done_at: nowIso(), outcome: outcome.trim() || null });
  },
  async convertEnquiry(input: { enquiry_id: string; first_name?: string; last_name?: string; plan_id?: string | null; start_date?: string | null; end_date?: string | null }) {
    const enquiry = gym().enquiries.find((e) => e.id === input.enquiry_id);
    if (!enquiry) throw new Error("That enquiry no longer exists");
    const name = enquiry.name.split(" ");
    const member = await demoApi.createMember(ORG_ID, {
      first_name: input.first_name ?? name[0],
      last_name: input.last_name ?? name.slice(1).join(" "),
      phone: enquiry.phone,
      joined_on: todayStr(),
    });
    if (input.plan_id) {
      const plan = gym().plans.find((p) => p.id === input.plan_id);
      if (plan) {
        const end = input.end_date ?? dayString(addDays(new Date(), plan.duration_days));
        await demoApi.assignMembership(ORG_ID, {
          member_id: member.id,
          plan_id: plan.id,
          plan_name: plan.name,
          price_minor: plan.price_minor,
          start_date: input.start_date ?? todayStr(),
          end_date: end,
        });
      }
    }
    enquiry.status = "converted";
    enquiry.converted_member_id = member.id;
    return member;
  },

  // Staff, classes, branches ------------------------------------------------
  async listStaff(_orgId: string) {
    return [...gym().staff].sort((a, b) => a.name.localeCompare(b.name));
  },
  async createStaffMember(_orgId: string, input: { name: string; phone: string; email?: string; job_role: string; joined_on?: string }) {
    const row: StaffMember = {
      id: id("staff"),
      organization_id: ORG_ID,
      branch_id: BRANCH_ID,
      user_id: null,
      name: input.name,
      phone: input.phone,
      email: input.email ?? null,
      job_role: input.job_role,
      employment_status: "active",
      joined_on: input.joined_on ?? todayStr(),
    };
    gym().staff.push(row);
    return row;
  },
  async updateStaffMember(staffId: string, patch: Partial<StaffMember>) {
    const row = gym().staff.find((s) => s.id === staffId);
    if (!row) throw new Error("That staff record no longer exists");
    Object.assign(row, patch);
  },
  async listClasses(_orgId: string, options: { upcomingOnly?: boolean } = {}) {
    return gym().classes
      .filter((c) => !options.upcomingOnly || c.starts_at >= nowIso())
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  },
  async createClass(_orgId: string, input: { name: string; starts_at: string; capacity: number; duration_minutes?: number; trainer_id?: string | null }) {
    const row: GymClass = {
      id: id("class"),
      organization_id: ORG_ID,
      branch_id: BRANCH_ID,
      name: input.name,
      trainer_id: input.trainer_id ?? null,
      starts_at: input.starts_at,
      duration_minutes: input.duration_minutes ?? 60,
      capacity: input.capacity,
      status: "scheduled",
    };
    gym().classes.push(row);
    return row;
  },
  async listClassBookings(_orgId: string) {
    return gym().bookings.map((b) => {
      const member = gym().members.find((m) => m.id === b.member_id);
      return {
        ...b,
        member: member ? { first_name: member.first_name, last_name: member.last_name } : b.member,
      };
    });
  },
  async bookMemberIntoClass(_orgId: string, classId: string, memberId: string) {
    const existing = gym().bookings.find((b) => b.class_id === classId && b.member_id === memberId);
    const member = gym().members.find((m) => m.id === memberId);
    gym().waitlist = gym().waitlist.filter((w) => w.class_id !== classId || w.member_id !== memberId);
    if (existing) {
      existing.status = "booked";
      return;
    }
    gym().bookings.push({
      id: id("booking"),
      class_id: classId,
      member_id: memberId,
      status: "booked",
      member: member ? { first_name: member.first_name, last_name: member.last_name } : null,
    });
  },
  async setClassBookingStatus(bookingId: string, status: ClassBookingRow["status"]) {
    const booking = gym().bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error("That booking no longer exists");
    booking.status = status;
    // Mirrors the 0037 trigger: a freed seat goes to the first member waiting.
    const next = gym().waitlist.find((w) => w.class_id === booking.class_id);
    if (status === "cancelled" && next) await demoApi.bookMemberIntoClass(ORG_ID, next.class_id, next.member_id);
  },
  async listClassWaitlist(_orgId: string) {
    return [...gym().waitlist];
  },
  async addToClassWaitlist(classId: string, memberId: string) {
    if (gym().waitlist.some((w) => w.class_id === classId && w.member_id === memberId)) return;
    gym().waitlist.push({ id: id("wait"), class_id: classId, member_id: memberId });
  },
  async removeFromClassWaitlist(waitlistId: string) {
    gym().waitlist = gym().waitlist.filter((w) => w.id !== waitlistId);
  },
  async listBranches() {
    return [gym().branch];
  },
  async createBranch(_orgId: string, input: { name: string; address?: string }) {
    const row: Branch = {
      id: id("branch"),
      organization_id: ORG_ID,
      name: input.name,
      address: input.address ?? null,
      is_primary: false,
      is_archived: false,
    };
    return row;
  },
  async listStaffCompensation() {
    return [...gym().salaries];
  },
  async saveStaffSalary(_orgId: string, staffId: string, baseSalaryMinor: number) {
    const salary = gym().salaries.find((s) => s.staff_id === staffId);
    if (salary) salary.base_salary_minor = baseSalaryMinor;
    else gym().salaries.push({ staff_id: staffId, base_salary_minor: baseSalaryMinor });
  },
  // Same arithmetic as day_close_summary() in 0039, over the sample gym.
  async getDayClose(_orgId: string, date?: string) {
    const today = dayKey();
    const day = date || today;
    const paid = (method: string) =>
      gym().payments.filter((p) => p.paid_on === day && p.status === "paid" && p.method === method)
        .reduce((sum, p) => sum + p.amount_minor, 0);
    const byStatus = (status: string) =>
      gym().payments.filter((p) => p.paid_on === day && p.status === status).reduce((sum, p) => sum + p.amount_minor, 0);
    const live: DayTotals = {
      cash_minor: paid("cash"),
      upi_minor: paid("upi"),
      card_minor: paid("card"),
      bank_minor: paid("bank_transfer"),
      other_minor: paid("other"),
      pending_minor: byStatus("pending"),
      refunded_minor: byStatus("refunded"),
      expenses_minor: gym().expenses.filter((e) => e.expense_date === day).reduce((sum, e) => sum + e.amount_minor, 0),
      payment_count: gym().payments.filter((p) => p.paid_on === day && p.status === "paid").length,
    };
    const close = gym().dayCloses.find((c) => c.business_date === day) ?? null;
    return { business_date: day, today, live, close: close && { ...close } };
  },
  async closeDay(orgId: string, date: string, countedCashMinor: number, note: string) {
    const existing = gym().dayCloses.find((c) => c.business_date === date);
    if (existing) return { ...existing };
    if (date > dayKey()) throw new Error("You cannot close a day that has not started yet");
    const { live } = await demoApi.getDayClose(orgId, date);
    const row: DayClose = {
      ...live,
      id: id("close"),
      business_date: date,
      counted_cash_minor: countedCashMinor,
      cash_variance_minor: countedCashMinor - live.cash_minor,
      note: note || null,
      closed_at: new Date().toISOString(),
    };
    gym().dayCloses.push(row);
    return { ...row };
  },
  async listPayroll(_orgId: string, month: string) {
    return gym().payroll.filter((e) => e.period_month === month).map((e) => ({ ...e }));
  },
  async generatePayroll(_orgId: string, month: string) {
    const due = gym().staff.filter(
      (s) =>
        s.employment_status === "active" &&
        !gym().payroll.some((e) => e.staff_id === s.id && e.period_month === month),
    );
    const drafts = due.flatMap((s): PayrollEntry[] => {
      const salary = gym().salaries.find((c) => c.staff_id === s.id);
      return salary
        ? [{ id: `pay-${s.id}-${month}`, staff_id: s.id, period_month: month, base_minor: salary.base_salary_minor, commission_minor: 0, deductions_minor: 0, status: "draft", paid_on: null }]
        : [];
    });
    gym().payroll.push(...drafts);
    return drafts.length;
  },
  async updatePayrollDraft(entryId: string, patch: Partial<PayrollEntry>) {
    Object.assign(gym().payroll.find((e) => e.id === entryId) ?? {}, patch);
  },
  async approvePayroll(entryId: string) {
    Object.assign(gym().payroll.find((e) => e.id === entryId) ?? {}, { status: "approved" });
  },
  async markPayrollPaid(entryId: string, paidOn: string) {
    Object.assign(gym().payroll.find((e) => e.id === entryId) ?? {}, { status: "paid", paid_on: paidOn });
  },
  async listExpenses(_orgId: string, options: { since?: string } = {}) {
    return gym().expenses
      .filter((e) => !options.since || e.expense_date >= options.since)
      .sort((a, b) => b.expense_date.localeCompare(a.expense_date));
  },
  async createExpense(_orgId: string, input: { category: string; amount_minor: number; expense_date?: string; description?: string }) {
    const row: Expense = {
      id: id("exp"),
      organization_id: ORG_ID,
      branch_id: BRANCH_ID,
      category: input.category,
      description: input.description ?? null,
      amount_minor: input.amount_minor,
      expense_date: input.expense_date ?? todayStr(),
    };
    gym().expenses.unshift(row);
    return row;
  },
  async listOrgMembers() {
    return [...gym().roster];
  },
  async updateOrgMemberRole(_orgId: string, userId: string, role: OrgRole) {
    const row = gym().roster.find((r) => r.user_id === userId);
    if (row) row.role = role;
  },
  async removeOrgMember(_orgId: string, userId: string) {
    gym().roster = gym().roster.filter((r) => r.user_id !== userId);
    for (const s of gym().staff) if (s.user_id === userId) s.user_id = null;
  },
  async listStaffInvites() {
    return [...gym().invites];
  },
  async createStaffInvite(_orgId: string, input: Pick<StaffInvite, "staff_id" | "email" | "role">) {
    gym().invites = [
      { ...input, id: id("invite"), expires_at: addDays(new Date(), 7).toISOString() },
      ...gym().invites.filter((i) => i.staff_id !== input.staff_id && i.email !== input.email),
    ];
  },
  async revokeStaffInvite(inviteId: string) {
    gym().invites = gym().invites.filter((i) => i.id !== inviteId);
  },
  async listNotifications() {
    return [...gym().notifications].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async createNotification(_orgId: string, input: { user_id: string; title: string; body?: string; type?: AppNotification["type"] }) {
    gym().notifications.unshift({
      id: id("notif"),
      organization_id: ORG_ID,
      user_id: input.user_id,
      title: input.title,
      body: input.body ?? null,
      type: input.type ?? "task",
      read_at: null,
      created_at: nowIso(),
    });
  },
  async markNotificationRead(notificationId: string) {
    const row = gym().notifications.find((n) => n.id === notificationId);
    if (row) row.read_at = nowIso();
  },

  // Plans and progress -------------------------------------------------------
  async listWorkoutPlans(_orgId: string, options: { includeArchived?: boolean } = {}) {
    const plans = gym().workoutPlans.filter((p) => options.includeArchived || !p.is_archived);
    return planRows(plans, gym().workoutAssignments, gym().exercises, "exercises") as unknown as WorkoutPlanListRow[];
  },
  async listWorkoutExercises(planId: string) {
    return gym().exercises.filter((e) => e.plan_id === planId).sort((a, b) => a.position - b.position);
  },
  async createWorkoutPlan(_orgId: string, input: { name: string; goal?: string; description?: string; exercises?: Partial<WorkoutExercise>[] }) {
    const plan: WorkoutPlan = {
      id: id("workout"),
      organization_id: ORG_ID,
      name: input.name,
      goal: input.goal ?? null,
      description: input.description ?? null,
      is_archived: false,
      created_at: nowIso(),
    };
    gym().workoutPlans.unshift(plan);
    (input.exercises ?? []).forEach((exercise, position) => {
      gym().exercises.push({
        id: id("ex"),
        plan_id: plan.id,
        day_label: exercise.day_label ?? null,
        exercise_name: exercise.exercise_name ?? "Exercise",
        sets: exercise.sets ?? null,
        reps: exercise.reps ?? null,
        rest_seconds: exercise.rest_seconds ?? null,
        instructions: null,
        position,
      });
    });
    return plan;
  },
  async addWorkoutExercise(planId: string, input: Partial<WorkoutExercise> & { exercise_name: string }) {
    const position = gym().exercises.filter((e) => e.plan_id === planId).length;
    gym().exercises.push({
      id: id("ex"),
      plan_id: planId,
      day_label: input.day_label ?? null,
      exercise_name: input.exercise_name,
      sets: input.sets ?? null,
      reps: input.reps ?? null,
      rest_seconds: input.rest_seconds ?? null,
      instructions: input.instructions ?? null,
      position,
    });
  },
  async assignWorkoutPlan(_orgId: string, input: { member_id: string; plan_id: string }) {
    for (const row of gym().workoutAssignments) {
      if (row.member_id === input.member_id && row.status === "active") row.status = "ended";
    }
    gym().workoutAssignments.push({ member_id: input.member_id, plan_id: input.plan_id, status: "active" });
  },
  async listDietPlans(_orgId: string, options: { includeArchived?: boolean } = {}) {
    const plans = gym().dietPlans.filter((p) => options.includeArchived || !p.is_archived);
    return planRows(plans, gym().dietAssignments, gym().meals, "meals") as unknown as DietPlanListRow[];
  },
  async listDietMeals(planId: string) {
    return gym().meals.filter((m) => m.plan_id === planId).sort((a, b) => a.position - b.position);
  },
  async createDietPlan(_orgId: string, input: Partial<DietPlan> & { name: string }) {
    const plan: DietPlan = {
      id: id("diet"),
      organization_id: ORG_ID,
      name: input.name,
      description: input.description ?? null,
      target_calories: input.target_calories ?? null,
      target_protein_g: input.target_protein_g ?? null,
      target_carbs_g: input.target_carbs_g ?? null,
      target_fat_g: input.target_fat_g ?? null,
      is_archived: false,
    };
    gym().dietPlans.unshift(plan);
    return plan;
  },
  async addDietMeal(planId: string, input: { name: string; timing?: string; coach_notes?: string; items?: { food_item: string; portion?: string }[] }) {
    const mealId = id("meal");
    gym().meals.push({
      id: mealId,
      plan_id: planId,
      name: input.name,
      timing: input.timing ?? null,
      coach_notes: input.coach_notes ?? null,
      position: gym().meals.filter((m) => m.plan_id === planId).length,
      items: (input.items ?? []).map((item, position) => ({
        id: id("item"),
        meal_id: mealId,
        food_item: item.food_item,
        portion: item.portion ?? null,
        notes: null,
        position,
      })),
    });
  },
  async assignDietPlan(_orgId: string, input: { member_id: string; plan_id: string }) {
    for (const row of gym().dietAssignments) {
      if (row.member_id === input.member_id && row.status === "active") row.status = "ended";
    }
    gym().dietAssignments.push({ member_id: input.member_id, plan_id: input.plan_id, status: "active" });
  },
  async listMeasurements(_orgId: string, memberId: string, limit = 20) {
    return gym().measurements
      .filter((m) => m.member_id === memberId)
      .sort((a, b) => b.measured_on.localeCompare(a.measured_on))
      .slice(0, limit);
  },
  async recordMeasurement(_orgId: string, input: Partial<FitnessMeasurement> & { member_id: string }) {
    const measuredOn = input.measured_on ?? todayStr();
    const existing = gym().measurements.find((m) => m.member_id === input.member_id && m.measured_on === measuredOn);
    const row: FitnessMeasurement = {
      id: existing?.id ?? id("measure"),
      organization_id: ORG_ID,
      member_id: input.member_id,
      measured_on: measuredOn,
      weight_kg: input.weight_kg ?? null,
      height_cm: input.height_cm ?? null,
      body_fat_pct: input.body_fat_pct ?? null,
      chest_cm: input.chest_cm ?? null,
      waist_cm: input.waist_cm ?? null,
      hips_cm: input.hips_cm ?? null,
      arms_cm: input.arms_cm ?? null,
      thighs_cm: input.thighs_cm ?? null,
      notes: input.notes ?? null,
    };
    if (existing) Object.assign(existing, row);
    else gym().measurements.unshift(row);
  },

  // Reports, stats, workspace ------------------------------------------------
  async loadMonthlyReports(_orgId: string, months = 6) {
    return monthlyReports(months);
  },
  async loadDashboardStats() {
    return dashboardStats();
  },
  async saveOrganizationTheme(_orgId: string, patch: { mode: string }) {
    gym().organization.theme_mode = patch.mode;
  },
  async updateOrganization(_orgId: string, patch: { name?: string; phone?: string | null; address?: string | null; logo_url?: string | null }) {
    Object.assign(gym().organization, patch);
  },
  async saveGstDetails(_orgId: string, input: { gstin: string | null; legal_name: string | null }) {
    Object.assign(gym().organization, input, { state_code: input.gstin?.slice(0, 2) ?? null });
  },
  async removeWorkspace() {
    throw new Error("Removing the workspace is disabled in demo mode. Nothing here is real.");
  },
};

function dashboardStats(): DashboardStats {
  const members = gym().members;
  const memberships = gym().memberships;
  const today = todayStr();
  const monthStart = `${today.slice(0, 7)}-01`;
  const inSeven = dayString(addDays(new Date(), 7));
  return {
    totalMembers: members.length,
    activeMembers: members.filter((m) => m.status === "active").length,
    activeMemberships: memberships.filter((m) => m.status === "active").length,
    expiringSoon: memberships.filter((m) => m.status === "active" && m.end_date >= today && m.end_date <= inSeven).length,
    expiredMemberships: memberships.filter((m) => m.status === "active" && m.end_date < today).length,
    attendanceToday: gym().attendance.filter((a) => a.check_in.startsWith(today)).length,
    monthCollectionsMinor: sum(gym().payments.filter((p) => p.status === "paid" && p.paid_on >= monthStart)),
    pendingPaymentsMinor: sum(gym().payments.filter((p) => p.status === "pending")),
    monthExpensesMinor: sum(gym().expenses.filter((e) => e.expense_date >= monthStart)),
    newEnquiries: gym().enquiries.filter((e) => (e.created_at ?? "").slice(0, 10) >= monthStart).length,
    upcomingClasses: gym().classes.filter((c) => c.status === "scheduled" && c.starts_at >= nowIso()).length,
  };
}

function monthlyReports(months: number): ReportMonth[] {
  const first = new Date();
  first.setDate(1);
  first.setMonth(first.getMonth() - (months - 1));
  const buckets = Array.from({ length: months }, (_, i) => {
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
  for (const p of gym().payments) {
    const bucket = byMonth.get(p.paid_on.slice(0, 7));
    if (!bucket) continue;
    if (p.status === "paid") bucket.collectedMinor += p.amount_minor;
    if (p.status === "pending") bucket.pendingMinor += p.amount_minor;
  }
  for (const e of gym().expenses) {
    const bucket = byMonth.get(e.expense_date.slice(0, 7));
    if (bucket) bucket.expensesMinor += e.amount_minor;
  }
  for (const a of gym().attendance) {
    const bucket = byMonth.get(a.check_in.slice(0, 7));
    if (bucket) bucket.visits += 1;
  }
  for (const m of gym().members) {
    const bucket = byMonth.get(m.joined_on.slice(0, 7));
    if (bucket) bucket.newMembers += 1;
  }
  for (const r of gym().renewals) {
    const bucket = byMonth.get(r.created_at.slice(0, 7));
    if (bucket) bucket.renewals += 1;
  }
  return buckets;
}
