/**
 * Demo mode: a sample member at a sample gym, held in memory.
 *
 * Used so a gym owner (or a member before their gym adds them) can see the
 * whole app without an account. Nothing here touches the network: `demoClient`
 * answers the same query-builder calls the real Supabase client gets, from the
 * tables below, and forgets everything when the demo ends.
 * shortcut: filters other than eq/in/is/gte/lte and ilike inside or() are ignored; enough for this app's queries.
 */
import type { Session } from "@supabase/supabase-js";

let on = false;
/** "owner": the sample gym's owner, who is staff and not a member. */
export type DemoRole = "member" | "owner";
let role: DemoRole = "member";
export const isDemo = () => on;
export const demoRole = () => role;
export function setDemo(value: boolean, as: DemoRole = "member") {
  on = value;
  role = as;
  if (value) tables = as === "owner" ? ownerSeed(seed()) : seed();
}

export const DEMO_UID = "00000000-0000-4000-8000-00000000d001";
const MEMBER = "00000000-0000-4000-8000-00000000d002";
const ORG = "00000000-0000-4000-8000-00000000d003";
const TRAINER = "00000000-0000-4000-8000-00000000d004";
const WPLAN = "00000000-0000-4000-8000-00000000d005";
const DPLAN = "00000000-0000-4000-8000-00000000d006";

export const demoSession = {
  access_token: "demo",
  refresh_token: "demo",
  token_type: "bearer",
  expires_in: 3600,
  user: { id: DEMO_UID, email: "riya@example.com", aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "" },
} as unknown as Session;

type Row = Record<string, unknown>;
let tables: Record<string, Row[]> = {};
let seq = 0;
const uid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const at = (offset: number, hour: number, min = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
};

