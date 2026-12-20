import { useMemo } from "react"
import { Icon } from "@/icons"
import { Badge, Button } from "@/components/kit"
import { DIET_PREFS, GOALS } from "@/lib/goal-presets"
import { daysUntil, formatDate, type ClassBookingRow, type GymClass } from "@/lib/types"

const DAY = 86_400_000
// Read once when the panel module loads instead of during render, so the 7-day
// cut-off is stable. A tab left open across midnight is off by under a day.
const NOW_MS = Date.now()

export type CoachMember = {
  memberId?: string
  name: string
  phone: string
  plan: string
  status: string
  expiresISO?: string
  trainerId?: string
  goal?: string
  dietPreference?: string
}

type Props = {
  coachName: string
  trainerId?: string
  members: CoachMember[]
  classes: GymClass[]
  bookings: ClassBookingRow[]
  lastVisits: Record<string, string | undefined>
  loading: boolean
  onOpenMember: (member: CoachMember) => void
  onMarkAttended: (booking: ClassBookingRow) => void
  onWhatsApp: (member: CoachMember) => void
  onAssignWorkout: (member: CoachMember) => void
  onAssignDiet: (member: CoachMember) => void
}

function isToday(iso: string): boolean {
  const d = new Date(iso)
  const now = new Date()
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  )
}

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

