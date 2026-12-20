// Overview: the screen answers one question first, "is the gym okay this month,
// and what needs me today?". A generated attention list, a KPI band, the
// attendance chart, the money card. Every figure comes from live rows.
//
// Class names (.board-*, .board-hero-stats) are the vocabulary the 26 theme
// blocks in index.css target, so the composition changed and the hooks stayed.
import { Icon } from "../icons"
import { attentionLabel, buildAttention, type AttentionEnquiry, type AttentionItem } from "@/lib/attention"
import { DIET_PREFS, GOALS } from "@/lib/goal-presets"
import { formatMoney, type DashboardStats, type ReportMonth } from "@/lib/types"

export type BoardMember = {
  memberId?: string
  membershipId?: string
  name: string
  phone: string
  plan: string
  status: string
  expires: string
  expiresISO?: string
  joinedISO?: string
  due: string
  dueMinor?: number
  goal?: string
  dietPreference?: string
}

export type AttentionAction = "renew" | "payment" | "whatsapp" | "contacted"

export type BoardSetup = {
  plans: number
  coaches: number
  members: number
  onAddPlan: () => void
  onAddCoach: () => void
  onImport: () => void
}

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`
  return String(n)
}

// Straight segments on a rounded scale: a smoothed curve invents values between
// monthly totals (app-screens.md §6.4).
function plot(values: number[], w: number, h: number, pad: { l: number; r: number; t: number; b: number }) {
  const max = Math.max(...values, 0)
  // A round step so the top tick sits above the peak instead of on the plot edge.
  const step = max <= 4 ? 1 : Math.ceil(max / 4)
  const top = Math.max(step * Math.ceil(max / step), step)
  const innerW = w - pad.l - pad.r
  const innerH = h - pad.t - pad.b
  const x = (i: number) => pad.l + (values.length === 1 ? innerW / 2 : (i * innerW) / (values.length - 1))
  const y = (v: number) => pad.t + innerH - (v / top) * innerH
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ")
  return { d, top, x, y, mid: top / 2 }
}


export function SummaryBoard({
  stats,
  reports,
  currency,
  members,
  enquiries,
  lastVisits,
  loading,
  onAddMember,
  onOpenMembers,
  onOpenPayments,
  onOpenExpenses,
  onOpenEnquiries,
  onOpenReports,
  onOpenAttendance,
  onAttention,
  onBulkReminders,
  setup,
}: {
  stats: DashboardStats | null
  reports: ReportMonth[]
  currency: string
  members: BoardMember[]
  enquiries: AttentionEnquiry[]
  lastVisits: Record<string, string | undefined>
  loading: boolean
  onAddMember: () => void
  onOpenMembers: (tab?: string) => void
  onOpenPayments: () => void
  onOpenExpenses: () => void
  onOpenEnquiries: () => void
  onOpenReports: () => void
  onOpenAttendance: () => void
  onAttention: (item: AttentionItem, action: AttentionAction) => void
  onBulkReminders: () => void
  setup?: BoardSetup
}) {
  const visits = reports.map((r) => r.visits)
  const last = reports[reports.length - 1]
  const prev = reports[reports.length - 2]
  // Percent change needs a baseline, and a zero baseline makes it meaningless.
  const delta =
    last && prev && prev.collectedMinor > 0
      ? Math.round(((last.collectedMinor - prev.collectedMinor) / prev.collectedMinor) * 100)
      : null

  const planCounts = new Map<string, number>()
  for (const m of members) {
    if (m.plan && m.plan !== "Unassigned") planCounts.set(m.plan, (planCounts.get(m.plan) ?? 0) + 1)
  }
  const topPlan = [...planCounts.entries()].sort((a, b) => b[1] - a[1])[0] ?? null

  // Owner dashboard: how many members are training for each goal preset.
  const goalCounts = GOALS.map((goal) => ({
    id: goal.id,
    label: goal.label,
    count: members.filter((member) => member.goal === goal.id).length,
  }))
  const noGoalCount = members.filter((member) => !member.goal).length

  const attention = buildAttention({ members, enquiries, lastVisitByMember: lastVisits })
  const expired = attention.filter((i) => i.kind === "membership" && (i.days ?? 0) < 0).length

  const money = (minor: number) => formatMoney(minor, currency)
  const chart = plot(visits, 300, 120, { l: 30, r: 6, t: 10, b: 18 })
  const maxVisits = Math.max(...visits, 0)

  const cells: Array<{
    label: string
    value: string
    note: string
    onClick: () => void
    aria: string
  }> = [
    {
      label: "Members",
      value: stats ? compact(stats.totalMembers) : "",
      note: `${stats?.activeMembers ?? 0} active`,
      onClick: () => onOpenMembers("All members"),
      aria: "Open the member directory",
    },
    {
      label: "Check-ins today",
      value: stats ? String(stats.attendanceToday) : "",
      note: "on the floor",
      onClick: onOpenAttendance,
      aria: "Open today's attendance",
    },
    {
      label: "Expiring in 7 days",
      value: stats ? String(stats.expiringSoon) : "",
      note: expired
        ? `${expired} already expired`
        : stats?.expiringSoon
          ? "renewal conversations"
          : "nothing urgent",
      onClick: () => onOpenMembers("Expiring soon"),
      aria: "Open memberships expiring this week",
    },
    {
      label: "Overdue dues",
      value: stats ? money(stats.pendingPaymentsMinor) : "",
      note: stats?.pendingPaymentsMinor ? "needs chasing" : "all settled",
      onClick: onOpenPayments,
      aria: "Open payments",
    },
  ]

  // While the rows are still arriving, the slot holds a bar at the value's own
  // height rather than a dash, so nothing shifts when the number lands.
  const pending = !stats

  const quick = [
    {
      label: "Collected this month",
      value: stats ? money(stats.monthCollectionsMinor) : "\u2014",
      note:
        stats && delta !== null
          ? `${delta > 0 ? "+" : ""}${delta}% vs ${prev?.label}`
          : "this month",
      onClick: onOpenReports,
      aria: "Open revenue reports",
    },
    {
      label: "New enquiries",
      value: stats ? String(stats.newEnquiries) : "\u2014",
      note: "this month",
      onClick: onOpenEnquiries,
      aria: "Open enquiries",
    },
    {
      label: "Expenses this month",
      value: stats ? money(stats.monthExpensesMinor) : "\u2014",
      note: "recorded",
      onClick: onOpenExpenses,
      aria: "Open expenses",
    },
    {
      label: "Active memberships",
      value: stats ? String(stats.activeMemberships) : "\u2014",
      note: "running now",
      onClick: () => onOpenMembers("Active"),
      aria: "Open active memberships",
    },
  ]

  const showSetup = setup && !loading && setup.members === 0

  return (
    <div className="board">
      {showSetup && (
        <section className="setup-board" aria-label="Gym setup checklist">
          <div className="setup-board-head">
            <div>
              <h3>Set up your gym</h3>
              <p>Three short steps, then the dashboard fills itself.</p>
            </div>
            <span className="setup-progress">
              {[setup.plans, setup.coaches, setup.members].filter((n) => n > 0).length}/3
            </span>
          </div>
          <ol className="setup-list">
            <li className={setup.plans > 0 ? "is-done" : ""}>
              <span>1</span>
              <div>
                <strong>Add your membership plans</strong>
                <small>Name, duration and price. Memberships are sold against these.</small>
              </div>
              <button className="board-filter" onClick={setup.onAddPlan}>
                {setup.plans > 0 ? "Review plans" : "Add plans"}
                <Icon name="arrow" size={13} />
              </button>
            </li>
            <li className={setup.coaches > 0 ? "is-done" : ""}>
              <span>2</span>
              <div>
                <strong>Add your coaches</strong>
                <small>Assign each member a coach, and they get their own panel.</small>
              </div>
              <button className="board-filter" onClick={setup.onAddCoach}>
                {setup.coaches > 0 ? "Review coaches" : "Add a coach"}
                <Icon name="arrow" size={13} />
              </button>
            </li>
            <li className={setup.members > 0 ? "is-done" : ""}>
              <span>3</span>
              <div>
                <strong>Import your members</strong>
                <small>A CSV with name and phone is enough. You can add them one by one too.</small>
              </div>
              <button className="board-filter" onClick={setup.onImport}>
                Import CSV
                <Icon name="arrow" size={13} />
              </button>
            </li>
          </ol>
        </section>
      )}

      <section className="attn" aria-label="Needs attention">
        <div className="attn-head">
          <div>
            <h3>
              Needs attention
              {attention.length > 0 && <span className="attn-count">{attention.length}</span>}
            </h3>
            <p>Generated from memberships, dues, enquiries and attendance.</p>
          </div>
          {attention.some((item) => item.kind !== "enquiry") && (
            <button className="board-filter" onClick={onBulkReminders}>
              <Icon name="message" size={13} />
              Send all reminders
            </button>
          )}
        </div>
        {loading ? (
          <div className="attn-skeleton" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        ) : attention.length === 0 ? (
          <div className="board-empty">
            <Icon name="check" size={20} />
            <p>
              Nothing needs a nudge today. Renewals, dues and follow-ups will appear here on their
              own.
            </p>
          </div>
        ) : (
          <ul className="attn-list">
            {attention.slice(0, 12).map((item) => (
              <li key={item.id} className={`attn-row attn-${item.kind}`}>
                <span className={`attn-kind attn-kind-${attentionLabel(item) === "Expired" ? "expired" : item.kind}`}>{attentionLabel(item)}</span>
                <div className="attn-main">
                  <strong>{item.name}</strong>
                  <small>
                    {item.detail}
                    {item.plan ? ` · ${item.plan}` : ""}
                    {item.amountMinor ? ` · ${money(item.amountMinor)}` : ""}
                  </small>
                </div>
                <div className="attn-actions">
                  {(item.kind === "membership" || item.also?.includes("membership")) && (
                    <button
                      className="board-filter"
                      onClick={() => onAttention(item, "renew")}
                      aria-label={`Renew ${item.name}`}
                    >
                      Renew
                    </button>
                  )}
                  {(item.kind === "dues" || item.also?.includes("dues")) && (
                    <button
                      className="board-filter"
                      onClick={() => onAttention(item, "payment")}
                      aria-label={`Record payment for ${item.name}`}
                    >
                      Record payment
                    </button>
                  )}
                  {item.kind === "enquiry" && (
                    <button
                      className="board-filter"
                      onClick={() => onAttention(item, "contacted")}
                      aria-label={`Mark ${item.name} as contacted`}
                    >
                      Mark contacted
                    </button>
                  )}
                  {item.kind !== "enquiry" && (
                    <button
                      className="board-filter"
                      onClick={() => onAttention(item, "whatsapp")}
                      aria-label={`Send WhatsApp to ${item.name}`}
                    >
                      WhatsApp
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {attention.length > 12 && (
          <p className="attn-more">
            Showing the 12 most urgent. The member directory has the rest.
          </p>
        )}
      </section>

      {/* The answer strip. Labels above values, one container split by rules. */}
      <section className="board-hero" aria-label="Key figures">
        <div className="board-hero-stats">
          {cells.map((cell) => (
            <div key={cell.label}>
              <button className="board-kpi" onClick={cell.onClick} aria-label={cell.aria}>
                <span>{cell.label}</span>
                {pending ? (
                  <i className="board-skeleton" aria-hidden="true" />
                ) : (
                  <strong>{cell.value}</strong>
                )}
                <small>{cell.note}</small>
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="board-quick-strip" aria-label="More figures">
        {quick.map((item) => (
          <button key={item.label} className="board-quick" onClick={item.onClick} aria-label={item.aria}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <small>{item.note}</small>
          </button>
        ))}
      </section>

      <section className="board-card board-chart-card">
        <div className="board-card-head">
          <div>
            <h3>Check-ins by month</h3>
            <p>
              {reports.length > 1
                ? `${reports[0].label} to ${last.label} · ${stats?.attendanceToday ?? 0} today`
                : "Attendance recorded in your gym"}
            </p>
          </div>
          {maxVisits > 0 && <span className="board-peak">{maxVisits} best</span>}
        </div>

        {maxVisits > 0 && reports.length > 1 ? (
          <>
            <svg
              className="board-chart"
              viewBox="0 0 300 120"
              role="img"
              aria-label={`Check-ins per month, highest ${maxVisits}`}
            >
              {[chart.top, chart.mid].map((t) => (
                <g key={t}>
                  <line x1="30" x2="294" y1={chart.y(t)} y2={chart.y(t)} className="board-grid" />
                  <text x="24" y={chart.y(t) + 3} className="board-tick" textAnchor="end">
                    {t}
                  </text>
                </g>
              ))}
              <line x1="30" x2="294" y1={chart.y(0)} y2={chart.y(0)} className="board-axis" />
              <path d={chart.d} className="board-line board-line-accent" strokeWidth="2" fill="none" />
            </svg>
            <div className="board-chart-foot">
              <span>{reports[0]?.label}</span>
              <span>{last?.label}</span>
            </div>
          </>
        ) : (
          <div className="board-empty">
            <Icon name="chart" size={20} />
            <p>
              {reports.length > 1
                ? "No check-ins recorded in these months yet."
                : "Two months of check-ins unlock this chart."}
            </p>
          </div>
        )}
      </section>

      <section className="board-card board-side">
        <div className="board-card-head">
          <div>
            <h3>This month</h3>
            <p>{last?.label ?? "No months recorded yet"}</p>
          </div>
          <button className="board-filter" onClick={onOpenPayments}>
            Payments
            <Icon name="arrow" size={13} />
          </button>
        </div>

        <div className="board-figures">
          <button onClick={onOpenExpenses}>
            <span>Expenses</span>
            <strong>{stats ? money(stats.monthExpensesMinor) : "\u2014"}</strong>
          </button>
          <div>
            <span>Net</span>
            <strong>
              {stats ? money(stats.monthCollectionsMinor - stats.monthExpensesMinor) : "\u2014"}
            </strong>
          </div>
          <button onClick={onOpenEnquiries}>
            <span>New enquiries</span>
            <strong>{stats ? String(stats.newEnquiries) : "\u2014"}</strong>
          </button>
          <div>
            <span>Top plan</span>
            <strong>{topPlan ? `${topPlan[0]}` : "\u2014"}</strong>
          </div>
        </div>

        {!loading && (!stats || stats.totalMembers === 0) && (
          <div className="board-note">
            <span>Nothing to count yet.</span>
            <button className="board-filter" onClick={onAddMember}>
              <Icon name="plus" size={13} />
              Add member
            </button>
          </div>
        )}
      </section>

      <section className="board-card board-goals" aria-label="Members by goal">
        <div className="board-card-head">
          <div>
            <h3>Members by goal</h3>
            <p>Who is training for what.</p>
          </div>
          <Icon name="activity" size={18} />
        </div>
        <ul className="board-goal-list">
          {goalCounts.map((goal) => (
            <li key={goal.id}>
              <span>{goal.label}</span>
              <strong>{goal.count}</strong>
            </li>
          ))}
          <li>
            <span>No goal</span>
            <strong>{noGoalCount}</strong>
          </li>
        </ul>
        <ul className="board-goal-list" aria-label="Members by diet">
          {DIET_PREFS.map((pref) => (
            <li key={pref.id}>
              <span>{pref.short}</span>
              <strong>
                {members.filter((member) => member.dietPreference === pref.id).length}
              </strong>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