function seed(): Record<string, Row[]> {
  const exercises = [
    ["Day A · Push", "Barbell bench press", 4, "6-8", 120],
    ["Day A · Push", "Overhead press", 3, "8-10", 90],
    ["Day A · Push", "Incline dumbbell press", 3, "10-12", 75],
    ["Day A · Push", "Cable triceps pushdown", 3, "12-15", 60],
    ["Day B · Pull", "Deadlift", 3, "5", 150],
    ["Day B · Pull", "Lat pulldown", 4, "8-10", 90],
    ["Day B · Pull", "Seated cable row", 3, "10-12", 75],
    ["Day B · Pull", "Dumbbell curl", 3, "12", 60],
    ["Day C · Legs", "Back squat", 4, "6-8", 150],
    ["Day C · Legs", "Romanian deadlift", 3, "8-10", 120],
    ["Day C · Legs", "Leg press", 3, "12", 90],
    ["Day C · Legs", "Standing calf raise", 4, "15", 45],
  ] as const;
  const sessions: Row[] = [];
  const sets: Row[] = [];
  [-9, -7, -5, -2].forEach((offset, i) => {
    const id = uid();
    sessions.push({ id, member_id: MEMBER, organization_id: ORG, plan_id: WPLAN, performed_on: day(offset), created_at: at(offset, 7), duration_minutes: 55 + i * 3, note: null, completed_at: at(offset, 8) });
    exercises.filter((e) => e[0] === ["Day A · Push", "Day B · Pull", "Day C · Legs", "Day A · Push"][i]).forEach((e, n) => {
      for (let s = 1; s <= 3; s++) sets.push({ id: uid(), session_id: id, member_id: MEMBER, exercise_id: null, exercise_name: e[1], set_number: n * 3 + s, reps: 8, weight_kg: [40, 25, 14, 20, 80, 45, 40, 10, 60, 50, 100, 40][exercises.indexOf(e)] + i * 2.5 });
    });
  });
  return {
    organizations: [{ id: ORG, name: "Iron House Gym", phone: "+91 98765 43210", address: "MG Road, Bengaluru", currency: "INR", timezone: "Asia/Kolkata" }],
    members: [{ id: MEMBER, organization_id: ORG, user_id: DEMO_UID, first_name: "Riya", last_name: "Sharma", email: "riya@example.com", phone: "+91 90000 12345", member_code: "IH-0142", status: "active", joined_on: day(-140), date_of_birth: "1997-04-12", gender: "female", trainer_id: TRAINER, guardian_consent_at: null, privacy_notice_accepted_at: at(-140, 10) }],
    staff: [{ id: TRAINER, organization_id: ORG, name: "Arjun Mehta", job_role: "trainer", phone: "+91 90000 67890", email: null }],
    member_memberships: [
      { id: uid(), member_id: MEMBER, plan_name: "Quarterly floor + PT", status: "active", start_date: day(-80), end_date: day(10), price_minor: 1200000 },
      { id: uid(), member_id: MEMBER, plan_name: "Monthly floor", status: "expired", start_date: day(-140), end_date: day(-81), price_minor: 250000 },
    ],
    payments: [
      { id: uid(), member_id: MEMBER, amount_minor: 1200000, currency: "INR", method: "upi", status: "paid", paid_on: day(-80), description: "Quarterly floor + PT" },
      { id: uid(), member_id: MEMBER, amount_minor: 250000, currency: "INR", method: "cash", status: "paid", paid_on: day(-140), description: "Monthly floor" },
    ],
    invoices: [
      { id: uid(), member_id: MEMBER, invoice_number: "IH-2026-0318", issued_on: day(-3), due_on: day(4), total_minor: 150000, status: "issued", payments: [] },
    ],
    attendance: [-1, -2, -4, -5, -7, -9, -10, -12, -14, -16, -19, -21].map((offset, i) => ({ id: uid(), member_id: MEMBER, check_in: at(offset, 6 + (i % 3), 50), check_out: at(offset, 8, 5), method: "desk" })),
    fitness_measurements: [
      { id: uid(), member_id: MEMBER, measured_on: day(-120), weight_kg: 68.4, height_cm: 163, body_fat_pct: 29, chest_cm: 88, waist_cm: 78, hips_cm: 99, arms_cm: 28, thighs_cm: 57, notes: null },
      { id: uid(), member_id: MEMBER, measured_on: day(-60), weight_kg: 66.1, height_cm: 163, body_fat_pct: 27, chest_cm: 87, waist_cm: 75, hips_cm: 97, arms_cm: 28.5, thighs_cm: 56, notes: null },
      { id: uid(), member_id: MEMBER, measured_on: day(-6), weight_kg: 64.8, height_cm: 163, body_fat_pct: 25.5, chest_cm: 87, waist_cm: 72, hips_cm: 96, arms_cm: 29, thighs_cm: 55, notes: null },
    ],
    member_workout_assignments: [{ id: uid(), member_id: MEMBER, plan_id: WPLAN, status: "active", effective_from: day(-30) }],
    workout_plans: [{ id: WPLAN, name: "Strength base, 3 days", goal: "Strength", description: "Push, pull and legs on alternate days. Add 2.5 kg when every set hits the top of the rep range." }],
    workout_exercises: exercises.map((e, i) => ({ id: uid(), plan_id: WPLAN, day_label: e[0], exercise_name: e[1], sets: e[2], reps: e[3], rest_seconds: e[4], instructions: null, position: i })),
    workout_sessions: sessions,
    workout_sets: sets,
    member_diet_assignments: [{ id: uid(), member_id: MEMBER, plan_id: DPLAN, status: "active" }],
    diet_plans: [{ id: DPLAN, name: "High-protein vegetarian", description: "Steady fat loss while keeping strength.", target_calories: 1800, target_protein_g: 110, target_carbs_g: 190, target_fat_g: 60 }],
    diet_meals: [
      ["Breakfast", "8:00", [["Moong dal chilla", "2"], ["Curd", "1 bowl"]]],
      ["Lunch", "13:00", [["Rajma", "1 bowl"], ["Brown rice", "1 cup"], ["Salad", "1 plate"]]],
      ["Post-workout", "18:30", [["Whey or paneer", "30 g / 100 g"], ["Banana", "1"]]],
      ["Dinner", "20:30", [["Paneer bhurji", "150 g"], ["Roti", "2"], ["Sabzi", "1 bowl"]]],
    ].map(([name, timing, items], i) => ({
      id: uid(), plan_id: DPLAN, name, timing, coach_notes: null, position: i,
      diet_meal_items: (items as string[][]).map(([food_item, portion], n) => ({ id: uid(), food_item, portion, notes: null, position: n })),
    })),
    classes: [
      { id: uid(), organization_id: ORG, name: "Morning HIIT", starts_at: at(1, 7), duration_minutes: 45, capacity: 16, trainer_id: TRAINER, status: "scheduled" },
      { id: uid(), organization_id: ORG, name: "Yoga flow", starts_at: at(1, 18, 30), duration_minutes: 60, capacity: 20, trainer_id: TRAINER, status: "scheduled" },
      { id: uid(), organization_id: ORG, name: "Strength club", starts_at: at(2, 19), duration_minutes: 60, capacity: 10, trainer_id: TRAINER, status: "scheduled" },
    ],
    class_bookings: [],
    notifications: [{ id: uid(), user_id: DEMO_UID, title: "Plan ends in 10 days", body: "Renew at the desk or ask Arjun about the annual plan.", read_at: null, created_at: at(-1, 9) }],
    member_progress_photos: [],
    member_health: [],
    ...chatSeed(),
  };
}