/** Coach home: only the people and sessions assigned to this coach. */
export function CoachHome({
  coachName,
  trainerId,
  members,
  classes,
  bookings,
  lastVisits,
  loading,
  onOpenMember,
  onMarkAttended,
  onWhatsApp,
  onAssignWorkout,
  onAssignDiet,
}: Props) {
  const mine = useMemo(
    () => members.filter((m) => m.memberId && (!trainerId || m.trainerId === trainerId)),
    [members, trainerId],
  )
  // The coach's own members, grouped by the goal preset the owner picked.
  const goalGroups = useMemo(() => {
    const groups = GOALS.map((goal) => ({
      id: goal.id as string,
      label: goal.label,
      members: [] as CoachMember[],
    }))
    groups.push({ id: "", label: "No goal", members: [] })
    const byId = new Map(groups.map((group) => [group.id, group]))
    for (const member of mine) {
      const group = byId.get(member.goal ?? "") ?? byId.get("")
      group?.members.push(member)
    }
    return groups.filter((group) => group.members.length > 0)
  }, [mine])
  const sessions = useMemo(
    () =>
      classes
        .filter((c) => isToday(c.starts_at) && c.status !== "cancelled")
        .filter((c) => !trainerId || c.trainer_id === trainerId)
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    [classes, trainerId],
  )
  const checkedIn = mine.filter((m) => {
    const visit = m.memberId ? lastVisits[m.memberId] : undefined
    return visit ? isToday(visit) : false
  })
  const absent = mine
    .filter((m) => {
      if (!m.memberId) return false
      const visit = lastVisits[m.memberId]
      if (!visit) return true
      return NOW_MS - new Date(visit).getTime() >= 7 * DAY
    })
    .sort((a, b) => {
      const av = a.memberId ? lastVisits[a.memberId] : ""
      const bv = b.memberId ? lastVisits[b.memberId] : ""
      return (av ?? "").localeCompare(bv ?? "")
    })
  const due = mine
    .filter((m) => m.expiresISO && daysUntil(m.expiresISO) <= 14)
    .sort((a, b) => (a.expiresISO ?? "").localeCompare(b.expiresISO ?? ""))

  if (loading) {
    return (
      <section className="coach-home" aria-busy="true">
        <div className="coach-skeleton" />
        <div className="coach-grid">
          <div className="coach-skeleton" />
          <div className="coach-skeleton" />
          <div className="coach-skeleton" />
        </div>
      </section>
    )
  }

  return (
    <section className="coach-home" aria-label="Coach home">
      <header className="coach-hero">
        <div>
          <p className="coach-eyebrow">Coach workspace</p>
          <h2>Today, {coachName.split(" ")[0]}</h2>
          <p className="muted">
            {sessions.length
              ? `${sessions.length} session${sessions.length === 1 ? "" : "s"} on your schedule.`
              : "No sessions booked today. A good day for member check-ins."}
          </p>
        </div>
        <div className="coach-kpis">
          <div>
            <strong>{sessions.length}</strong>
            <span>Sessions today</span>
          </div>
          <div>
            <strong>{checkedIn.length}</strong>
            <span>Checked in today</span>
          </div>
          <div>
            <strong>{absent.length}</strong>
            <span>Need a nudge</span>
          </div>
        </div>
      </header>

      <div className="coach-grid">
        <article className="coach-card coach-card-wide">
          <div className="coach-card-head">
            <div>
              <h3>Today&apos;s sessions</h3>
              <p>Mark the whole booking in one tap.</p>
            </div>
            <Icon name="calendar" size={18} />
          </div>
          {sessions.length === 0 ? (
            <div className="coach-empty">
              <Icon name="calendar" size={22} />
              <p>No sessions today. Ask the front desk to schedule a PT slot, or check in a member below.</p>
            </div>
          ) : (
            <ul className="coach-sessions">
              {sessions.map((session) => {
                const attendees = bookings.filter(
                  (b) => b.class_id === session.id && b.status !== "cancelled",
                )
                return (
                  <li key={session.id} className="coach-session">
                    <div className="coach-session-time">{timeOf(session.starts_at)}</div>
                    <div className="coach-session-main">
                      <strong>{session.name}</strong>
                      <small>
                        {session.duration_minutes} min · {attendees.length}/{session.capacity} booked
                      </small>
                      {attendees.length > 0 && (
                        <div className="coach-attendees">
                          {attendees.map((booking) => {
                            const member = mine.find((m) => m.memberId === booking.member_id)
                            return (
                              <span key={booking.id} className="coach-attendee">
                                {booking.member
                                  ? `${booking.member.first_name} ${booking.member.last_name}`
                                  : (member?.name ?? "Member")}
                                {booking.status === "attended" ? (
                                  <Badge>Attended</Badge>
                                ) : (
                                  <Button
                                    secondary
                                    onClick={() => onMarkAttended(booking)}
                                    aria-label={`Mark ${booking.member?.first_name ?? "member"} attended`}
                                  >
                                    Mark attended
                                  </Button>
                                )}
                              </span>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </article>

        <article className="coach-card">
          <div className="coach-card-head">
            <div>
              <h3>Checked in today</h3>
              <p>{checkedIn.length} of your members</p>
            </div>
            <Icon name="checkin" size={18} />
          </div>
          {checkedIn.length === 0 ? (
            <div className="coach-empty">
              <p>Nobody from your list yet. The front desk check-in appears here automatically.</p>
            </div>
          ) : (
            <ul className="coach-list">
              {checkedIn.map((member) => (
                <li key={member.memberId}>
                  <button type="button" onClick={() => onOpenMember(member)}>
                    <span>
                      <strong>{member.name}</strong>
                      <small>{member.plan}</small>
                    </span>
                    <Icon name="arrow" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="coach-card">
          <div className="coach-card-head">
            <div>
              <h3>Absent 7+ days</h3>
              <p>A short message brings most people back</p>
            </div>
            <Icon name="activity" size={18} />
          </div>
          {absent.length === 0 ? (
            <div className="coach-empty">
              <p>All your members have visited in the last week. Keep it going.</p>
            </div>
          ) : (
            <ul className="coach-list">
              {absent.map((member) => {
                const visit = member.memberId ? lastVisits[member.memberId] : undefined
                const days = visit
                  ? Math.floor((NOW_MS - new Date(visit).getTime()) / DAY)
                  : null
                return (
                  <li key={member.memberId}>
                    <span>
                      <strong>{member.name}</strong>
                      <small>{days === null ? "No visit recorded" : `${days} days since last visit`}</small>
                    </span>
                    <Button
                      secondary
                      onClick={() => onWhatsApp(member)}
                      aria-label={`WhatsApp ${member.name}`}
                    >
                      WhatsApp
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </article>

        <article className="coach-card">
          <div className="coach-card-head">
            <div>
              <h3>Plans due for review</h3>
              <p>Renewal conversation, not a payment one</p>
            </div>
            <Icon name="ticket" size={18} />
          </div>
          {due.length === 0 ? (
            <div className="coach-empty">
              <p>No memberships end in the next two weeks.</p>
            </div>
          ) : (
            <ul className="coach-list">
              {due.map((member) => (
                <li key={member.memberId}>
                  <button type="button" onClick={() => onOpenMember(member)}>
                    <span>
                      <strong>{member.name}</strong>
                      <small>
                        {member.plan} · ends {member.expiresISO ? formatDate(member.expiresISO) : ""}
                      </small>
                    </span>
                    <Icon name="arrow" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>

      <article className="coach-card coach-plans">
        <div className="coach-card-head">
          <div>
            <h3>Your member list</h3>
            <p>Assign a workout or diet plan without leaving this page.</p>
          </div>
          <Icon name="members" size={18} />
        </div>
        {mine.length === 0 ? (
          <div className="coach-empty">
            <p>No members are assigned to you yet. The owner can assign members from Edit member.</p>
          </div>
        ) : (
          <div className="coach-goal-groups">
            <section className="coach-goal-group">
              <h4>By diet</h4>
              <ul className="board-goal-list" aria-label="Members by diet">
                {DIET_PREFS.map((pref) => (
                  <li key={pref.id}>
                    <span>{pref.short}</span>
                    <strong>
                      {mine.filter((member) => member.dietPreference === pref.id).length}
                    </strong>
                  </li>
                ))}
              </ul>
            </section>
            {goalGroups.map((group) => (
              <section key={group.id || "none"} className="coach-goal-group">
                <h4>
                  {group.label}
                  <Badge>{group.members.length}</Badge>
                </h4>
                <div className="coach-member-grid">
                  {group.members.map((member) => (
                    <div key={member.memberId} className="coach-member">
                      <button type="button" className="coach-member-name" onClick={() => onOpenMember(member)}>
                        <strong>{member.name}</strong>
                        <small>{member.plan} · {member.status}</small>
                      </button>
                      <div className="coach-member-actions">
                        <Button secondary onClick={() => onAssignWorkout(member)} aria-label={`Assign workout to ${member.name}`}>
                          Workout
                        </Button>
                        <Button secondary onClick={() => onAssignDiet(member)} aria-label={`Assign diet to ${member.name}`}>
                          Diet
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </article>
    </section>
  )
}
