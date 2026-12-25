import { supabase } from "./supabase";
import type { StaffAccess } from "./staff";

/**
 * Coach side of the app: upcoming classes and their rosters. A trainer sees
 * the classes they lead; owner and manager see every class. Attendance is the
 * web desk's own write on class_bookings.status, under the same RLS.
 */

export type CoachClass = { id: string; name: string; startsAt: string; minutes: number; capacity: number; trainerId: string | null };
export type RosterRow = { bookingId: string; memberId: string; name: string; status: "booked" | "attended" | "cancelled" };

export async function listUpcomingClasses(access: StaffAccess): Promise<CoachClass[]> {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  let q = supabase
    .from("classes")
    .select("id, name, starts_at, duration_minutes, capacity, trainer_id")
    .eq("organization_id", access.orgId)
    .gte("starts_at", since.toISOString());
  if (access.role === "trainer") {
    if (!access.staffId) return [];
    q = q.eq("trainer_id", access.staffId);
  }
  const { data, error } = await q.order("starts_at").limit(40);
  if (error) throw new Error(error.message || "Could not load classes");
  type Row = { id: string; name: string; starts_at: string; duration_minutes: number; capacity: number; trainer_id: string | null };
  return ((data as Row[]) ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    startsAt: c.starts_at,
    minutes: c.duration_minutes,
    capacity: c.capacity,
    trainerId: c.trainer_id,
  }));
}

/** Booked and attended members of one class, names joined client-side. */
export async function listRoster(orgId: string, classId: string): Promise<RosterRow[]> {
  const { data, error } = await supabase
    .from("class_bookings")
    .select("id, member_id, status")
    .eq("organization_id", orgId)
    .eq("class_id", classId)
    .in("status", ["booked", "attended"]);
  if (error) throw new Error(error.message || "Could not load the roster");
  const rows = (data as { id: string; member_id: string; status: RosterRow["status"] }[]) ?? [];
  if (!rows.length) return [];
  const names = await supabase
    .from("members")
    .select("id, first_name, last_name")
    .eq("organization_id", orgId)
    .in("id", rows.map((r) => r.member_id));
  if (names.error) throw new Error(names.error.message || "Could not load member names");
  const byId = new Map(
    ((names.data as { id: string; first_name: string; last_name: string | null }[]) ?? []).map((m) => [
      m.id,
      [m.first_name, m.last_name].filter(Boolean).join(" "),
    ]),
  );
  return rows
    .map((r) => ({ bookingId: r.id, memberId: r.member_id, name: byId.get(r.member_id) || "Member", status: r.status }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Same update as the web desk; zero rows back means RLS refused it. */
export async function setAttendance(bookingId: string, attended: boolean) {
  const { data, error } = await supabase
    .from("class_bookings")
    .update({ status: attended ? "attended" : "booked" })
    .eq("id", bookingId)
    .select("id");
  if (error) throw new Error(error.message || "Could not update attendance");
  if (!(data as unknown[] | null)?.length) throw new Error("Your role cannot mark attendance for this class");
}