/** Sample gym chat: the three default channels with a morning's messages. */
function chatSeed(): Record<string, Row[]> {
  const ch = (name: string, topic: string, audience: string, posting: string) => ({ id: uid(), organization_id: ORG, name, topic, audience, posting, is_archived: false });
  const general = ch("general", "Everyone at the gym", "everyone", "everyone");
  const news = ch("announcements", "News from the gym", "everyone", "staff");
  const staff = ch("staff", "Staff only", "staff", "everyone");
  let n = 0;
  const msg = (c: Row, who: string, isStaff: boolean, body: string, minsAgo: number) => ({
    id: uid(), organization_id: ORG, channel_id: c.id, author_user_id: `sample-${n++}`, author_name: who, author_is_staff: isStaff, body,
    created_at: new Date(Date.now() - minsAgo * 60_000).toISOString(), deleted_at: null,
  });
  return {
    chat_channels: [general, news, staff],
    chat_messages: [
      msg(news, "Arjun (coach)", true, "Strength club moves to 7 pm from Monday. Same room.", 600),
      msg(general, "Kabir Nair", false, "Anyone up for legs at 6:30 tomorrow?", 95),
      msg(general, "Meera Joshi", false, "In. Saving the squat rack.", 80),
      msg(general, "Arjun (coach)", true, "Warm up properly, the floor is cold in the morning.", 60),
      msg(staff, "Front desk", true, "Two new trials booked for Saturday morning.", 30),
    ],
  };
}

/**
 * The owner's view of the same gym: Riya is no longer this login's member
 * record, and the desk has a day of check-ins, payments and renewals due.
 * Nested objects stand in for PostgREST embeds, which this client cannot join.
 */
function ownerSeed(t: Record<string, Row[]>): Record<string, Row[]> {
  t.members.forEach((m) => (m.user_id = null));
  t.organization_members = [{ id: uid(), user_id: DEMO_UID, organization_id: ORG, role: "owner", organizations: { name: "Iron House Gym" } }];
  const people: [string, string, string, number][] = [
    ["Kabir", "Nair", "+91 99870 11204", 2],
    ["Meera", "Joshi", "+91 98330 56781", 3],
    ["Aarav", "Mehta", "+91 98201 43210", 5],
    ["Saanvi", "Patel", "+91 97690 22118", 6],
  ];
  people.forEach(([first, last, phone, ends], i) => {
    const id = uid();
    t.members.push({ id, organization_id: ORG, user_id: null, first_name: first, last_name: last, phone, member_code: `IH-02${10 + i}`, status: "active", joined_on: day(i === 3 ? -3 : -60 - i * 25), trainer_id: TRAINER });
    t.member_memberships.push({ id: uid(), member_id: id, organization_id: ORG, plan_name: "Monthly floor", status: "active", start_date: day(ends - 30), end_date: day(ends), price_minor: 250000, members: { first_name: first, last_name: last, phone } });
    t.attendance.push({ id: uid(), organization_id: ORG, member_id: id, check_in: at(0, 6 + i, 10), check_out: i < 2 ? at(0, 7 + i, 20) : null, method: "desk" });
    t.payments.push({ id: uid(), organization_id: ORG, member_id: id, amount_minor: 150000 + i * 50000, currency: "INR", method: i % 2 ? "cash" : "upi", status: "paid", paid_on: day(0), description: "Monthly floor" });
  });
  t.membership_plans = [
    { id: uid(), organization_id: ORG, name: "Monthly floor", duration_days: 30, price_minor: 250000, is_active: true },
    { id: uid(), organization_id: ORG, name: "Quarterly floor + PT", duration_days: 90, price_minor: 1200000, is_active: true },
    { id: uid(), organization_id: ORG, name: "Annual floor", duration_days: 365, price_minor: 2000000, is_active: true },
  ];
  const kabir = t.members.find((m) => m.first_name === "Kabir");
  t.payments.push({ id: uid(), organization_id: ORG, member_id: kabir?.id, amount_minor: 1200000, currency: "INR", method: "upi", status: "pending", paid_on: null, description: "Annual plan, first instalment" });
  const lapsed = uid();
  t.members.push({ id: lapsed, organization_id: ORG, user_id: null, first_name: "Vihaan", last_name: "Gupta", phone: "+91 98111 20456", member_code: "IH-0214", status: "active", joined_on: day(-95), trainer_id: TRAINER });
  t.member_memberships.push({ id: uid(), member_id: lapsed, organization_id: ORG, plan_id: null, plan_name: "Monthly floor", status: "active", start_date: day(-32), end_date: day(-2), price_minor: 250000, members: { first_name: "Vihaan", last_name: "Gupta", phone: "+91 98111 20456" } });
  // Bookings on the first class, so the owner's roster has people to mark.
  const firstClass = t.classes[0];
  t.class_bookings = t.members.slice(1, 5).map((m, i) => ({ id: uid(), organization_id: ORG, class_id: firstClass.id, member_id: m.id, status: i === 0 ? "attended" : "booked" }));
  t.staff.forEach((s) => (s.user_id = null));
  return t;
}

