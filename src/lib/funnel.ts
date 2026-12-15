// Lead funnel from the enquiry list the screen already has. Counts are each
// lead's current stage, not every stage it passed through.
type Lead = { source: string; status: string; created_at?: string | null };

export const FUNNEL_STAGES = [
  ["New", ["new"]],
  ["In touch", ["contacted", "follow_up"]],
  ["Trial", ["trial_booked", "trial_done"]],
  ["Joined", ["converted"]],
  ["Lost", ["lost"]],
] as const;

export type FunnelSource = { source: string; leads: number; joined: number; lost: number };

export function leadFunnel(leads: Lead[], fromDay = "") {
  const picked = leads.filter((l) => !fromDay || (l.created_at ?? "").slice(0, 10) >= fromDay);
  const stages = FUNNEL_STAGES.map(([label, statuses]) => ({
    label,
    n: picked.filter((l) => (statuses as readonly string[]).includes(l.status)).length,
  }));
  const bySource = new Map<string, FunnelSource>();
  for (const l of picked) {
    const row = bySource.get(l.source) ?? { source: l.source, leads: 0, joined: 0, lost: 0 };
    row.leads++;
    if (l.status === "converted") row.joined++;
    if (l.status === "lost") row.lost++;
    bySource.set(l.source, row);
  }
  return {
    total: picked.length,
    stages,
    sources: [...bySource.values()].sort((a, b) => b.leads - a.leads || a.source.localeCompare(b.source)),
  };
}

/** Whole percent, or a dash when there is nothing to divide by. */
export const rate = (part: number, whole: number) =>
  whole ? `${Math.round((part / whole) * 100)}%` : "—";

// A follow-up is a day, not a time; 9am local keeps the same date in UTC for India.
export const dueAt = (day: string) => new Date(`${day}T09:00:00`).toISOString();
