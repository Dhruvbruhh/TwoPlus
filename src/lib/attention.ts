// The "needs attention" list is generated from records, never typed by staff.
// Pure so the rules are unit tested without a browser or a database.

export type AttentionMember = {
  memberId?: string;
  membershipId?: string;
  name: string;
  phone: string;
  status: string;
  plan: string;
  /** ISO date (YYYY-MM-DD) the current membership ends. */
  expiresISO?: string;
  /** ISO date (YYYY-MM-DD) the member joined. */
  joinedISO?: string;
  /** Pending dues in minor units. */
  dueMinor?: number;
};

export type AttentionEnquiry = {
  id: string;
  name: string;
  phone: string;
  status: string;
  created_at?: string | null;
  follow_up_date?: string | null;
  interest?: string | null;
};

export type AttentionKind = "membership" | "dues" | "enquiry" | "absence";

export type AttentionItem = {
  id: string;
  kind: AttentionKind;
  name: string;
  phone: string;
  detail: string;
  memberId?: string;
  membershipId?: string;
  enquiryId?: string;
  plan?: string;
  amountMinor?: number;
  days?: number;
  priority: number;
  /** Other reasons the same member needs attention, folded into this row. */
  also?: AttentionKind[];
};

export type AttentionInput = {
  members: AttentionMember[];
  enquiries: AttentionEnquiry[];
  /** Latest check-in timestamp per member id. A missing key means no visit on record. */
  lastVisitByMember: Record<string, string | undefined>;
  /** Injectable for tests; defaults to now. */
  now?: Date;
};

const DAY = 86_400_000;

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function parseDate(value: string | null | undefined): Date {
  // A date-only value is local midnight, not UTC midnight, or a member would
  // look a day early in timezones behind UTC.
  const iso = value?.length === 10 ? `${value}T00:00:00` : (value ?? "");
  const parsed = iso ? new Date(iso) : new Date(NaN);
  return parsed;
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY);
}

export function buildAttention({
  members,
  enquiries,
  lastVisitByMember,
  now = new Date(),
}: AttentionInput): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const member of members) {
    if (!member.memberId) continue;
    if (member.status === "Archived" || member.status === "Frozen") continue;

    if (member.expiresISO) {
      const end = parseDate(member.expiresISO);
      if (!Number.isNaN(end.getTime())) {
        const days = daysBetween(now, end);
        if (days <= 7) {
          items.push({
            id: `membership:${member.memberId}`,
            kind: "membership",
            name: member.name,
            phone: member.phone,
            memberId: member.memberId,
            membershipId: member.membershipId,
            plan: member.plan,
            days,
            // Expired first, then the closest renewal.
            priority: days < 0 ? 0 : 2,
            detail:
              days < 0
                ? `Membership expired ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago`
                : days === 0
                  ? "Membership ends today"
                  : `Membership ends in ${days} day${days === 1 ? "" : "s"}`,
          });
        }
      }
    }

    if ((member.dueMinor ?? 0) > 0) {
      items.push({
        id: `dues:${member.memberId}`,
        kind: "dues",
        name: member.name,
        phone: member.phone,
        memberId: member.memberId,
        membershipId: member.membershipId,
        plan: member.plan,
        amountMinor: member.dueMinor,
        priority: 1,
        detail: "Payment is overdue",
      });
    }

    const visit = lastVisitByMember[member.memberId];
    const last = visit ? new Date(visit) : null;
    const absentDays =
      last && !Number.isNaN(last.getTime()) ? daysBetween(last, now) : null;
    // 14 days is the "slipping away" threshold. A member with no visit on
    // record counts as absent from the day they joined, so a fresh member is
    // not chased on day one.
    const joined = member.joinedISO ? parseDate(member.joinedISO) : null;
    const daysSinceJoined =
      joined && !Number.isNaN(joined.getTime()) ? daysBetween(joined, now) : null;
    const joinedAbsence =
      last === null && (daysSinceJoined === null || daysSinceJoined >= 14);
    if (joinedAbsence || (absentDays !== null && absentDays >= 14)) {
      items.push({
        id: `absence:${member.memberId}`,
        kind: "absence",
        name: member.name,
        phone: member.phone,
        memberId: member.memberId,
        plan: member.plan,
        days: absentDays ?? undefined,
        priority: 3,
        detail: joinedAbsence
          ? "No visit recorded yet"
          : `No visit for ${absentDays} day${absentDays === 1 ? "" : "s"}`,
      });
    }
  }

  for (const enquiry of enquiries) {
    if (["converted", "lost"].includes(enquiry.status)) continue;
    const reference =
      enquiry.follow_up_date ?? enquiry.created_at ?? null;
    if (!reference) {
      items.push({
        id: `enquiry:${enquiry.id}`,
        kind: "enquiry",
        name: enquiry.name,
        phone: enquiry.phone,
        enquiryId: enquiry.id,
        detail: "Enquiry has no follow-up recorded",
        priority: 4,
      });
      continue;
    }
    const since = parseDate(reference);
    if (Number.isNaN(since.getTime())) continue;
    if (now.getTime() - since.getTime() >= 2 * DAY) {
      const days = Math.max(2, daysBetween(since, now));
      items.push({
        id: `enquiry:${enquiry.id}`,
        kind: "enquiry",
        name: enquiry.name,
        phone: enquiry.phone,
        enquiryId: enquiry.id,
        detail: `Not followed up for ${days} day${days === 1 ? "" : "s"}`,
        priority: 4,
      });
    }
  }

  items.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return (a.days ?? 0) - (b.days ?? 0);
  });

  // One row per member: the most urgent reason leads, the rest join its
  // detail, so the desk does not chase the same person twice.
  const leadByMember = new Map<string, AttentionItem>();
  const rows: AttentionItem[] = [];
  for (const item of items) {
    const lead = item.memberId ? leadByMember.get(item.memberId) : undefined;
    if (!lead) {
      if (item.memberId) leadByMember.set(item.memberId, item);
      rows.push(item);
      continue;
    }
    lead.detail += ` · ${item.detail.charAt(0).toLowerCase()}${item.detail.slice(1)}`;
    lead.also = [...(lead.also ?? []), item.kind];
    lead.membershipId ??= item.membershipId;
    lead.amountMinor ??= item.amountMinor;
  }
  return rows;
}

