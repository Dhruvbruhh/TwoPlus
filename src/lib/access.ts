// Which workspace modules a role may open. Mirrors the RLS write rules in
// supabase/migrations, but is used for navigation and route guards: hiding a
// link is not a security boundary, so the guard only redirects; the database
// still refuses the write.
import type { OrgRole } from "./types.ts";

export type ModuleLabel = string;

// A coach sees training only. Money, staff, settings and growth are explicitly
// absent so the nav has nothing to hide behind a disabled button.
const TRAINER_ALLOWED = new Set<ModuleLabel>([
  "Overview",
  "Members",
  "Attendance",
  "Classes & PT",
  "Workouts",
  "Diet & nutrition",
  "Reminders",
  "Workspace manual",
]);

export function canAccess(role: OrgRole | undefined, label: ModuleLabel): boolean {
  if (!role) return true;
  // 0030: salaries are readable by owner and finance only.
  if (label === "Payroll") return role === "owner" || role === "finance";
  // 0039: the day close is owner, manager and finance.
  if (label === "Close day") return role === "owner" || role === "manager" || role === "finance";
  if (role === "trainer") return TRAINER_ALLOWED.has(label);
  return true;
}

export function visibleModules(role: OrgRole | undefined): ModuleLabel[] {
  return [...TRAINER_ALLOWED].filter((label) => canAccess(role, label));
}

/** True when this role is allowed to open a /app/:category/:module URL. */
export function canOpenModule(
  role: OrgRole | undefined,
  item: { label: string } | undefined,
): boolean {
  if (!item) return true;
  return canAccess(role, item.label);
}