type Filter = (r: Row) => boolean;

/** A thenable stand-in for PostgREST's query builder. */
function query(table: string) {
  const rows = () => (tables[table] ??= []);
  const filters: Filter[] = [];
  let op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
  let payload: Row[] = [];
  let patch: Row = {};
  let sort: { col: string; asc: boolean } | null = null;
  let max = Infinity;
  let single = false;

  const run = () => {
    const match = () => rows().filter((r) => filters.every((f) => f(r)));
    let out: Row[];
    if (op === "insert" || op === "upsert") {
      out = payload.map((p) => ({ id: uid(), created_at: new Date().toISOString(), ...p }));
      tables[table] = [...rows(), ...out];
    } else if (op === "update") {
      out = match();
      out.forEach((r) => Object.assign(r, patch));
    } else if (op === "delete") {
      out = match();
      tables[table] = rows().filter((r) => !out.includes(r));
    } else {
      out = match();
      if (sort) {
        const { col, asc } = sort;
        out = [...out].sort((a, b) => (String(a[col] ?? "") < String(b[col] ?? "") ? -1 : 1) * (asc ? 1 : -1));
      }
      out = out.slice(0, max);
    }
    return { data: single ? (out[0] ?? null) : out, error: null, count: out.length };
  };

  const b: Record<string, unknown> = {
    select: () => q,
    insert: (v: Row | Row[]) => ((op = "insert"), (payload = [v].flat()), q),
    upsert: (v: Row | Row[]) => ((op = "upsert"), (payload = [v].flat()), q),
    update: (v: Row) => ((op = "update"), (patch = v), q),
    delete: () => ((op = "delete"), q),
    eq: (c: string, v: unknown) => (filters.push((r) => !(c in r) || r[c] === v), q),
    in: (c: string, v: unknown[]) => (filters.push((r) => !(c in r) || v.includes(r[c])), q),
    is: (c: string, v: unknown) => (filters.push((r) => !(c in r) || (r[c] ?? null) === v), q),
    gte: (c: string, v: unknown) => (filters.push((r) => !(c in r) || String(r[c]) >= String(v)), q),
    // PostgREST "a.ilike.%x%,b.ilike.%x%": any listed column contains the text.
    or: (expr: string) => {
      const parts = expr.split(",").map((p) => p.split(".ilike."));
      filters.push((r) => parts.some(([c, v]) => String(r[c] ?? "").toLowerCase().includes((v ?? "").replace(/%/g, "").toLowerCase())));
      return q;
    },
    lte: (c: string, v: unknown) => (filters.push((r) => !(c in r) || String(r[c]) <= String(v)), q),
    order: (col: string, o?: { ascending?: boolean }) => ((sort = { col, asc: o?.ascending ?? true }), q),
    limit: (n: number) => ((max = n), q),
    single: () => ((single = true), q),
    maybeSingle: () => ((single = true), q),
    then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, bad),
  };
  // Any other builder method (neq, lte, range, ...) is accepted and ignored. Every
  // method returns the proxy, so an unknown call anywhere in a chain still works.
  const q: Record<string, unknown> = new Proxy(b, { get: (t, k: string) => (k in t ? t[k] : () => q) });
  return q;
}

