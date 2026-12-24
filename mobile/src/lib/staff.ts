import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { isDemo } from "./demo";
import { dayKey } from "./format";

/**
 * Staff side of the member app. A signed-in account that is in
 * organization_members (owner, manager, trainer, receptionist, finance) gets a
 * Gym tab. Every read here goes through the same row-level security as the
 * web desk, so a role only ever sees its own gym and what that role may see.
 */

export type StaffRole = "owner" | "manager" | "trainer" | "receptionist" | "finance";
export type StaffAccess = { role: StaffRole; orgId: string; orgName: string; staffId: string | null };

/** Which panel sections a role gets. Money stays with owner, manager and finance. */
export function canSee(role: StaffRole) {
  return {
    money: role === "owner" || role === "manager" || role === "finance",
    desk: role !== "finance",
    coaching: role === "owner" || role === "manager" || role === "trainer",
  };
}

let cached: { userId: string; access: StaffAccess | null } | null = null;
const listeners = new Set<() => void>();

/** After this login becomes staff (it set up a gym), every screen re-reads its role. */
export function forgetStaffAccess() {
  cached = null;
  listeners.forEach((run) => run());
}

/** create_organization, the web onboarding's one call: the gym, its first branch, this login as owner. */
export async function createGym(input: { name: string; phone: string; city: string }) {
  const { data, error } = await supabase.rpc("create_organization", {
    p_name: input.name.trim(),
    p_phone: input.phone.trim() || null,
    p_address: input.city.trim() || null,
    p_timezone: "Asia/Kolkata",
    p_branch_name: null,
  });
  if (error) throw new Error(error.message || "Could not set up the gym");
  forgetStaffAccess();
  return data as string;
}

export async function getStaffAccess(userId: string): Promise<StaffAccess | null> {
  // Both sample logins share one user id, so the sample never reads the cache.
  if (!isDemo() && cached?.userId === userId) return cached.access;
  const { data, error } = await supabase
    .from("organization_members")
    .select("role, organization_id, organizations(name)")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (error || !data) {
    // Not staff (or the lookup failed): the member app stays as it is.
    cached = { userId, access: null };
    return null;
  }
  const row = data as unknown as { role: StaffRole; organization_id: string; organizations: { name: string } | null };
  const staff = await supabase
    .from("staff")
    .select("id")
    .eq("organization_id", row.organization_id)
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  const access: StaffAccess = {
    role: row.role,
    orgId: row.organization_id,
    orgName: row.organizations?.name ?? "Your gym",
    staffId: (staff.data as { id: string } | null)?.id ?? null,
  };
  cached = { userId, access };
  return access;
}

/** Hook form; null while loading or for members. */
export function useStaffAccess(userId: string | undefined) {
  const [access, setAccess] = useState<StaffAccess | null>(!isDemo() && cached && cached.userId === userId ? cached.access : null);
  useEffect(() => {
    if (!userId) {
      setAccess(null);
      return;
    }
    let live = true;
    const load = () =>
      void getStaffAccess(userId).then((a) => {
        if (live) setAccess(a);
      });
    load();
    listeners.add(load);
    return () => {
      live = false;
      listeners.delete(load);
    };
  }, [userId]);
  return access;
}