/** The latest check-in per member from a list of attendance rows. */
export function lastVisitMap(
  rows: { member_id: string; check_in: string }[],
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const row of rows) {
    const current = map[row.member_id];
    if (!current || row.check_in > current) map[row.member_id] = row.check_in;
  }
  return map;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The Overview headline, read off the same rows the owner sees below it so
 * the two never disagree. Null when nothing needs attention.
 */
export function attentionSummary(items: AttentionItem[]): string | null {
  const has = (i: AttentionItem, kind: AttentionKind) => i.kind === kind || !!i.also?.includes(kind);
  const expired = items.filter((i) => i.kind === "membership" && (i.days ?? 0) < 0).length;
  const ending = items.filter((i) => i.kind === "membership" && (i.days ?? 0) >= 0).length;
  const dues = items.filter((i) => has(i, "dues")).length;
  const away = items.filter((i) => has(i, "absence")).length;
  const leads = items.filter((i) => i.kind === "enquiry").length;
  const parts = [
    expired && plural(expired, "membership has expired", "memberships have expired"),
    ending && plural(ending, "ends this week", "end this week"),
    dues && plural(dues, "member owes dues", "members owe dues"),
    away && plural(away, "member has not visited in 2 weeks", "members have not visited in 2 weeks"),
    leads && plural(leads, "enquiry needs a follow-up", "enquiries need a follow-up"),
  ].filter(Boolean) as string[];
  if (!parts.length) return null;
  // Two facts read at a glance; the list below carries the rest.
  const lead = parts.slice(0, 2).join(" and ");
  return parts.length > 2 ? `${lead}. ${plural(parts.length - 2, "more thing", "more things")} to check below.` : `${lead}.`;
}

/** Short label for the row's badge; says what happened, not a category. */
export function attentionLabel(item: AttentionItem): string {
  if (item.kind === "membership") return (item.days ?? 0) < 0 ? "Expired" : "Renewal";
  if (item.kind === "absence") return item.days === undefined ? "No visits" : "Away";
  return item.kind === "dues" ? "Dues" : "Enquiry";
}