function rpc(name: string, args: Record<string, unknown> = {}) {
  const ok = (data: unknown) => Promise.resolve({ data, error: null });
  const bookings = (tables.class_bookings ??= []);
  switch (name) {
    case "class_seats":
      return ok((tables.classes ?? []).map((c) => ({ class_id: c.id, booked: 6 + bookings.filter((b) => b.class_id === c.id && b.status === "booked").length })));
    case "my_class_waitlist":
      return ok([]);
    case "book_class":
      bookings.push({ id: uid(), class_id: args.p_class_id, member_id: MEMBER, status: "booked" });
      return ok(null);
    case "cancel_class_booking":
      bookings.forEach((b) => b.class_id === args.p_class_id && (b.status = "cancelled"));
      return ok(null);
    // The desk's money and membership calls, with the server's own refusals.
    case "record_payment": {
      const pays = (tables.payments ??= []);
      const seen = pays.find((p) => args.p_request_id && p.request_id === args.p_request_id);
      if (seen) return ok(seen);
      const row = { id: uid(), organization_id: args.p_organization_id, member_id: args.p_member_id, membership_id: args.p_membership_id, amount_minor: args.p_amount_minor, currency: "INR", method: args.p_method, status: args.p_status, paid_on: day(0), description: args.p_description, request_id: args.p_request_id, created_at: new Date().toISOString() };
      pays.push(row);
      return ok(row);
    }
    case "renew_membership": {
      const ms = (tables.member_memberships ?? []).find((m) => m.id === args.p_membership_id);
      if (!ms) return Promise.resolve({ data: null, error: { message: "That membership no longer exists", code: "demo" } });
      if (String(args.p_new_end_date) <= String(ms.end_date)) {
        if (ms.renewed_with === args.p_request_id) return ok(null);
        return Promise.resolve({ data: null, error: { message: "The new end date must be after the current one", code: "demo" } });
      }
      Object.assign(ms, { end_date: args.p_new_end_date, status: "active", renewed_with: args.p_request_id });
      return ok(null);
    }
    case "create_member": {
      const all = (tables.members ??= []);
      if (all.some((m) => m.phone === args.p_phone)) {
        return Promise.resolve({ data: null, error: { message: "A member with this phone number already exists", code: "demo" } });
      }
      const row = { id: uid(), organization_id: args.p_organization_id, user_id: null, first_name: args.p_first_name, last_name: args.p_last_name, phone: args.p_phone, email: args.p_email, member_code: `IH-0${300 + all.length}`, status: "active", joined_on: args.p_joined_on ?? day(0) };
      all.push(row);
      return ok(row);
    }
    case "day_close_summary":
    case "close_day": {
      const today = day(0);
      const paid = (tables.payments ?? []).filter((p) => p.paid_on === today);
      const by = (m: string) => paid.filter((p) => p.status === "paid" && p.method === m).reduce((s, p) => s + Number(p.amount_minor), 0);
      const live = {
        cash_minor: by("cash"), upi_minor: by("upi"), card_minor: by("card"), bank_minor: by("bank_transfer"), other_minor: by("other"),
        pending_minor: (tables.payments ?? []).filter((p) => p.status === "pending").reduce((s, p) => s + Number(p.amount_minor), 0),
        refunded_minor: 0,
        expenses_minor: (tables.expenses ?? []).filter((e) => e.expense_date === today).reduce((s, e) => s + Number(e.amount_minor), 0),
        payment_count: paid.filter((p) => p.status === "paid").length,
      };
      const closes = (tables.day_closes ??= []);
      if (name === "close_day" && !closes.some((c) => c.business_date === today)) {
        const counted = Number(args.p_counted_cash_minor);
        closes.push({ id: uid(), ...live, business_date: today, counted_cash_minor: counted, cash_variance_minor: counted - live.cash_minor, note: args.p_note ?? null, closed_at: new Date().toISOString() });
      }
      const close = closes.find((c) => c.business_date === today) ?? null;
      return ok(name === "close_day" ? close : { business_date: today, today, live, close });
    }
    case "accept_privacy_notice":
      return ok(new Date().toISOString());
    case "erasable_files":
      return ok([]);
    case "create_organization":
      return Promise.resolve({ data: null, error: { message: "This is the sample gym. Sign up to set up your own.", code: "demo" } });
    case "ensure_chat_channels":
      return ok(null);
    case "delete_chat_message": {
      const m = (tables.chat_messages ?? []).find((r) => r.id === args.p_message_id);
      if (m) Object.assign(m, { body: "[removed]", deleted_at: new Date().toISOString() });
      return ok(null);
    }
    case "delete_my_account":
      return Promise.resolve({ data: null, error: { message: "This is the demo. There is no account to delete.", code: "demo" } });
    default:
      return ok(null);
  }
}

const notSaved = { message: "Photos are not saved in the demo." };

export const demoClient = {
  from: query,
  rpc,
  storage: {
    from: () => ({
      upload: async () => ({ data: null, error: notSaved }),
      remove: async () => ({ data: [], error: null }),
      createSignedUrl: async () => ({ data: null, error: notSaved }),
      createSignedUrls: async () => ({ data: [], error: null }),
    }),
  },
  auth: {
    getSession: async () => ({ data: { session: demoSession }, error: null }),
    getUser: async () => ({ data: { user: demoSession.user }, error: null }),
    signOut: async () => ({ error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
};