export type GymToday = {
  checkIns: number;
  inside: number;
  collectedMinor: number | null;
  paymentCount: number | null;
  expiring: { memberId: string; name: string; phone: string | null; endDate: string; dueMinor: number }[];
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function addDays(key: string, n: number) {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export async function getGymToday(access: StaffAccess): Promise<GymToday> {
  const since = startOfToday();
  const today = dayKey();
  const money = canSee(access.role).money;
  const [checkIns, inside, paid, expiring] = await Promise.all([
    supabase.from("attendance").select("id", { count: "exact", head: true }).eq("organization_id", access.orgId).gte("check_in", since),
    supabase
      .from("attendance")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", access.orgId)
      .gte("check_in", since)
      .is("check_out", null),
    money
      ? supabase.from("payments").select("amount_minor").eq("organization_id", access.orgId).eq("status", "paid").eq("paid_on", today)
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("member_memberships")
      .select("member_id, end_date, members!member_memberships_member_org_fk(first_name, last_name, phone)")
      .eq("organization_id", access.orgId)
      .eq("status", "active")
      .gte("end_date", today)
      .lte("end_date", addDays(today, 7))
      .order("end_date")
      .limit(20),
  ]);
  const err = checkIns.error ?? inside.error ?? paid.error ?? expiring.error;
  if (err) throw new Error(err.message || "Could not load the gym's day");
  // What the people on that list still owe. Row-level security decides who may see it.
  const ids = ((expiring.data as unknown as { member_id: string }[]) ?? []).map((r) => r.member_id);
  const owed = ids.length
    ? await supabase.from("payments").select("member_id, amount_minor").eq("organization_id", access.orgId).eq("status", "pending").in("member_id", ids)
    : { data: [], error: null };
  if (owed.error) throw new Error(owed.error.message || "Could not load the gym's day");
  const dues = (owed.data as { member_id: string; amount_minor: number }[]) ?? [];
  const paidRows = (paid.data as { amount_minor: number }[] | null) ?? null;
  type ExpRow = { member_id: string; end_date: string; members: { first_name: string; last_name: string | null; phone: string | null } | null };
  return {
    checkIns: checkIns.count ?? 0,
    inside: inside.count ?? 0,
    collectedMinor: paidRows ? paidRows.reduce((sum, p) => sum + p.amount_minor, 0) : null,
    paymentCount: paidRows ? paidRows.length : null,
    expiring: ((expiring.data as unknown as ExpRow[]) ?? []).map((r) => ({
      memberId: r.member_id,
      name: [r.members?.first_name, r.members?.last_name].filter(Boolean).join(" ") || "Member",
      phone: r.members?.phone ?? null,
      endDate: r.end_date,
      dueMinor: dues.reduce((sum, p) => (p.member_id === r.member_id ? sum + p.amount_minor : sum), 0),
    })),
  };
}

export type StaffMemberRow = {
  id: string;
  first_name: string;
  last_name: string | null;
  phone: string | null;
  member_code: string;
  status: string;
};

const MEMBER_COLS = "id, first_name, last_name, phone, member_code, status";

/** Name, phone or member code; at most 20 rows. */
export async function searchGymMembers(orgId: string, query: string): Promise<StaffMemberRow[]> {
  const q = query.trim().replace(/[%,()]/g, " ");
  if (q.length < 2) return [];
  const like = `%${q}%`;
  const { data, error } = await supabase
    .from("members")
    .select(MEMBER_COLS)
    .eq("organization_id", orgId)
    .or(`first_name.ilike.${like},last_name.ilike.${like},phone.ilike.${like},member_code.ilike.${like}`)
    // Archived members cannot be checked in; the web desk restores them first.
    .neq("status", "archived")
    .order("first_name")
    .limit(20);
  if (error) throw new Error(error.message || "Could not search members");
  return (data as StaffMemberRow[]) ?? [];
}

/** A trainer's assigned members. */
export async function getMyTrainees(access: StaffAccess): Promise<StaffMemberRow[]> {
  if (!access.staffId) return [];
  const { data, error } = await supabase
    .from("members")
    .select(MEMBER_COLS)
    .eq("organization_id", access.orgId)
    .eq("trainer_id", access.staffId)
    .order("first_name")
    .limit(50);
  if (error) throw new Error(error.message || "Could not load your members");
  return (data as StaffMemberRow[]) ?? [];
}

/** Same insert as the web desk's check-in; one open check-in per member. */
export async function checkInGymMember(orgId: string, memberId: string) {
  const { error } = await supabase
    .from("attendance")
    .insert({ organization_id: orgId, member_id: memberId, branch_id: null, method: "manual" });
  if (error) {
    if (error.message?.includes("attendance_open_checkin_idx")) throw new Error("Already checked in");
    throw new Error(error.message || "Could not check in");
  }
}
