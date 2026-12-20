import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { Icon } from "./icons"
import { Avatar, Badge, Button, Input, Select, Stats, Title } from "@/components/kit"
import { SummaryBoard } from "@/components/SummaryBoard"
import { CoachHome } from "@/components/CoachHome"
import { MemberCard, MemberCardSkeleton } from "@/components/MemberCard"
import { HoldButton } from "@/components/HoldButton"
import { ClassWaitlist } from "@/components/ClassWaitlist"
import { LeadFunnel, LeadHistory } from "@/components/Leads"
import { dueAt } from "@/lib/funnel"
import { GstSettings, InvoiceBill, PlanGstFields } from "@/components/Gst"
import { Payroll } from "@/components/Payroll"
import { DayClose } from "@/components/DayClose"
import { planGst } from "@/lib/gst"
import { useNavigate, useParams } from "react-router-dom"
import { MobileTabBar } from "@/components/MobileTabBar"
import { HereNow, MemberPicker, MethodPicker } from "@/components/FrontDesk"
import { memberMatches } from "@/lib/member-search"
import { SpotlightNavbar } from "@/components/ui/spotlight-navbar"
import RubberSegment from "@/components/ui/RubberSegment"
import BellToggle from "@/components/ui/BellToggle"
import Manual from "@/pages/Manual"
import ShareSheet from "@/components/ui/share-sheet"
import SlideCommit from "@/components/ui/SlideCommit"
import SocialFlipButton from "@/components/ui/social-flip-button"
import {
  DEFAULT_CATEGORY,
  DEFAULT_ITEM,
  NAV_CATEGORIES,
  categoryOfLabel,
  itemById,
  itemByLabel,
  pathFor,
} from "@/lib/navigation"
import { parseMemberCsv, phoneKey, rejectedRowsCsv, type MemberImportRow } from "@/lib/member-import"
import { useAuth } from "@/lib/auth"
import { useOrg } from "@/lib/org"
import { usePlatformAdmin } from "@/lib/use-platform-admin"
import { canAccess, canOpenModule } from "@/lib/access"
import {
  attentionSummary,
  buildAttention,
  lastVisitMap,
  type AttentionItem,
} from "@/lib/attention"
import { receiptMessage, reminderMessage, waLink } from "@/lib/whatsapp"
import { PAYMENT_METHODS } from "@/lib/payment-methods"
import { onlinePaymentsEnabled } from "@/lib/pay-online"
import { demoRole, exitDemo, isDemo } from "@/lib/demo"
import {
  DEFAULT_THEME,
  applyTheme,
  themeFromOrg,
  type ThemeMode,
  type WorkspaceTheme,
} from "@/lib/theme"
import { api } from "@/lib/data"
import {
  ageFromDob,
  dayKey,
  daysUntil,
  formatDate,
  formatMoney,
  type AppNotification,
  type AttendanceRecord,
  type ClassBookingRow,
  type DashboardStats,
  type DietPlanListRow,
  type Enquiry,
  type FitnessMeasurement,
  type GymClass,
  type InvoiceListRow,
  type WaitlistRow,
  type MembershipPlan,
  type MembershipRenewal,
  type MemberInternalNote,
  type MemberMembership,
  type OrgMemberRow,
  type OrgRole,
  type Payment,
  type PaymentMethod,
  type ReportMonth,
  type StaffInvite,
  type StaffMember,
  type WorkoutPlanListRow,
  leftUnrecorded,
  planEnd,
} from "@/lib/types"
import {
  DIET_PREFS,
  GOALS,
  dietPrefLabel,
  goalLabel,
  mealFor,
  type DietPref,
} from "@/lib/goal-presets"
import {
  AGE_BANDS,
  HEALTH_FLAGS,
  applySafety,
  assessSafety,
  avoidedReason,
} from "@/lib/safety-rules"

const descriptions: Record<string, string> = {
  "Workspace manual":
    "Setup, the daily modules, and the limits worth knowing before you rely on them.",
  Members: "A little more personal. Manage every member, all in one place.",
  Overview: "Your gym at a glance. Here’s what’s happening today.",
  Reports: "Every month side by side, straight from your records.",
  Memberships: "Flexible plans that grow with your members.",
  Payments: "Every payment, receipt, and outstanding balance in one place.",
  "Trainers & staff": "The people who keep your gym moving.",
  Payroll: "Monthly salaries, from draft to paid.",
  "Close day": "Count the cash drawer and check it against what was recorded today.",
  Settings: "Make this workspace feel like your gym, not a template.",
}
type Member = {
  name: string
  email: string
  phone: string
  age: number
  plan: string
  status: string
  joined: string
  expires: string
  due: string
  dueMinor?: number
  expiresISO?: string
  joinedISO?: string
  trainerId?: string
  trainer: string
  memberId?: string
  membershipId?: string
  photo?: string
  dob?: string
  guardianName?: string
  guardianPhone?: string
  guardianConsentAt?: string
  goal?: string
  healthFlags?: string[]
  clearanceDate?: string
  dietPreference?: string
}

/**
 * Under-18 members need a parent or guardian's consent before their data is
 * processed (DPDP Act s.9). Returns the fields to save, or null for an adult
 * or an unknown age; throws if a minor's guardian details are incomplete.
 */
function guardianPatch(data: FormData, dob: string, prevConsentAt?: string) {
  const age = ageFromDob(dob || null)
  if (age === null || age >= 18) return null
  const name = String(data.get("guardian_name") || "").trim()
  const phone = String(data.get("guardian_phone") || "").trim()
  if (!name || !phone || data.get("guardian_consent") !== "on") {
    throw new Error(
      "This member is under 18. Enter a parent or guardian's name and phone, and confirm they agreed, before saving.",
    )
  }
  return {
    guardian_name: name,
    guardian_phone: phone,
    guardian_consent_at: prevConsentAt || new Date().toISOString(),
  }
}

/** Shown only while the date of birth makes the member under 18. */
function GuardianFields({ dob, member }: { dob: string; member?: Member | null }) {
  const age = ageFromDob(dob || null)
  if (age === null || age >= 18) return null
  return (
    <fieldset className="guardian-fields">
      <legend>Under 18: parent or guardian consent</legend>
      <p className="muted">
        The law needs a parent or guardian's consent before a child's details are kept. The member
        app stays locked until this is recorded.
      </p>
      <div className="form-row">
        <label>
          Parent or guardian name
          <Input name="guardian_name" required defaultValue={member?.guardianName} />
        </label>
        <label>
          Their phone number
          <Input name="guardian_phone" type="tel" required defaultValue={member?.guardianPhone} placeholder="+91" />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" name="guardian_consent" required defaultChecked={!!member?.guardianConsentAt} />
        They have agreed to the gym keeping this member's details
      </label>
    </fieldset>
  )
}

/** Turns ["Poha", "1 bowl", "Tea", "1 cup"] into diet meal items. */
function mealItems(flat: string[]) {
  const items: { food_item: string; portion: string }[] = []
  for (let i = 0; i < flat.length; i += 2) {
    items.push({ food_item: flat[i], portion: flat[i + 1] ?? "" })
  }
  return items
}

/** Goal, health flags and clearance, shared by the add, edit and safety forms. */
function GoalSafetyFields({
  member,
  readsHealth,
}: {
  member?: Member | null
  readsHealth: boolean
}) {
  return (
    <fieldset className="goal-fields">
      <legend>Goal and health</legend>
      <label>
        Goal
        <Select name="goal" defaultValue={member?.goal ?? ""}>
          <option value="">No goal yet</option>
          {GOALS.map((goal) => (
            <option key={goal.id} value={goal.id}>
              {goal.label}
            </option>
          ))}
        </Select>
      </label>
      <div className="health-flags" role="radiogroup" aria-label="Diet preference">
        <span>Diet preference</span>
        <div className="flag-grid">
          {DIET_PREFS.map((pref) => (
            <label className="check" key={pref.id}>
              <input
                type="radio"
                name="diet_preference"
                value={pref.id}
                defaultChecked={member?.dietPreference === pref.id}
              />
              {pref.label}
            </label>
          ))}
        </div>
      </div>
      <div className="health-flags">
        <span>Health flags</span>
        {!readsHealth && (
          <p className="muted">
            Saved health details are visible to the owner, managers and trainers
            only. Anything you add here is kept alongside them.
          </p>
        )}
        <div className="flag-grid">
          {HEALTH_FLAGS.map((flag) => (
            <label className="check" key={flag.id}>
              <input
                type="checkbox"
                name="health_flags"
                value={flag.id}
                defaultChecked={member?.healthFlags?.includes(flag.id)}
              />
              {flag.label}
            </label>
          ))}
        </div>
      </div>
      <label>
        Doctor clearance date (if recommended)
        <Input
          type="date"
          name="clearance_date"
          defaultValue={member?.clearanceDate ?? ""}
        />
      </label>
      <p className="muted">
        Heart condition, pregnancy, recent surgery or starting at 65+ should get a
        doctor's clearance. General fitness guidance, not medical advice.
      </p>
    </fieldset>
  )
}

type Module = {
  sub: string
  action: string
  columns: string[]
  rows: string[][]
  stats: string[][]
}
const modules: Record<string, Module> = {
  Attendance: {
    sub: "Member check-ins and floor activity",
    action: "Check in member",
    columns: ["Member", "Check-in", "Check-out", "Method", "Status"],
    rows: [],
    stats: [],
  },
  "Classes & PT": {
    sub: "Your schedule, without the scheduling headache",
    action: "Schedule class",
    columns: ["Class / session", "Trainer", "Schedule", "Bookings", "Format"],
    rows: [],
    stats: [],
  },
  Enquiries: {
    sub: "Turn a first hello into a lasting membership",
    action: "Add enquiry",
    columns: ["Lead", "Contact", "Interested in", "Source", "Status"],
    rows: [],
    stats: [],
  },
  "Follow-ups": {
    sub: "The right conversation, at the right time",
    action: "Log follow-up",
    columns: ["Lead", "Phone", "Interested in", "Follow-up date", "Status"],
    rows: [],
    stats: [],
  },
  Payments: {
    sub: "Track collections, outstanding dues, and receipts",
    action: "Record payment",
    columns: ["Member", "Description", "Date", "Amount", "Method", "Status"],
    rows: [],
    stats: [],
  },
  Invoices: {
    sub: "Bill members, track what is owed, settle against payments",
    action: "Raise invoice",
    columns: ["Invoice", "Member", "Issued", "Due", "Total", "Status"],
    rows: [],
    stats: [],
  },
  "Trainers & staff": {
    sub: "Schedules, responsibilities, and the people behind them",
    action: "Add employee",
    columns: ["Employee", "Role", "Contact", "Joined", "Status"],
    rows: [],
    stats: [],
  },
  Expenses: {
    sub: "Know where every rupee goes",
    action: "Add expense",
    columns: ["Expense", "Category", "Date", "Amount", "Status"],
    rows: [],
    stats: [],
  },
  Workouts: {
    sub: "Build purposeful training, one member at a time",
    action: "Create workout",
    columns: ["Workout plan", "Goal", "Exercises", "Assigned to", "Status"],
    rows: [],
    stats: [],
  },
  "Diet & nutrition": {
    sub: "Practical nutrition plans for real progress",
    action: "Create diet plan",
    columns: ["Plan", "Daily calories", "Protein", "Assigned to", "Status"],
    rows: [],
    stats: [],
  },
  Reminders: {
    sub: "Thoughtful nudges, fewer missed renewals",
    action: "Create reminder",
    columns: ["Reminder", "Detail", "Type", "Created", "Status"],
    rows: [],
    stats: [],
  },
  Branches: {
    sub: "One business. Every location in view.",
    action: "Add branch",
    columns: ["Branch", "Address", "Scope", "Status"],
    rows: [],
    stats: [],
  },
  "Access & roles": {
    sub: "The right access for every role",
    action: "Change role",
    columns: ["Role", "People", "Permissions", "Scope", "Status"],
    rows: [],
    stats: [],
  },
}

// Newest rows loaded for lists that grow every day.
const LATEST = 1000

// Two members can share a name, so a picker shows the phone as well.
const MEMBER_TABS = ["All members", "Active", "Expiring soon", "Expired", "Frozen", "With dues"]
const inTab = (m: Member, tab: string) =>
  tab === "All members" || (tab === "With dues" ? !!m.dueMinor : m.status === tab)

const memberOption = (m: Member) => (m.phone ? `${m.name} · ${m.phone}` : m.name)

export default function App() {
  const mainRef = useRef<HTMLElement>(null)
  const { session, signOut } = useAuth()
  const { org, reload: reloadOrg } = useOrg()
  const { role: platformRole } = usePlatformAdmin()
  // The active module and its category derive from the URL (/app/:category/:module),
  // so direct links, refresh and back/forward all keep the same selection.
  const navigate = useNavigate()
  const { module: moduleSlug } = useParams()
  const activeItem = moduleSlug ? itemById(moduleSlug) : undefined
  const active = activeItem?.label ?? DEFAULT_ITEM.label
  const activeCat = activeItem
    ? (categoryOfLabel(activeItem.label) ?? DEFAULT_CATEGORY)
    : DEFAULT_CATEGORY
  // A new section opens at its top; otherwise the tab bar lands mid-list and hides the search.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [moduleSlug])
  const [members, setMembers] = useState<Member[]>([])
  const [tab, setTab] = useState("All members")
  const [query, setQuery] = useState("")
  const [plan, setPlan] = useState("All plans")
  const [goalFilter, setGoalFilter] = useState("All goals")
  const [dietFilter, setDietFilter] = useState("All diets")
  const [presetReport, setPresetReport] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [profile, setProfile] = useState<Member | null>(null)
  const [importRows, setImportRows] = useState<MemberImportRow[]>([])
  const [importFile, setImportFile] = useState("")
  const [modal, setModal] = useState("")
  const [leadStatus, setLeadStatus] = useState("contacted")
  const [modalError, setModalError] = useState("")
  const [modalBusy, setModalBusy] = useState(false)
  // One id per opened form: pressing Save again after a timeout or error
  // reuses it, so the server can return the first result instead of writing
  // a second payment, invoice or renewal. A new form gets a new id.
  const requestId = useRef("")
  // A member created by this form, kept so a retry after a later step failed
  // (plan assignment, enquiry update) does not register the person twice.
  const createdInForm = useRef<string | null>(null)
  // The date of birth typed in the open member form; drives the guardian fields.
  const [dobDraft, setDobDraft] = useState("")
  // Clear the last "what changed" report when a different member is opened.
  useEffect(() => {
    setPresetReport([])
  }, [profile?.memberId])
  useEffect(() => {
    requestId.current = crypto.randomUUID()
    createdInForm.current = null
    setImportRows([])
    setImportFile("")
    setDobDraft(modal === "Edit member" ? (profile?.dob ?? "") : "")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal])
  const [page, setPage] = useState(1)
  const [moduleTick, setModuleTick] = useState(0)
  const [openCheckins, setOpenCheckins] = useState<{ id: string; memberId: string; name: string; today: boolean; recent: boolean }[]>([])
  const [convertible, setConvertible] = useState<{ id: string; name: string; phone: string }[]>([])
  const [notice, setNotice] = useState("")
  const [plans, setPlans] = useState<MembershipPlan[]>([])
  // Add member: fill the expiry from the chosen plan and start date so the desk does not count days.
  const fillExpiry = (form: HTMLFormElement | null) => {
    const field = (name: string) => form?.elements.namedItem(name) as HTMLInputElement | null
    const plan = plans.find((p) => p.name === field("plan")?.value)
    const start = field("joined")?.value
    const expires = field("expires")
    if (plan && start && expires) expires.value = planEnd(start, plan.duration_days)
  }
  const [allPlans, setAllPlans] = useState<MembershipPlan[]>([])
  const [editPlan, setEditPlan] = useState<MembershipPlan | null>(null)
  const [staffNames, setStaffNames] = useState<Record<string, string>>({})
  const [staffList, setStaffList] = useState<StaffMember[]>([])
  const [enquiryList, setEnquiryList] = useState<Enquiry[]>([])
  const [roster, setRoster] = useState<OrgMemberRow[]>([])
  const [inviteStaffId, setInviteStaffId] = useState("")
  const [invites, setInvites] = useState<StaffInvite[]>([])
  const [reminders, setReminders] = useState<AppNotification[]>([])
  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlanListRow[]>([])
  const [dietPlans, setDietPlans] = useState<DietPlanListRow[]>([])
  const [invoices, setInvoices] = useState<InvoiceListRow[]>([])
  const [billNumber, setBillNumber] = useState("")
  const [classes, setClasses] = useState<GymClass[]>([])
  const [classBookings, setClassBookings] = useState<ClassBookingRow[]>([])
  const [waitlist, setWaitlist] = useState<WaitlistRow[]>([])
  const [openClassId, setOpenClassId] = useState("")
  // Which lead each table row is, so a click opens that lead even when names repeat.
  const [rowIds, setRowIds] = useState<Record<string, string[]>>({})
  const [openEnquiryId, setOpenEnquiryId] = useState("")
  // Contents of the plan whose Details modal is open. Keyed by plan name so a
  // slow fetch for one plan can never render under another plan's heading.
  const [planDetail, setPlanDetail] = useState<{ name: string; lines: string[] } | null>(null)
  const [removingWorkspace, setRemovingWorkspace] = useState(false)
  const [reports, setReports] = useState<ReportMonth[]>([])
  const [pendingPayments, setPendingPayments] = useState<Payment[]>([])
  const [refundable, setRefundable] = useState<Payment[]>([])
  const [pendingTarget, setPendingTarget] = useState("")
  // Same order as records.Payments, so a filtered list can be totalled.
  const [paymentRows, setPaymentRows] = useState<Payment[]>([])
  const [receipt, setReceipt] = useState<{ member: Member; amount: string; method: string } | null>(null)
  const [profileVisits, setProfileVisits] = useState<AttendanceRecord[]>([])
  const [profilePayments, setProfilePayments] = useState<Payment[]>([])
  const [profileMemberships, setProfileMemberships] = useState<MemberMembership[]>([])
  const [profileRenewals, setProfileRenewals] = useState<MembershipRenewal[]>([])
  const [profileNotes, setProfileNotes] = useState<MemberInternalNote[]>([])
  const [profileMeasurements, setProfileMeasurements] = useState<FitnessMeasurement[]>([])
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loadingData, setLoadingData] = useState(true)
  const [dbError, setDbError] = useState("")
  const branch = org?.branch?.name ?? "Main branch"
  const [accountOpen, setAccountOpen] = useState(false)
  // Signup stores full_name in user metadata; fall back to the email local part.
  const accountMeta = session?.user?.user_metadata as
    | { full_name?: string }
    | undefined
  const accountName =
    accountMeta?.full_name?.trim() ||
    session?.user?.email?.split("@")[0] ||
    "Your account"
  useEffect(() => {
    if (!accountOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [accountOpen])
  const [bellOpen, setBellOpen] = useState(false)
  useEffect(() => {
    if (!bellOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBellOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [bellOpen])
  // Every dialog closes on Escape, the same as its Cancel or Done button.
  useEffect(() => {
    if (!modal) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModal("")
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [modal])
  // On a phone the on-screen keyboard shrinks the visual viewport without
  // shrinking the layout viewport, so a fixed dialog can end up under the
  // keyboard. Publish the visual viewport size; the modal CSS uses it.
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const sync = () => {
      document.documentElement.style.setProperty("--vv-height", `${vv.height}px`)
      document.documentElement.style.setProperty("--vv-top", `${vv.offsetTop}px`)
    }
    sync()
    vv.addEventListener("resize", sync)
    vv.addEventListener("scroll", sync)
    return () => {
      vv.removeEventListener("resize", sync)
      vv.removeEventListener("scroll", sync)
      document.documentElement.style.removeProperty("--vv-height")
      document.documentElement.style.removeProperty("--vv-top")
    }
  }, [])
  // Marking read only touches read_at, so patch the row locally instead of
  // reloading every table in the workspace.
  const unreadCount = reminders.filter((r) => !r.read_at).length
  const markRead = async (id: string) => {
    try {
      await api.markNotificationRead(id)
      setReminders((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, read_at: new Date().toISOString() } : r,
        ),
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not mark it read")
    }
  }
  const [records, setRecords] = useState<Record<string, string[][]>>({})
  const [rowCap, setRowCap] = useState({ active: "", n: 100 })
  const [recentVisits, setRecentVisits] = useState<AttendanceRecord[]>([])
  const [paymentMember, setPaymentMember] = useState("")
  const [waQueue, setWaQueue] = useState<{ name: string; phone: string; message: string }[]>([])
  const [waSent, setWaSent] = useState(0)
  const [settingsBusy, setSettingsBusy] = useState(false)
  const [assignTarget, setAssignTarget] = useState("")
  const notify = (text: string) => {
    setNotice(text)
    window.setTimeout(() => setNotice(""), 4000)
  }
  useEffect(() => {
    setModalError("")
  }, [modal])
  const go = (name: string) => {
    const target = itemByLabel(name)
    navigate(target ? pathFor(target) : pathFor(DEFAULT_ITEM))
    setQuery("")
    setSelected([])
    setPage(1)
    // Re-run the module loader so tables show fresh rows after same-page writes
    setModuleTick((t) => t + 1)
  }
  // ---- Needs attention actions -------------------------------------------
  // Dues reminders carry the member page link only when online payment is on.
  const [payOnline, setPayOnline] = useState(false)
  useEffect(() => {
    void onlinePaymentsEnabled().then(setPayOnline)
  }, [])
  const payUrl = payOnline ? `${window.location.origin}/member` : undefined
  const memberById = (memberId?: string) =>
    memberId ? members.find((m) => m.memberId === memberId) : undefined

  const messageFor = (item: AttentionItem): string => {
    const gymName = org?.organization.name ?? "the gym"
    if (item.kind === "dues") {
      return reminderMessage("dues", item.name, gymName, {
        amount: formatMoney(item.amountMinor ?? 0, org?.organization.currency),
        payUrl,
      })
    }
    if (item.kind === "membership") {
      return reminderMessage("renewal", item.name, gymName, {
        plan: item.plan,
        days: item.days,
      })
    }
    if (item.kind === "absence") {
      return reminderMessage("absence", item.name, gymName, { days: item.days })
    }
    return `Hi ${item.name.split(" ")[0]}, this is ${gymName}. Thanks for your interest. When would be a good time to visit the gym for a quick tour?`
  }

  const sendWhatsApp = (item: AttentionItem) => {
    const link = waLink(item.phone, messageFor(item))
    window.open(link, "_blank", "noopener,noreferrer")
  }

  const startBulkReminders = (items: AttentionItem[]) => {
    queueWhatsApp(
      items
        .filter((item) => item.kind !== "enquiry")
        .map((item) => ({
          name: item.name,
          phone: item.phone,
          message: messageFor(item),
        })),
    )
  }

  // Money owed first, then a renewal if it is near. Anyone else gets a plain
  // greeting to finish in WhatsApp: "ready to renew" is wrong 196 days early.
  const memberMessage = (m: Member) => {
    const gymName = org?.organization.name ?? "the gym"
    if (m.dueMinor) return reminderMessage("dues", m.name, gymName, { amount: m.due, payUrl })
    const days = m.expiresISO ? daysUntil(m.expiresISO) : undefined
    if (days !== undefined && days <= 30)
      return reminderMessage("renewal", m.name, gymName, { plan: m.plan, days })
    return `Hi ${m.name.split(" ")[0]}, this is ${gymName}. `
  }

  const queueWhatsApp = (rows: { name: string; phone: string; message: string }[]) => {
    if (!rows.length) {
      notify("Nothing to remind right now")
      return
    }
    setWaQueue(rows)
    setWaSent(0)
    setModal("Send reminders")
  }

  const openRenewal = (item: AttentionItem) => {
    const member = memberById(item.memberId)
    if (!member) return
    setProfile(member)
    setModal("Renew membership")
  }

  // Money already marked as due is settled, not recorded again: a second row
  // would count the payment and still leave the due open.
  const collectFrom = (memberId?: string) => {
    const owed = pendingPayments.find((p) => p.member_id === memberId)
    setPaymentMember(memberId ?? "")
    setPendingTarget(owed?.id ?? "")
    setModal(owed ? "Settle payment" : "Record payment")
  }

  const showReceipt = (memberId: string, amountMinor: number, method: PaymentMethod) => {
    const member = memberById(memberId)
    if (!member) {
      setModal("")
      notify("Payment recorded")
      return
    }
    setReceipt({
      member,
      amount: formatMoney(amountMinor, org?.organization.currency),
      method: PAYMENT_METHODS[method],
    })
    setModal("Payment received")
  }

  const markEnquiryContacted = async (item: AttentionItem) => {
    if (!item.enquiryId) return
    try {
      await api.updateEnquiry(item.enquiryId, {
        status: "contacted",
        follow_up_date: dayKey(),
      })
      notify(`${item.name} marked as contacted`)
      setModuleTick((t) => t + 1)
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update that enquiry")
    }
  }

  const handleAttention = (
    item: AttentionItem,
    action: "renew" | "payment" | "whatsapp" | "contacted",
  ) => {
    if (action === "renew") openRenewal(item)
    else if (action === "payment") collectFrom(item.memberId)
    else if (action === "whatsapp") sendWhatsApp(item)
    else void markEnquiryContacted(item)
  }

  const whatsAppMember = (member: Member, kind: "renewal" | "absence" = "renewal") => {
    const days = member.expiresISO ? daysUntil(member.expiresISO) : undefined
    const message = reminderMessage(kind, member.name, org?.organization.name ?? "the gym", {
      plan: member.plan,
      days,
    })
    window.open(waLink(member.phone, message), "_blank", "noopener,noreferrer")
  }


  // Refetch rather than patching local state, so the class count and the
  // attendee list can never drift apart.
  const memberName = (id: string) => members.find((m) => m.memberId === id)?.name ?? "Member"

  const removeWaiting = async (id: string) => {
    try {
      await api.removeFromClassWaitlist(id)
      notify("Removed from the waitlist")
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not change the waitlist")
    }
    setModuleTick((t) => t + 1)
  }

  const updateBooking = async (
    bookingId: string,
    status: "booked" | "attended" | "cancelled",
  ) => {
    try {
      const booking = classBookings.find((b) => b.id === bookingId)
      await api.setClassBookingStatus(bookingId, status)
      const waiting = waitlist.filter((w) => w.class_id === booking?.class_id)
      // The database picks who moves up, so read the result instead of guessing.
      const movedUp =
        status === "cancelled" && waiting.length && org
          ? (await api.listClassBookings(org.organization.id)).find(
              (b) =>
                b.class_id === booking?.class_id &&
                b.status === "booked" &&
                waiting.some((w) => w.member_id === b.member_id),
            )
          : undefined
      notify(
        status === "cancelled"
          ? movedUp
            ? `Seat given to ${memberName(movedUp.member_id)} from the waitlist`
            : "Seat released"
          : status === "attended"
            ? "Marked attended"
            : "Marked booked",
      )
      setModuleTick((t) => t + 1)
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update that booking")
    }
  }

  // ---- Real data loading (org-scoped; RLS enforces the same scope) ----
  const reload = async () => {
    if (!org) return
    const orgId = org.organization.id
    try {
      setDbError("")
      const [
        dbMembers,
        dbMemberships,
        dbPlans,
        allDbPlans,
        pending,
        dbStats,
        staff,
        dbEnquiries,
        dbRoster,
        dbReminders,
        dbReports,
      ] = await Promise.all([
        // shortcut: loads every member and paginates client-side; switch to
        // server-side search when a gym passes about 5,000
        api.listMembers(orgId),
        api.listMemberships(orgId),
        api.listPlans(orgId),
        api.listPlans(orgId, { includeInactive: true }),
        api.listPayments(orgId, { status: "pending" }),
        api.loadDashboardStats(org),
        api.listStaff(orgId),
        api.listEnquiries(orgId),
        api.listOrgMembers(orgId).catch(() => {
          notify("Staff names could not be loaded")
          return []
        }),
        api.listNotifications(orgId).catch(() => {
          notify("Notifications could not be loaded")
          return []
        }),
        api.loadMonthlyReports(orgId, 6),
      ])

      // Latest membership per member (greatest end date wins)
      const membershipByMember = new Map<
        string,
        { plan_name: string; status: string; end_date: string; id: string }
      >()
      for (const m of dbMemberships) {
        const prev = membershipByMember.get(m.member_id)
        if (!prev || m.end_date > prev.end_date) {
          membershipByMember.set(m.member_id, {
            plan_name: m.plan_name,
            status: m.status,
            end_date: m.end_date,
            id: m.id,
          })
        }
      }
      const dueByMember = new Map<string, number>()
      for (const p of pending) {
        dueByMember.set(p.member_id, (dueByMember.get(p.member_id) ?? 0) + p.amount_minor)
      }
      const staffMap: Record<string, string> = {}
      for (const s of staff) staffMap[s.id] = s.name
      setStaffNames(staffMap)

      // A coach's workspace is only the people assigned to them. The query is
      // still org-scoped; this narrows what the UI may see and write.
      const myStaffRow = session
        ? staff.find((s) => s.user_id === session.user.id)
        : undefined
      const scopedMembers =
        org.role === "trainer"
          ? myStaffRow
            ? dbMembers.filter((m) => m.trainer_id === myStaffRow.id)
            : []
          : dbMembers

      const rows: Member[] = scopedMembers.map((row) => {
        const ms = membershipByMember.get(row.id)
        const days = ms ? daysUntil(ms.end_date) : null
        const status =
          row.status === "suspended" || ms?.status === "frozen"
            ? "Frozen"
            : row.status === "archived"
              ? "Archived"
              : ms && ms.status === "expired" || (days !== null && days < 0)
                ? "Expired"
                : days !== null && days <= 7
                  ? "Expiring soon"
                  : "Active"
        const due = dueByMember.get(row.id) ?? 0
        return {
          name: `${row.first_name} ${row.last_name}`.trim(),
          email: row.email ?? "—",
          phone: row.phone,
          age: ageFromDob(row.date_of_birth) ?? 0,
          plan: ms?.plan_name ?? "Unassigned",
          status,
          joined: formatDate(row.joined_on),
          expires: ms ? formatDate(ms.end_date) : "—",
          expiresISO: ms?.end_date,
          joinedISO: row.joined_on,
          due: due > 0 ? formatMoney(due) : "₹0",
          dueMinor: due,
          trainer: row.trainer_id ? (staffMap[row.trainer_id] ?? "Unassigned") : "Unassigned",
          trainerId: row.trainer_id ?? undefined,
          memberId: row.id,
          membershipId: ms?.id,
          photo: row.photo_url ?? undefined,
          dob: row.date_of_birth ?? undefined,
          guardianName: row.guardian_name ?? undefined,
          guardianPhone: row.guardian_phone ?? undefined,
          guardianConsentAt: row.guardian_consent_at ?? undefined,
          goal: row.goal ?? undefined,
          healthFlags: row.health_flags ?? [],
          clearanceDate: row.clearance_date ?? undefined,
          dietPreference: row.diet_preference ?? undefined,
        }
      })
      setMembers(rows)
      setPlans(dbPlans)
      setAllPlans(allDbPlans)
      setStaffList(staff)
      setEnquiryList(dbEnquiries)
      setRoster(dbRoster)
      setReminders(dbReminders)
      setReports(dbReports)
      setPendingPayments(pending)
      setStats(dbStats)
      // Seed the Memberships view rows from real plans (name · price·duration)
      setRecords((prev) => ({
        ...prev,
        Memberships: dbPlans.map((p) => [
          p.name,
          `${p.duration_days} days · ${formatMoney(p.price_minor, org.organization.currency)}`,
        ]),
      }))
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not load data"
      setDbError(message)
      notify(message)
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    if (org) {
      setLoadingData(true)
      reload()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org])

  // The overview needs recent visits (absence detection) plus today's schedule
  // (the coach's home). 60 days is enough to name the real last visit instead
  // of calling anyone past the window "never seen".
  useEffect(() => {
    if (!org) return
    if (active !== "Overview" && active !== "Reports") return
    const orgId = org.organization.id
    let cancelled = false
    const since = new Date(Date.now() - 60 * 86_400_000).toISOString()
    Promise.all([
      api.listAttendance(orgId, { since }),
      api.listClasses(orgId),
      api.listClassBookings(orgId),
    ])
      .then(([visits, classRows, bookings]) => {
        if (cancelled) return
        setRecentVisits(visits)
        setClasses(classRows)
        setClassBookings(bookings)
      })
      .catch(() => {
        if (!cancelled) notify("Recent attendance or today's schedule could not be loaded")
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org, active, moduleTick])

  // Visits, payments and memberships for whoever's drawer is open; cleared so
  // one member's history never shows while another's is loading.
  useEffect(() => {
    const memberId = profile?.memberId
    if (!org || !memberId) {
      setProfileVisits([])
      setProfilePayments([])
      setProfileMemberships([])
      setProfileRenewals([])
      setProfileNotes([])
      setProfileMeasurements([])
      return
    }
    const orgId = org.organization.id
    let cancelled = false
    // A failed subresource renders as an empty list, which reads as "no
    // history"; surface it once instead of silently blanking the drawer.
    let failed = false
    const failOnce = () => {
      if (!cancelled && !failed) {
        failed = true
        notify("Part of this member's history could not be loaded")
      }
    }
    api
      .listMemberAttendance(orgId, memberId, 10)
      .then((visits) => { if (!cancelled) setProfileVisits(visits) })
      .catch(() => { if (!cancelled) { setProfileVisits([]); failOnce() } })
    api
      .listPayments(orgId, { memberId, limit: 20 })
      .then((rows) => { if (!cancelled) setProfilePayments(rows) })
      .catch(() => { if (!cancelled) { setProfilePayments([]); failOnce() } })
    api
      .listMembershipsForMember(orgId, memberId)
      .then((rows) => { if (!cancelled) setProfileMemberships(rows) })
      .catch(() => { if (!cancelled) { setProfileMemberships([]); failOnce() } })
    api
      .listRenewals(orgId, memberId, 10)
      .then((rows) => { if (!cancelled) setProfileRenewals(rows) })
      .catch(() => { if (!cancelled) { setProfileRenewals([]); failOnce() } })
    api
      .listInternalNotes(orgId, memberId, 20)
      .then((rows) => { if (!cancelled) setProfileNotes(rows) })
      .catch(() => { if (!cancelled) { setProfileNotes([]); failOnce() } })
    api
      .listMeasurements(orgId, memberId, 10)
      .then((rows) => { if (!cancelled) setProfileMeasurements(rows) })
      .catch(() => { if (!cancelled) { setProfileMeasurements([]); failOnce() } })
    return () => { cancelled = true }
  }, [org, profile?.memberId, moduleTick])

  // A coach assigns plans from the member drawer, which can be opened before the
  // Workouts or Diet module has ever been visited. Fetch the menus then.
  useEffect(() => {
    if (!org || !profile?.memberId || org.role !== "trainer") return
    const orgId = org.organization.id
    let cancelled = false
    Promise.all([api.listWorkoutPlans(orgId), api.listDietPlans(orgId)])
      .then(([workouts, diets]) => {
        if (cancelled) return
        setWorkoutPlans(workouts)
        setDietPlans(diets)
      })
      .catch(() => {
        if (!cancelled) notify("Training plans could not be loaded for this member")
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org, profile?.memberId])

  // A training plan's contents live in child tables, so the Details modal
  // fetches them on open instead of carrying them in every directory row.
  useEffect(() => {
    if (!modal.startsWith("Details:")) {
      setPlanDetail(null)
      return
    }
    const name = modal.slice(9)
    let cancelled = false
    setPlanDetail(null)
    if (active === "Workouts") {
      const plan = workoutPlans.find((p) => p.name === name)
      if (!plan) return
      api
        .listWorkoutExercises(plan.id)
        .then((rows) => {
          if (cancelled) return
          setPlanDetail({
            name,
            lines: rows.map((e) =>
              [
                e.day_label,
                e.exercise_name,
                e.sets && e.reps ? `${e.sets} × ${e.reps}` : null,
                e.rest_seconds ? `${e.rest_seconds}s rest` : null,
              ]
                .filter(Boolean)
                .join(" · "),
            ),
          })
        })
        .catch(() => { if (!cancelled) setPlanDetail(null) })
    } else if (active === "Diet & nutrition") {
      const plan = dietPlans.find((p) => p.name === name)
      if (!plan) return
      api
        .listDietMeals(plan.id)
        .then((rows) => {
          if (cancelled) return
          setPlanDetail({
            name,
            lines: rows.flatMap((m) => [
              [m.name, m.timing].filter(Boolean).join(" · "),
              ...m.items.map((it) =>
                `   ${it.food_item}${it.portion ? ` (${it.portion})` : ""}`,
              ),
            ]),
          })
        })
        .catch(() => { if (!cancelled) setPlanDetail(null) })
    }
    return () => { cancelled = true }
  }, [modal, active, workoutPlans, dietPlans])

  // The workspace appearance lives on the organization row, so every member of
  // the gym sees the owner's choice. Applied on the document root.
  const [theme, setTheme] = useState<WorkspaceTheme>(DEFAULT_THEME)
  // Client-side guard for the controls only: the write itself is enforced by the
  // "org update owner" RLS policy, so staff edits still fail server-side.
  const isOwner = org?.role === "owner"
  const isCoach = org?.role === "trainer"
  // Mirrors the member_health read policy (migration 0033).
  const readsHealth = !org || ["owner", "manager", "trainer"].includes(org.role)
  // The plan list rows carry assignee names rather than ids, so the open profile
  // is matched by name. Two members with the same full name would show the same
  // plan here; the assignment itself is still per member.
  const planFor = <T extends {
    assignments: { status: string; member: { first_name: string; last_name: string } | null }[]
  }>(rows: T[]) =>
    profile
      ? rows.find((plan) =>
          plan.assignments.some(
            (a) =>
              a.status === "active" &&
              `${a.member?.first_name ?? ""} ${a.member?.last_name ?? ""}`.trim() ===
                profile.name,
          ),
        )
      : undefined
  const assignedWorkout = planFor(workoutPlans)
  const assignedDiet = planFor(dietPlans)

  // Creates the member's workout and diet from the chosen goal template. The
  // safety rules filter the exercises before they are written, and the report
  // lists every swap so the coach can explain it to the member.
  const applyGoalPreset = async () => {
    if (!org || !profile?.memberId) return
    const preset = GOALS.find((goal) => goal.id === profile.goal)
    if (!preset) {
      notify("Pick a goal for this member first.")
      return
    }
    const pref = profile.dietPreference as DietPref | undefined
    if (!pref || !DIET_PREFS.some((p) => p.id === pref)) {
      notify("Pick a diet preference first: veg, non-veg, eggetarian or vegan.")
      setModal("Goal & safety")
      return
    }
    if (
      (assignedWorkout || assignedDiet) &&
      !window.confirm(
        "This member already has an active workout or diet plan. Replace it with the goal preset?",
      )
    ) {
      return
    }
    const orgId = org.organization.id
    const safety = applySafety(
      preset.plan.exercises,
      profile.age || null,
      profile.healthFlags ?? [],
    )
    const changes = safety.changes.map((change) =>
      change.to ? `${change.from} → ${change.to}` : `${change.from} removed`,
    )
    setModalBusy(true)
    try {
      const workout = await api.createWorkoutPlan(orgId, {
        name: `${preset.label} · ${profile.name}`,
        goal: preset.label,
        description: `${preset.plan.split} · ${preset.plan.daysPerWeek} days per week. Safety-adjusted.`,
        exercises: safety.exercises.map((exercise) => ({
          day_label: exercise.day_label,
          exercise_name: exercise.exercise_name,
          sets: exercise.sets,
          reps: exercise.reps,
          rest_seconds: exercise.rest_seconds,
        })),
      })
      await api.assignWorkoutPlan(orgId, {
        member_id: profile.memberId,
        plan_id: workout.id,
      })
      const diet = await api.createDietPlan(orgId, {
        name: `${preset.label} diet · ${profile.name}`,
        description: `${preset.diet.calorieApproach} Protein target ${preset.diet.proteinPerKg}. General fitness guidance, not medical advice.`,
      })
      for (const meal of preset.diet.sampleDay) {
        await api.addDietMeal(diet.id, {
          name: meal.name,
          timing: meal.timing,
          items: mealItems(mealFor(meal, pref)),
        })
      }
      await api.assignDietPlan(orgId, {
        member_id: profile.memberId,
        plan_id: diet.id,
      })
      setPresetReport(changes.length ? changes : ["No safety changes were needed."])
      await reload()
      notify(
        `${preset.label} plan applied${changes.length ? ` with ${changes.length} safety change${changes.length === 1 ? "" : "s"}` : ""}.`,
      )
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not apply the preset.")
    } finally {
      setModalBusy(false)
    }
  }
  // Safety assessment for the open member, shared by the Goal and Safety cards.
  const profileSafety = profile
    ? assessSafety(profile.age || null, profile.healthFlags ?? [])
    : null
  const profileGoal = goalLabel(profile?.goal)
  const canManagePlans =
    org?.role === "owner" || org?.role === "manager" || isCoach
  // The employee record linked to the signed-in login. Only a trainer's view is
  // scoped by it, but resolving it here keeps one lookup as the single source.
  const myStaff = session
    ? staffList.find((s) => s.user_id === session.user.id)
    : undefined
  // Hiding the nav item is presentation; this guard is what stops a coach who
  // types /app/finance/payments from landing on the table.
  useEffect(() => {
    if (!org || !activeItem) return
    if (canOpenModule(org.role, activeItem)) return
    notify("Your role cannot open that area.")
    navigate(pathFor(DEFAULT_ITEM), { replace: true })
  }, [org, activeItem, navigate])
  // The nav a role may see. A coach keeps training and members only.
  const navCategories = NAV_CATEGORIES.map((category) => ({
    ...category,
    items: category.items.filter((item) => canAccess(org?.role, item.label)),
  })).filter((category) => category.items.length > 0)
  // Everything generated for the owner's "Needs attention" list, plus the
  // latest visit per member used for the 14-day absence rule.
  const lastVisits = lastVisitMap(recentVisits)
  // Daily attendance for the reports view, newest day first. The overview load
  // fetches 60 days, enough for a useful front-desk pattern.
  const dailyVisits = Object.entries(
    recentVisits.reduce<Record<string, number>>((acc, visit) => {
      const day = visit.check_in.slice(0, 10)
      acc[day] = (acc[day] || 0) + 1
      return acc
    }, {}),
  )
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 30)
  const attention: AttentionItem[] =
    org && !isCoach
      ? buildAttention({
          members,
          enquiries: enquiryList,
          lastVisitByMember: lastVisits,
        })
      : []
  useEffect(() => {
    const next = org ? themeFromOrg(org.organization) : DEFAULT_THEME
    setTheme(next)
    applyTheme(next)
  }, [org])

  // Applies instantly; saving persists the mode for the whole gym.
  const updateTheme = (patch: Partial<WorkspaceTheme>) => {
    setTheme((current) => {
      const next = { ...current, ...patch }
      applyTheme(next)
      return next
    })
  }
  const saveTheme = async (next: WorkspaceTheme = theme) => {
    if (!org) return
    try {
      await api.saveOrganizationTheme(org.organization.id, {
        mode: next.mode,
      })
      reloadOrg()
      notify("Appearance saved")
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Could not save the appearance",
      )
    }
  }

  // Module tables backed by the database load their rows when opened.
  useEffect(() => {
    if (!org) return
    const orgId = org.organization.id
    const loadModule = async () => {
      try {
        if (active === "Attendance") {
          const rows = await api.listAttendance(orgId, { limit: LATEST })
          const nameOf = new Map(members.map((m) => [m.memberId, m.name]))
          setOpenCheckins(
            rows
              .filter((r) => !r.check_out)
              .map((r) => ({
                id: r.id,
                memberId: r.member_id,
                name: nameOf.get(r.member_id) ?? "Member",
                today: dayKey(new Date(r.check_in)) === dayKey(),
                // Only a visit under 3 hours old still blocks a new check-in (0042).
                recent: Date.now() - Date.parse(r.check_in) < 3 * 3600_000,
              })),
          )
          const fmt = (iso: string) =>
            new Date(iso).toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })
          setRecords((prev) => ({
            ...prev,
            Attendance: rows.map((r) => [
              nameOf.get(r.member_id) ?? "Member",
              fmt(r.check_in),
              r.check_out && !leftUnrecorded(r) ? fmt(r.check_out) : "—",
              r.method === "manual" ? "Front desk" : r.method,
              leftUnrecorded(r) ? "Not checked out" : r.check_out ? "Completed" : "Open",
            ]),
          }))
        } else if (active === "Classes & PT") {
          const [allRows, bookings, waiting] = await Promise.all([
            api.listClasses(orgId),
            api.listClassBookings(orgId),
            api.listClassWaitlist(orgId),
          ])
          // A trainer sees the classes they are assigned to, matched through
          // staff.user_id. Owners, managers and front desk still see everything.
          // An unlinked trainer gets an empty list, never the whole org's.
          // shortcut: classes with no trainer stay invisible to trainers; give
          // them a claim action if unassigned shifts ever pile up.
          const rows =
            org.role !== "trainer"
              ? allRows
              : myStaff
                ? allRows.filter((r) => r.trainer_id === myStaff.id)
                : []
          setClasses(rows)
          setClassBookings(bookings)
          setWaitlist(waiting)
          const waitingFor = (id: string) => {
            const count = waiting.filter((w) => w.class_id === id).length
            return count ? ` (${count} waiting)` : ""
          }
          const fmt = (iso: string) =>
            new Date(iso).toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })
          setRecords((prev) => ({
            ...prev,
            "Classes & PT": rows.map((r) => [
              r.name,
              r.trainer_id ? (staffNames[r.trainer_id] ?? "Unassigned") : "Unassigned",
              fmt(r.starts_at),
              `${
                bookings.filter(
                  (b) => b.class_id === r.id && b.status !== "cancelled",
                ).length
              } / ${r.capacity}${waitingFor(r.id)}`,
              r.status.charAt(0).toUpperCase() + r.status.slice(1),
            ]),
          }))
        } else if (active === "Branches") {
          const rows = await api.listBranches(orgId)
          setRecords((prev) => ({
            ...prev,
            Branches: rows.map((r) => [
              r.name,
              r.address || "—",
              r.is_primary ? "Primary" : "Branch",
              r.is_archived ? "Archived" : "Active",
            ]),
          }))
        } else if (active === "Enquiries") {
          const rows = await api.listEnquiries(orgId)
          setConvertible(
            rows
              .filter((r) => r.status !== "converted" && r.status !== "lost")
              .map((r) => ({ id: r.id, name: r.name, phone: r.phone })),
          )
          const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ")
          setRowIds((prev) => ({ ...prev, Enquiries: rows.map((r) => r.id) }))
          setRecords((prev) => ({
            ...prev,
            Enquiries: rows.map((r) => [
              r.name,
              r.phone,
              r.interest || "—",
              cap(r.source),
              cap(r.status),
            ]),
          }))
        } else if (active === "Follow-ups") {
          const open = (await api.listOpenFollowUps(orgId)) ?? []
          const booked = new Set(open.map((f) => f.enquiry_id))
          const items = [
            ...open.flatMap((f) => {
              const lead = enquiryList.find((e) => e.id === f.enquiry_id)
              return lead && lead.status !== "converted" && lead.status !== "lost"
                ? [{ lead, due: dayKey(new Date(f.due_at)) }]
                : []
            }),
            // Leads saved before 0029 only carry a date on the enquiry itself.
            ...enquiryList
              .filter(
                (r) =>
                  (r.status === "follow_up" || r.status === "contacted") &&
                  !booked.has(r.id),
              )
              .map((lead) => ({ lead, due: lead.follow_up_date ?? "" })),
          ].sort((a, b) => (a.due || "9").localeCompare(b.due || "9"))
          const today = dayKey()
          const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ")
          setRowIds((prev) => ({ ...prev, "Follow-ups": items.map((i) => i.lead.id) }))
          setRecords((prev) => ({
            ...prev,
            "Follow-ups": items.map(({ lead, due }) => [
              lead.name,
              lead.phone,
              lead.interest || "—",
              due ? `${formatDate(due)}${due < today ? " (overdue)" : ""}` : "—",
              cap(lead.status),
            ]),
          }))
        } else if (active === "Reminders") {
          setRecords((prev) => ({
            ...prev,
            Reminders: reminders.map((r) => [
              r.title,
              r.body || "—",
              r.type.charAt(0).toUpperCase() + r.type.slice(1),
              formatDate(r.created_at),
              r.read_at ? "Read" : "Unread",
            ]),
          }))
        } else if (active === "Access & roles") {
          const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
          setRecords((prev) => ({
            ...prev,
            "Access & roles": roster.map((r) => [
              cap(r.role),
              r.full_name,
              r.email || "—",
              "Workspace",
              "Active",
            ]),
          }))
        } else if (active === "Payments") {
          const rows = await api.listPayments(orgId, { limit: LATEST })
          // Open invoices, so a receipt can be applied to one.
          setInvoices(await api.listInvoices(orgId))
          const nameOf = new Map(members.map((m) => [m.memberId, m.name]))
          setPaymentRows(rows)
          setRecords((prev) => ({
            ...prev,
            Payments: rows.map((r) => [
              nameOf.get(r.member_id) ?? "Member",
              r.description || "Membership payment",
              formatDate(r.paid_on),
              formatMoney(r.amount_minor, r.currency),
              PAYMENT_METHODS[r.method] ?? r.method,
              r.status.charAt(0).toUpperCase() + r.status.slice(1),
            ]),
          }))
        } else if (active === "Trainers & staff") {
          const rows = await api.listStaff(orgId)
          setStaffList(rows)
          // Other roles get no rows back, so do not ask for them.
          if (canWrite) setInvites(await api.listStaffInvites(orgId))
          setRecords((prev) => ({
            ...prev,
            "Trainers & staff": rows.map((r) => [
              r.name,
              r.job_role,
              r.email || r.phone || "—",
              formatDate(r.joined_on),
              r.employment_status === "inactive" ? "Inactive" : "Active",
            ]),
          }))
        } else if (active === "Expenses") {
          const rows = await api.listExpenses(orgId)
          setRecords((prev) => ({
            ...prev,
            Expenses: rows.map((r) => [
              r.description || r.category,
              r.category,
              formatDate(r.expense_date),
              formatMoney(r.amount_minor),
              "Recorded",
            ]),
          }))
        } else if (active === "Workouts") {
          const plans = await api.listWorkoutPlans(orgId, { includeArchived: true })
          setWorkoutPlans(plans)
          const assignees = (
            rows: { status: string; member: { first_name: string; last_name: string } | null }[],
          ) => {
            const names = rows
              .filter((a) => a.status === "active")
              .map((a) => `${a.member?.first_name ?? ""} ${a.member?.last_name ?? ""}`.trim())
              .filter(Boolean)
            if (!names.length) return "Unassigned"
            return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0]
          }
          setRecords((prev) => ({
            ...prev,
            Workouts: plans.map((r) => [
              r.name,
              r.goal || "—",
              String(r.exercises[0]?.count ?? 0),
              assignees(r.assignments),
              r.is_archived ? "Archived" : "Active",
            ]),
          }))
        } else if (active === "Diet & nutrition") {
          const plans = await api.listDietPlans(orgId, { includeArchived: true })
          setDietPlans(plans)
          const assignees = (
            rows: { status: string; member: { first_name: string; last_name: string } | null }[],
          ) => {
            const names = rows
              .filter((a) => a.status === "active")
              .map((a) => `${a.member?.first_name ?? ""} ${a.member?.last_name ?? ""}`.trim())
              .filter(Boolean)
            if (!names.length) return "Unassigned"
            return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0]
          }
          setRecords((prev) => ({
            ...prev,
            "Diet & nutrition": plans.map((r) => [
              r.name,
              r.target_calories ? String(r.target_calories) : "—",
              r.target_protein_g ? `${r.target_protein_g} g` : "—",
              assignees(r.assignments),
              r.is_archived ? "Archived" : "Active",
            ]),
          }))
        } else if (active === "Invoices") {
          const rows = await api.listInvoices(orgId)
          setInvoices(rows)
          const statusOf = (r: InvoiceListRow) => {
            if (r.status === "void") return "Void"
            const paid = r.payments
              .filter((p) => p.status === "paid")
              .reduce((sum, p) => sum + p.amount_minor, 0)
            if (paid >= r.total_minor) return "Paid"
            return paid > 0 ? "Partial" : "Issued"
          }
          setRecords((prev) => ({
            ...prev,
            Invoices: rows.map((r) => [
              r.invoice_number,
              r.member
                ? `${r.member.first_name} ${r.member.last_name}`.trim()
                : "Member",
              formatDate(r.issued_on),
              r.due_on ? formatDate(r.due_on) : "—",
              formatMoney(r.total_minor, org.organization.currency),
              statusOf(r),
            ]),
          }))
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : `Could not load ${active}`)
      }
    }
    loadModule()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, org, members.length, moduleTick, enquiryList, reminders, roster, staffList.length])
  useEffect(() => {
    const main = mainRef.current
    if (!main) return

    const motion = gsap.matchMedia(main)
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      const heading = main.querySelector<HTMLElement>(
        ".page-heading:not([hidden])",
      )
      const statCards = gsap.utils.toArray<HTMLElement>(
        ".stats > .stat",
        main,
      )
      const sections = gsap.utils.toArray<HTMLElement>(
        ".panel, .directory, .attention, .integration-note",
        main,
      )
      // Only the first screenful staggers: 780 attendance rows at 35ms each
      // left the bottom of the list invisible for about 27 seconds.
      const rows = gsap.utils
        .toArray<HTMLElement>(".directory tbody tr", main)
        .slice(0, 12)
      const timeline = gsap.timeline({
        defaults: { ease: "power3.out" },
      })

      if (heading) {
        timeline.fromTo(
          heading,
          { autoAlpha: 0, y: 14 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.4,
            clearProps: "opacity,visibility,transform",
          },
          0,
        )
      }

      if (statCards.length) {
        timeline.fromTo(
          statCards,
          { autoAlpha: 0, y: 16, scale: 0.98 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.42,
            stagger: 0.07,
            clearProps: "opacity,visibility,transform",
          },
          0.08,
        )
      }

      if (sections.length) {
        timeline.fromTo(
          sections,
          { autoAlpha: 0, y: 16 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.08,
            clearProps: "opacity,visibility,transform",
          },
          statCards.length ? 0.2 : 0.1,
        )
      }

      if (rows.length) {
        timeline.fromTo(
          rows,
          { autoAlpha: 0, y: 8 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.28,
            stagger: 0.035,
            clearProps: "opacity,visibility,transform",
          },
          0.35,
        )
      }
    })

    return () => motion.revert()
  }, [active])
  const filtered = members.filter(
    (m) =>
      inTab(m, tab) &&
      (plan === "All plans" || m.plan === plan) &&
      (goalFilter === "All goals" ||
        (goalFilter === "No goal" ? !m.goal : m.goal === goalFilter)) &&
      (dietFilter === "All diets" || m.dietPreference === dietFilter) &&
      memberMatches(m, query),
  )
  const activeFilters = [plan !== "All plans", goalFilter !== "All goals", dietFilter !== "All diets"].filter(Boolean).length
  const PAGE_SIZE = 10
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paged = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )
  // Overview's one-line answer: the fact in today's data that needs a human.
  // Derived from the same stats the board prints, so the two never disagree.
  const summary = !stats
    ? "Loading today's figures."
    : stats.totalMembers === 0
      ? "No members yet. Add the first one and these figures start counting."
      : attentionSummary(attention) ??
        (stats.pendingPaymentsMinor > 0
          ? `${formatMoney(stats.pendingPaymentsMinor, org?.organization.currency)} in dues is still outstanding.`
          : "Nothing needs you today. Every membership is current and no dues are open.")
  const downloadCsv = (name: string, rows: string[][]) => {
    const url = URL.createObjectURL(
      new Blob(
        [
          rows
            .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(","))
            .join("\n"),
        ],
        { type: "text/csv" },
      ),
    )
    const link = document.createElement("a")
    link.href = url
    link.download = `twoplus-${name}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }
  const exportData = () => {
    const rows =
      active === "Members"
        ? [
            ["Name", "Email", "Phone", "Plan", "Status"],
            ...filtered.map((m) => [
              m.name,
              m.email,
              m.phone,
              m.plan,
              m.status,
            ]),
          ]
        : active === "Reports"
          ? [
              ["Month", "Collected", "Pending", "Expenses", "Visits", "Renewals", "New members"],
              ...reports.map((r) => [
                r.label,
                formatMoney(r.collectedMinor, org?.organization.currency),
                formatMoney(r.pendingMinor, org?.organization.currency),
                formatMoney(r.expensesMinor, org?.organization.currency),
                String(r.visits),
                String(r.renewals),
                String(r.newMembers),
              ]),
            ]
          : [
              modules[active]?.columns || ["Name"],
              ...(modules[active]?.rows || []),
              ...(records[active] || []),
            ]
    downloadCsv(active.toLowerCase(), rows)
    notify("CSV exported")
  }
  const exportDailyAttendance = () => {
    downloadCsv("attendance-by-day", [
      ["Date", "Check-ins"],
      ...dailyVisits.map(([day, count]) => [
        new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        String(count),
      ]),
    ])
    notify("CSV exported")
  }
  const module = modules[active]
  const moduleRows = [...(module?.rows ?? []), ...(records[active] || [])].filter((r) =>
    r.join(" ").toLowerCase().includes(query.toLowerCase()),
  )
  // Long lists (attendance holds up to 1,000 visits) render 100 rows until
  // asked; search still covers every row because it filters before the cap.
  const rowLimit = rowCap.active === active ? rowCap.n : 100
  // Mirrors the RLS write roles in 0001_init.sql so the UI explains a refusal
  // before the request fails. The database stays the real boundary.
  const writeRoles: Record<string, OrgRole[]> = {
    Overview: ["owner", "manager", "receptionist"],
    Members: ["owner", "manager", "receptionist"],
    Memberships: ["owner", "manager"],
    Attendance: ["owner", "manager", "receptionist", "trainer"],
    "Classes & PT": ["owner", "manager", "trainer"],
    Enquiries: ["owner", "manager", "receptionist"],
    "Follow-ups": ["owner", "manager", "receptionist"],
    Payments: ["owner", "manager", "receptionist", "finance"],
    // Mirrors 0006: invoice insert = owner/manager/finance/receptionist,
    // update (void) = owner/manager/finance.
    Invoices: ["owner", "manager", "finance", "receptionist"],
    "Trainers & staff": ["owner", "manager"],
    Expenses: ["owner", "manager", "finance"],
    // Mirrors 0001: branches are written by owner and manager.
    Branches: ["owner", "manager"],
    // Mirrors 0006: plan write = owner/manager/trainer, measurements = those
    // plus receptionist.
    Workouts: ["owner", "manager", "trainer"],
    "Diet & nutrition": ["owner", "manager", "trainer"],
    // Every role may file their own in-app reminder (migration 0004).
    Reminders: ["owner", "manager", "trainer", "receptionist", "finance"],
    "Access & roles": ["owner"],
  }
  const invitable = staffList.filter((s) => !s.user_id && s.employment_status === "active")
  const removable = roster.filter((r) => r.role !== "owner" && r.user_id !== session?.user.id)
  const canWrite = !!org && (writeRoles[active]?.includes(org.role) ?? false)
// Voiding an invoice is a money action reserved to owner/manager/finance by
// RLS (0006). Receptionist may raise invoices but the void button must not
// appear for them: RLS would silently reject the write.
const canVoidInvoice = !!org && ["owner", "manager", "finance"].includes(org.role)
const openBill = invoices.find((i) => i.invoice_number === billNumber)
// An invoice row opens its bill; every other row opens the plain details.
const openRow = (row: string[]) => {
  if (active === "Invoices") return setBillNumber(row[0])
  // Classes and leads repeat by name, so remember which row was clicked.
  const index = (records[active] || []).indexOf(row)
  if (active === "Classes & PT") setOpenClassId(classes[index]?.id ?? "")
  setOpenEnquiryId(rowIds[active]?.[index] ?? "")
  setModal(`Details: ${row[0]}`)
}
  const chooseImportFile = async (file: File) => {
    setImportFile(file.name)
    setModalError("")
    try {
      setImportRows(parseMemberCsv(await file.text()))
    } catch (err) {
      setImportRows([])
      setModalError(
        err instanceof Error ? err.message : "Could not read that CSV file.",
      )
    }
  }
  return (
    <div className={`app ${active === "Overview" ? "summary-view" : ""}`}>
      {isDemo() && (
        <div className="demo-banner" role="status">
          <span>
            <strong>Demo data</strong>
            <span className="demo-banner-note">
              {demoRole() === "coach" ? "Coach view" : "Owner view"} · nothing is saved
            </span>
          </span>
          <button
            type="button"
            className="demo-banner-exit"
            onClick={() => {
              exitDemo()
              window.location.assign("/login")
            }}
          >
            Exit demo
          </button>
        </div>
      )}
      <nav className="app-side-nav app-rail" aria-label="Main navigation">
        <a
          className="rail-brand"
          href={pathFor(DEFAULT_ITEM)}
          aria-label="TwoPlus overview"
          onClick={(e) => {
            e.preventDefault()
            go(DEFAULT_ITEM.label)
          }}
        >
          <img src="/favicon.svg" alt="" width={32} height={32} />
        </a>
        {/* Labels stay visible: icons alone made staff hover to learn the map. */}
        {navCategories.map((c) => (
          <a
            key={c.id}
            href={pathFor(c.items[0])}
            className="rail-item"
            aria-current={c.id === activeCat.id ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault()
              go(c.items[0].label)
            }}
          >
            <Icon name={c.icon} size={20} />
            <span>{c.label === "Communication" ? "Messages" : c.label}</span>
          </a>
        ))}
      </nav>
      {org && (
        <MobileTabBar
          categories={navCategories}
          active={active}
          isCoach={!!isCoach}
        />
      )}
      <header className="unified-header">
        <div className="uh-nav" role="navigation" aria-label={`${activeCat.label} sections`}>
          {(() => {
            // Overview lives in the left sidebar only; don't duplicate it here.
            const items = activeCat.items.filter((it) => it.id !== "overview");
            if (!items.length) return null;
            const index = Math.max(0, items.findIndex((it) => it.label === active));
            return (
              <SpotlightNavbar
                key={`${activeCat.id}:${active}`}
                items={items.map((it) => ({ label: it.label, href: pathFor(it) }))}
                onItemClick={(it) => go(it.label)}
                defaultActiveIndex={index}
              />
            );
          })()}
        </div>
        <div className="top-actions">
            <div className="bell-menu">
              <BellToggle
                label="Notifications"
                offLabel=""
                onLabel=""
                size="sm"
                radius={18}
                color="var(--text-2)"
                background="transparent"
                onColor="var(--text)"
                onBackground="transparent"
                badgeColor="var(--err)"
                count={unreadCount}
                waves={false}
                defaultPressed={unreadCount > 0}
                onChange={() => {
                  setAccountOpen(false)
                  setBellOpen((open) => !open)
                }}
              />
              {bellOpen && (
                <>
                  <div
                    className="account-backdrop"
                    onClick={() => setBellOpen(false)}
                  />
                  <div
                    id="reminders-panel"
                    className="account-panel bell-panel"
                    role="region"
                    aria-label="Reminders"
                  >
                    <div className="bell-head">
                      <strong>Reminders</strong>
                      <span>{unreadCount ? `${unreadCount} unread` : "All read"}</span>
                    </div>
                    {reminders.length ? (
                      <div className="bell-list">
                        {reminders.slice(0, 8).map((r) => (
                          <div
                            className={r.read_at ? "bell-item read" : "bell-item"}
                            key={r.id}
                          >
                            <strong>{r.title}</strong>
                            {r.body && <p>{r.body}</p>}
                            <div className="bell-meta">
                              <span>
                                {r.type.charAt(0).toUpperCase() + r.type.slice(1)} ·{" "}
                                {formatDate(r.created_at)}
                              </span>
                              {r.read_at ? (
                                <span>Read</span>
                              ) : (
                                <button onClick={() => markRead(r.id)}>
                                  Mark read
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="bell-empty">
                        No reminders yet. Reminders you create are in-app only;
                        nothing is sent by SMS, email or push.
                      </p>
                    )}
                    <button
                      className="bell-all"
                      onClick={() => {
                        setBellOpen(false)
                        go("Reminders")
                      }}
                    >
                      Open the reminders table
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className="account-menu">
              <button
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                className="account-trigger"
                onClick={() => {
                  setBellOpen(false)
                  setAccountOpen((open) => !open)
                }}
              >
                <Avatar name={accountName} small />
                <span className="account-name" title={accountName}>
                  {accountName}
                </span>
              </button>
              {accountOpen && (
                <>
                  <div
                    className="account-backdrop"
                    onClick={() => setAccountOpen(false)}
                  />
                  <div className="account-panel" role="menu">
                    <div className="account-panel-head">
                      <Avatar name={accountName} small />
                      <div>
                        <strong>{accountName}</strong>
                        <span className="account-role-text">{org?.role ?? "owner"}</span>
                      </div>
                    </div>
                    {platformRole === "super_admin" && (
                      <a
                        className="account-link"
                        role="menuitem"
                        href="/super-admin"
                        onClick={() => setAccountOpen(false)}
                      >
                        <Icon name="shield" size={14} />
                        Platform admin
                      </a>
                    )}
                    {!isCoach && (
                      <>
                        <button
                          role="menuitem"
                          onClick={() => {
                            setAccountOpen(false)
                            go("Settings")
                          }}
                        >
                          <Icon name="settings" size={15} />
                          Workspace settings
                        </button>
                        <button
                          role="menuitem"
                          onClick={() => {
                            setAccountOpen(false)
                            go("Access & roles")
                          }}
                        >
                          <Icon name="shield" size={15} />
                          Access & roles
                        </button>
                      </>
                    )}
                    <button
                      role="menuitem"
                      className="account-signout"
                      onClick={() => {
                        setAccountOpen(false)
                        void signOut()
                      }}
                    >
                      <Icon name="arrow" size={15} />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        <div className="main-shell">
        {org?.organization.status &&
          org.organization.status !== "active" &&
          org.organization.status !== "trial" && (
            <div className="workspace-locked" role="status">
              <Icon name="shield" size={15} />
              <div>
                <strong>
                  {org.organization.status === "suspended"
                    ? "This workspace is suspended"
                    : "This workspace is closed"}
                </strong>
                <span>
                  Your records are safe and remain viewable, but changes are
                  disabled. Contact TwoPlus support to restore access.
                </span>
              </div>
            </div>
          )}
        <main ref={mainRef}>
          {dbError && active !== "Members" && (
            <div className="workspace-locked" role="alert">
              <Icon name="shield" size={15} />
              <div>
                <strong>The workspace could not refresh</strong>
                <span>{dbError}</span>
              </div>
              <Button secondary onClick={() => reload()}>
                Retry
              </Button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {org?.organization.name ?? "Your gym"} <span>/</span> {branch}
              </div>
              <h1>{active === "Members" ? "Members" : active}</h1>
              <p>
                {active === "Overview" && summary
                  ? summary
                  : descriptions[active] ||
                    module?.sub ||
                    "One connected workspace for your gym."}
              </p>
            </div>
            <div className="heading-actions">
              {active === "Members" && canWrite && (
                <Button secondary onClick={() => setModal("Import members")}>
                  <Icon name="members" size={15} />
                  Import CSV
                </Button>
              )}
              {![
                "Member app",
                "Payroll",
                "Close day",
                "Settings",
                "Workspace manual",
              ].includes(active) && (
                <Button secondary onClick={exportData}>
                  <Icon name="arrow" size={15} />
                  Export
                </Button>
              )}
              {!isCoach &&
                !["Settings", "Reports", "Workspace manual", "Member app", "Payroll", "Close day"].includes(active) &&
                (active !== "Access & roles" || isOwner) && (
                <Button
                disabled={!canWrite}
                title={canWrite ? undefined : "Your role cannot add records here"}
                onClick={() => {
                  setPaymentMember("")
                  setModal(
                    active === "Members" || active === "Overview"
                      ? "Add member"
                      : active === "Memberships"
                        ? "Create plan"
                        : module?.action || "Add record",
                  )
                }}
              >
                <Icon name="plus" size={16} />
                {active === "Members" || active === "Overview"
                  ? "Add member"
                  : active === "Memberships"
                    ? "Create plan"
                    : module?.action || "Add record"}
                </Button>
              )}
            </div>
          </div>

          {active === "Workspace manual" && <Manual />}

          {active === "Invoices" && org && canAccess(org.role, active) && openBill && (
            <InvoiceBill
              key={openBill.id}
              invoice={openBill}
              organization={org.organization}
              canApply={canVoidInvoice}
              onSaved={() => setModuleTick((t) => t + 1)}
              onClose={() => setBillNumber("")}
              notify={notify}
            />
          )}

          {active === "Enquiries" && org && canAccess(org.role, active) && (
            <LeadFunnel enquiries={enquiryList} />
          )}

          {active === "Close day" && org && canAccess(org.role, active) && (
            <DayClose orgId={org.organization.id} currency={org.organization.currency} notify={notify} />
          )}

          {active === "Payroll" && org && canAccess(org.role, active) && (
            <Payroll
              orgId={org.organization.id}
              currency={org.organization.currency}
              notify={notify}
            />
          )}

          {active === "Overview" &&
            (isCoach ? (
              <CoachHome
                coachName={accountName}
                trainerId={myStaff?.id}
                members={members}
                classes={classes}
                bookings={classBookings}
                lastVisits={lastVisits}
                loading={loadingData}
                onOpenMember={(member) => {
                  const full = memberById(member.memberId)
                  if (full) setProfile(full)
                }}
                onMarkAttended={(booking) => void updateBooking(booking.id, "attended")}
                onWhatsApp={(member) => {
                  const full = memberById(member.memberId)
                  if (full) whatsAppMember(full, "absence")
                }}
                onAssignWorkout={(member) => {
                  const full = memberById(member.memberId)
                  if (!full) return
                  setProfile(full)
                  setAssignTarget(full.memberId ?? "")
                  setModal("Assign workout plan")
                }}
                onAssignDiet={(member) => {
                  const full = memberById(member.memberId)
                  if (!full) return
                  setProfile(full)
                  setAssignTarget(full.memberId ?? "")
                  setModal("Assign diet plan")
                }}
              />
            ) : (
              <SummaryBoard
                stats={stats}
                reports={reports}
                currency={org?.organization.currency ?? "INR"}
                members={members}
                enquiries={enquiryList}
                lastVisits={lastVisits}
                loading={loadingData}
                onAddMember={() => setModal("Add member")}
                onOpenMembers={(tab) => {
                  setTab(tab ?? "All members")
                  go("Members")
                }}
                onOpenPayments={() => {
                  setPendingTarget("")
                  go("Payments")
                }}
                onOpenExpenses={() => go("Expenses")}
                onOpenEnquiries={() => go("Enquiries")}
                onOpenReports={() => go("Reports")}
                onOpenAttendance={() => go("Attendance")}
                onAttention={handleAttention}
                onBulkReminders={() => startBulkReminders(attention)}
                setup={{
                  plans: allPlans.filter((p) => p.is_active).length,
                  coaches: staffList.filter((s) => s.job_role === "Trainer").length,
                  members: members.length,
                  onAddPlan: () => go("Memberships"),
                  onAddCoach: () => {
                    go("Trainers & staff")
                    setModal("Add employee")
                  },
                  onImport: () => setModal("Import members"),
                }}
              />
            ))}

          {active === "Members" && (
            <>
              <div className="members-stats">
              <Stats
                items={[
                  [
                    "Total members",
                    String(members.length),
                    "In your directory",
                  ],
                  [
                    "Active members",
                    String(members.filter((m) => m.status === "Active").length),
                    "Ready for their next workout",
                  ],
                  [
                    "Expiring soon",
                    String(
                      members.filter((m) => m.status === "Expiring soon")
                        .length,
                    ),
                    "Within the next 7 days",
                  ],
                  ["Members with dues", String(members.filter(m => m.due !== "₹0").length), "Pending payments"],
                ]}
              />
              </div>
              <section className="directory">
                <div className="directory-tabs-scroll">
                  <RubberSegment
                    className="directory-tabs"
                  items={MEMBER_TABS.filter((t) => !isCoach || t !== "With dues").map((t) => ({
                    value: t,
                    label: (
                      <>
                        {t}
                        <span className="segment-count">
                          {members.filter((m) => inTab(m, t)).length}
                        </span>
                      </>
                    ),
                  }))}
                  value={tab}
                  onChange={(t: string) => {
                    setTab(t);
                    setSelected([]);
                    setPage(1);
                  }}
                  size="md"
                  radius={999}
                  trackColor="transparent"
                  thumbColor="color-mix(in srgb, var(--card-solid) 62%, transparent)"
                  textColor="var(--text-3)"
                  activeTextColor="var(--text)"
                />
                </div>
                <div className="table-toolbar members-toolbar">
                  <div className="search-field">
                    <Icon name="search" size={17} />
                    <Input
                      aria-label="Search members"
                      type="search"
                      placeholder="Name or phone"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value)
                        setPage(1)
                      }}
                    />
                    <kbd>⌘ K</kbd>
                  </div>
                  <div className="filter-group">
                    <Select
                      aria-label="Filter membership plan"
                      value={plan}
                      onChange={(e) => {
                        setPlan(e.target.value)
                        setPage(1)
                      }}
                    >
                      <option>All plans</option>
                      {plans.map((p) => (
                        <option key={p.id}>{p.name}</option>
                      ))}
                    </Select>
                    <Select
                      aria-label="Filter goal"
                      value={goalFilter}
                      onChange={(e) => {
                        setGoalFilter(e.target.value)
                        setPage(1)
                      }}
                    >
                      <option>All goals</option>
                      <option>No goal</option>
                      {GOALS.map((goal) => (
                        <option key={goal.id} value={goal.id}>
                          {goal.label}
                        </option>
                      ))}
                    </Select>
                    <Select
                      aria-label="Filter diet"
                      value={dietFilter}
                      onChange={(e) => {
                        setDietFilter(e.target.value)
                        setPage(1)
                      }}
                    >
                      <option>All diets</option>
                      {DIET_PREFS.map((pref) => (
                        <option key={pref.id} value={pref.id}>
                          {pref.short}
                        </option>
                      ))}
                    </Select>
                    <Button
                      secondary
                      onClick={() => setModal("Member filters")}
                    >
                      <Icon name="settings" size={14} />
                      Filters{activeFilters ? ` (${activeFilters})` : ""}
                    </Button>
                  </div>
                </div>
                {selected.length > 0 && (
                  <div className="selection-bar">
                    {selected.length} selected
                    <Button
                      secondary
                      onClick={() =>
                        queueWhatsApp(
                          members
                            .filter((m) => selected.includes(m.memberId ?? ""))
                            .map((m) => ({ name: m.name, phone: m.phone, message: memberMessage(m) })),
                        )
                      }
                    >
                      Send reminder
                    </Button>
                    <Button
                      secondary
                      onClick={() => setModal("Freeze memberships")}
                    >
                      Freeze memberships
                    </Button>
                  </div>
                )}
                {!loadingData && !dbError && paged.length > 0 && (
                  <div className="grid-bar">
                    <label className="grid-select-all">
                      <input
                        type="checkbox"
                        checked={
                          paged.length > 0 &&
                          paged.every((m) => selected.includes(m.memberId ?? ""))
                        }
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? Array.from(
                                  new Set([...selected, ...paged.map((m) => m.memberId ?? "")]),
                                )
                              : selected.filter(
                                  (id) => !paged.some((m) => m.memberId === id),
                                ),
                          )
                        }
                      />
                      Select this page
                    </label>
                    <span className="grid-count">
                      {paged.length} member{paged.length === 1 ? "" : "s"}
                    </span>
                  </div>
                )}
                {loadingData ? (
                  <div className="member-grid" aria-busy="true">
                    {Array.from({ length: 8 }, (_, i) => (
                      <MemberCardSkeleton key={i} />
                    ))}
                  </div>
                ) : dbError ? (
                  <div className="empty member-grid-empty">
                    <p>{dbError}</p>
                    <Button secondary onClick={() => reload()}>
                      Retry
                    </Button>
                  </div>
                ) : !filtered.length ? (
                  <div className="empty member-grid-empty">
                    <span className="empty-mark" aria-hidden="true">
                      {members.length ? "∅" : "+"}
                    </span>
                    <p>
                      {members.length
                        ? "No members match your filters."
                        : "No members yet. Add your first member to get started."}
                    </p>
                    {members.length ? (
                      <Button
                        secondary
                        onClick={() => {
                          setQuery("")
                          setPlan("All plans")
                          setGoalFilter("All goals")
                          setDietFilter("All diets")
                          setTab("All members")
                        }}
                      >
                        Clear filters
                      </Button>
                    ) : (
                      <Button onClick={() => setModal("Add member")}>
                        Add your first member
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="member-grid">
                    {paged.map((m) => (
                      <MemberCard
                        key={m.memberId ?? m.email}
                        member={m}
                        showDues={!isCoach}
                        canManage={!isCoach}
                        selected={selected.includes(m.memberId ?? "")}
                        onSelect={() =>
                          setSelected((prev) =>
                            prev.includes(m.memberId ?? "")
                              ? prev.filter((id) => id !== m.memberId)
                              : [...prev, m.memberId ?? ""],
                          )
                        }
                        onOpen={() => setProfile(m)}
                        onCollect={() => collectFrom(m.memberId)}
                        onWhatsApp={() =>
                          window.open(waLink(m.phone, memberMessage(m)), "_blank", "noopener,noreferrer")
                        }
                        onEdit={() => {
                          setProfile(m)
                          setModal("Edit member")
                        }}
                        onArchive={() => {
                          setProfile(m)
                          setModal(
                            m.status === "Archived"
                              ? "Restore member"
                              : "Archive member",
                          )
                        }}
                      />
                    ))}
                  </div>
                )}
                <div className="table-footer">
                  <span>
                    Showing{" "}
                    <strong>
                      {filtered.length
                        ? (currentPage - 1) * PAGE_SIZE + 1
                        : 0}
                      –{Math.min(currentPage * PAGE_SIZE, filtered.length)}
                    </strong>{" "}
                    of <strong>{filtered.length}</strong> members
                  </span>
                  <div>
                    <span>{PAGE_SIZE} per page</span>
                    <Button
                      secondary
                      disabled={currentPage <= 1}
                      aria-label="Previous page"
                      onClick={() => setPage(currentPage - 1)}
                    >
                      ‹
                    </Button>
                    <Button secondary className="current-page" disabled>
                      {currentPage}
                    </Button>
                    <Button
                      secondary
                      disabled={currentPage >= pageCount}
                      aria-label="Next page"
                      onClick={() => setPage(currentPage + 1)}
                    >
                      ›
                    </Button>
                  </div>
                </div>
              </section>
              <div className="bottom-note">
                <Icon name="check" size={14} />
                <span>
                  A stronger community starts with knowing your members.
                </span>
                <button onClick={() => go("Member app")}>
                  Explore the member app <Icon name="arrow" size={13} />
                </button>
              </div>
            </>
          )}

          {active === "Reports" && (
            <>
            <section className="directory">
              <div className="module-table-heading">
                <div>
                  <Title>Monthly performance</Title>
                  <p>
                    Last {reports.length} months, from payments, expenses,
                    attendance and new joiners.
                  </p>
                </div>
                <Badge>{reports.some((r) => r.visits + r.collectedMinor) ? "Saved" : "No data"}</Badge>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Collected</th>
                      <th>Pending</th>
                      <th>Expenses</th>
                      <th>Visits</th>
                      <th>Renewals</th>
                      <th>New members</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.map((r) => (
                      <tr key={r.month}>
                        <td data-label="Month">{r.label}</td>
                        <td data-label="Collected">{formatMoney(r.collectedMinor, org?.organization.currency)}</td>
                        <td data-label="Pending">{formatMoney(r.pendingMinor, org?.organization.currency)}</td>
                        <td data-label="Expenses">{formatMoney(r.expensesMinor, org?.organization.currency)}</td>
                        <td data-label="Visits">{r.visits}</td>
                        <td data-label="Renewals">{r.renewals}</td>
                        <td data-label="New members">{r.newMembers}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {reports.length === 0 && (
                  <div className="empty">
                    No payments, expenses, attendance or joins recorded yet.
                  </div>
                )}
              </div>
              <div className="table-footer">
                <span>All records · {branch}</span>
                <span>Counts every payment, expense and check-in on record</span>
              </div>
            </section>

            <section className="directory">
              <div className="module-table-heading">
                <div>
                  <Title>Attendance by day</Title>
                  <p>
                    Check-ins in the last 60 days, newest day first. Use this to
                    spot the quiet days before they cost a renewal.
                  </p>
                </div>
                <Button
                  secondary
                  disabled={!dailyVisits.length}
                  onClick={exportDailyAttendance}
                >
                  <Icon name="arrow" size={15} />
                  Export day CSV
                </Button>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Check-ins</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyVisits.map(([day, count]) => (
                      <tr key={day}>
                        <td data-label="Day">
                          {new Date(`${day}T00:00:00`).toLocaleDateString(
                            "en-IN",
                            {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            },
                          )}
                        </td>
                        <td data-label="Check-ins">{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!dailyVisits.length && (
                  <div className="empty">
                    No check-ins in the last 60 days. Check someone in from
                    Attendance and the daily pattern appears here.
                  </div>
                )}
              </div>
              <div className="table-footer">
                <span>{dailyVisits.length} days with visits</span>
                <span>
                  {dailyVisits.reduce((total, [, count]) => total + count, 0)}{" "}
                  check-ins
                </span>
              </div>
            </section>
            </>
          )}

          {active === "Memberships" && <section className="panel">{allPlans.length ? allPlans.map((p) => <div className="summary-line" key={p.id}><strong>{p.name}</strong><span>{p.duration_days} days · {formatMoney(p.price_minor, org?.organization.currency)}{p.is_active ? "" : " · Archived"}</span><Button secondary disabled={!canWrite} title={canWrite ? undefined : "Your role cannot edit plans"} onClick={() => { setEditPlan(p); setModal("Edit plan") }}>Edit</Button></div>) : <div className="workspace-empty"><Icon name="calendar" size={32} /><Title>No membership plans yet</Title><p>Create your first plan to get started.</p><Button onClick={() => setModal("Create plan")}>Create plan</Button></div>}</section>}

          {active === "Trainers & staff" && canWrite && invites.length > 0 && (
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <Title>Waiting to join</Title>
                  <p className="muted">
                    Nothing is emailed. Send each person their message; they sign
                    up with the email shown.
                  </p>
                </div>
              </div>
              {invites.map((invite) => {
                const person = staffList.find((s) => s.id === invite.staff_id)
                const expired = new Date(invite.expires_at) <= new Date()
                return (
                  <div className="summary-line" key={invite.id}>
                    <strong>{person?.name ?? "Employee"}</strong>
                    <span>
                      {invite.email} · {invite.role} ·{" "}
                      {expired ? "expired" : `until ${formatDate(invite.expires_at)}`}
                    </span>
                    {!expired && person && (
                      <a
                        className="btn secondary"
                        target="_blank"
                        rel="noreferrer"
                        href={waLink(
                          person.phone,
                          `Hi ${person.name.split(" ")[0]}, ${org?.organization.name ?? "our gym"} has invited you to its TwoPlus workspace. Open ${window.location.origin}/join and create your account with ${invite.email}.`,
                        )}
                      >
                        Send on WhatsApp
                      </a>
                    )}
                    {(isOwner || invite.role !== "manager") && (
                      <Button
                        secondary
                        onClick={async () => {
                          try {
                            await api.revokeStaffInvite(invite.id)
                            notify("Invite cancelled")
                          } catch (err) {
                            notify(err instanceof Error ? err.message : "Could not cancel the invite")
                          }
                          setModuleTick((t) => t + 1)
                        }}
                      >
                        Cancel invite
                      </Button>
                    )}
                  </div>
                )
              })}
            </section>
          )}

          {module && active !== "Reports" && (
            <>
              {["Payments", "Reminders", "Access & roles"].includes(active) && (
                <div className="integration-note" data-module={active}>
                  <Icon name="settings" size={15} />
                  {active === "Payments"
                    ? "Payments are saved to your workspace. Online gateway collection is not connected — record only payments you have actually received."
                    : active === "Reminders"
                      ? "Reminders are in-app notifications, visible to whoever they are assigned to. Nothing is sent by SMS, email or push."
                      : "Roles are enforced by the database. Changing a role takes effect for that person on their next sign-in."}
                </div>
              )}
              {active === "Attendance" && !!records.Attendance && <HereNow people={openCheckins.filter((c) => c.today)} />}
              <section className="directory">
                <div className="module-table-heading">
                  <div>
                    <Title>
                      {`${active} directory`}
                    </Title>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {active === "Attendance" && (
                      <Button
                        secondary
                        disabled={!openCheckins.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot change attendance"
                            : openCheckins.length
                              ? undefined
                              : "No member is currently checked in"
                        }
                        onClick={() => setModal("Check out member")}
                      >
                        Check out
                      </Button>
                    )}
                    {active === "Enquiries" && (
                      <Button
                        secondary
                        disabled={!enquiryList.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot update enquiries"
                            : enquiryList.length
                              ? undefined
                              : "No enquiries to update"
                        }
                        onClick={() => {
                          setLeadStatus("contacted")
                          setModal("Update enquiry")
                        }}
                      >
                        Update status
                      </Button>
                    )}
                    {active === "Enquiries" && (
                      <Button
                        secondary
                        disabled={!convertible.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot convert enquiries"
                            : convertible.length
                              ? undefined
                              : "No open enquiry to convert"
                        }
                        onClick={() => setModal("Convert enquiry")}
                      >
                        Convert to member
                      </Button>
                    )}
                    {active === "Trainers & staff" && (
                      <Button
                        secondary
                        disabled={!staffList.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot edit staff"
                            : staffList.length
                              ? undefined
                              : "No staff records to edit"
                        }
                        onClick={() => setModal("Edit employee")}
                      >
                        Edit employee
                      </Button>
                    )}
                    {active === "Trainers & staff" && (
                      <Button
                        secondary
                        disabled={!invitable.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot invite staff"
                            : invitable.length
                              ? undefined
                              : "Every active employee already has a login. Add an employee first."
                        }
                        onClick={() => {
                          setInviteStaffId("")
                          setModal("Invite to app")
                        }}
                      >
                        Invite to app
                      </Button>
                    )}
                    {active === "Access & roles" && isOwner && (
                      <Button
                        secondary
                        disabled={!removable.length}
                        title={removable.length ? undefined : "Nobody else has access yet"}
                        onClick={() => setModal("Remove access")}
                      >
                        Remove access
                      </Button>
                    )}
                    {active === "Payments" && (
                      <Button
                        secondary
                        disabled={!pendingPayments.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot settle payments"
                            : pendingPayments.length
                              ? undefined
                              : "No pending payments to settle"
                        }
                        onClick={() => setModal("Settle payment")}
                      >
                        Settle payment
                      </Button>
                    )}
                    {active === "Payments" && canVoidInvoice && (
                      <Button
                        secondary
                        onClick={async () => {
                          try {
                            if (!org) return
                            setRefundable(await api.listPayments(org.organization.id, { status: "paid", limit: 50 }))
                            setModal("Refund payment")
                          } catch (e) {
                            notify(e instanceof Error ? e.message : "Could not load payments")
                          }
                        }}
                      >
                        Refund payment
                      </Button>
                    )}
                    {active === "Invoices" && canVoidInvoice && (
                      <Button
                        secondary
                        disabled={!invoices.length}
                        title={
                          invoices.length
                            ? undefined
                            : "Raise an invoice first"
                        }
                        onClick={() => setModal("Void invoice")}
                      >
                        Void invoice
                      </Button>
                    )}
                    {active === "Workouts" && (
                      <Button
                        secondary
                        disabled={!workoutPlans.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot assign workout plans"
                            : workoutPlans.length
                              ? undefined
                              : "Create a workout plan first"
                        }
                        onClick={() => setModal("Assign workout plan")}
                      >
                        Assign to member
                      </Button>
                    )}
                    {active === "Diet & nutrition" && (
                      <Button
                        secondary
                        disabled={!dietPlans.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot assign diet plans"
                            : dietPlans.length
                              ? undefined
                              : "Create a diet plan first"
                        }
                        onClick={() => setModal("Assign diet plan")}
                      >
                        Assign to member
                      </Button>
                    )}
                    {active === "Classes & PT" && (
                      <Button
                        secondary
                        disabled={!classes.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot manage class bookings"
                            : classes.length
                              ? undefined
                              : "Schedule a class first"
                        }
                        onClick={() => setModal("Book member")}
                      >
                        Book member
                      </Button>
                    )}
                    {active === "Workouts" && (
                      <Button
                        secondary
                        disabled={!workoutPlans.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot edit workout plans"
                            : workoutPlans.length
                              ? undefined
                              : "Create a workout plan first"
                        }
                        onClick={() => setModal("Add exercise")}
                      >
                        Add exercise
                      </Button>
                    )}
                    {active === "Diet & nutrition" && (
                      <Button
                        secondary
                        disabled={!dietPlans.length || !canWrite}
                        title={
                          !canWrite
                            ? "Your role cannot edit diet plans"
                            : dietPlans.length
                              ? undefined
                              : "Create a diet plan first"
                        }
                        onClick={() => setModal("Add meal")}
                      >
                        Add meal
                      </Button>
                    )}
                  </div>
                </div>
                <div className="table-toolbar">
                  <div className="search-field">
                    <Icon name="search" size={16} />
                    <Input
                      placeholder={`Search ${active.toLowerCase()}...`}
                      aria-label={`Search ${active}`}
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value)
                        setPage(1)
                      }}
                    />
                  </div>
                  <span className="muted">
                    {["Payments", "Attendance"].includes(active) &&
                    (records[active] || []).length === LATEST
                      ? `Latest ${LATEST} records`
                      : `${[...module.rows, ...(records[active] || [])].length} records`}
                    {active === "Payments" && (
                      <strong className="list-total">
                        {formatMoney(
                          paymentRows
                            .filter(
                              (p, i) =>
                                p.status === "paid" &&
                                (records.Payments?.[i] ?? []).join(" ").toLowerCase().includes(query.toLowerCase()),
                            )
                            .reduce((sum, p) => sum + p.amount_minor, 0),
                          org?.organization.currency,
                        )}{" "}
                        received{query ? " in this search" : ""}
                      </strong>
                    )}
                  </span>
                </div>
                <div className="table-scroll" data-module={active}>
                  <table>
                    <thead>
                      <tr>
                        {module.columns.map((c) => (
                          <th key={c}>{c}</th>
                        ))}
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {moduleRows
                        .slice(0, rowLimit)
                        .map((r, i) => (
                          <tr key={i}>
                            {r.map((c, j) => (
                              <td key={j} data-label={module.columns[j]}>
                                {j === 0 ? (
                                  <button
                                    className="table-name"
                                    onClick={() => openRow(r)}
                                  >
                                    {c}
                                  </button>
                                ) : j === r.length - 1 &&
                                  ["Status", "Format"].includes(
                                    module.columns[j],
                                  ) ? (
                                  <Badge>{c}</Badge>
                                ) : (
                                  c
                                )}
                              </td>
                            ))}
                            <td data-label="Actions">
                              <button
                                className="row-more"
                                aria-label={`View ${r[0]}`}
                                onClick={() => openRow(r)}
                              >
                                ···
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                  {moduleRows.length > rowLimit && (
                    <div className="empty">
                      Showing {rowLimit} of {moduleRows.length}.{" "}
                      <Button secondary onClick={() => setRowCap({ active, n: moduleRows.length })}>
                        Show all {moduleRows.length}
                      </Button>
                    </div>
                  )}
                  {!(records[active] || []).length && (
                    <div className="empty">
                      {active === "Classes & PT" && org?.role === "trainer"
                        ? myStaff
                          ? "No classes are assigned to you yet."
                          : "Your login is not linked to an employee record, so no schedule can be shown. Ask the owner to link it under Trainers & staff."
                        : "No records yet. Use the add button to create your first entry."}
                    </div>
                  )}
                </div>
                <div className="table-footer">
                  <span>All records · {branch}</span>
                </div>
              </section>
            </>
          )}

          {active === "Member app" && (
            <>
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <Title>Share the member app</Title>
                    <p className="muted">
                      Members see their own membership, payments, workouts, diet
                      and classes. Send the link or let them scan the code. They
                      sign up with the email saved on their member record.
                    </p>
                  </div>
                </div>
                <ShareSheet
                  url={typeof window !== "undefined" ? `${window.location.origin}/login` : ""}
                  title="TwoPlus sign-in"
                />
              </section>
            </>
          )}

          {active === "Settings" && (
            <>
                            <section className="panel">
                <div className="panel-heading">
                  <div>
                    <Title>Appearance</Title>
                    <p className="muted">
                      Light or dark, saved for the whole gym. Only the owner can change it.
                    </p>
                  </div>
                  {org && (
                    <Badge>{org.role === "owner" ? "Owner" : "View only"}</Badge>
                  )}
                </div>

                <div className="theme-actions">
                  {(["light", "dark"] as ThemeMode[]).map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      disabled={!isOwner}
                      title={
                        isOwner
                          ? undefined
                          : "Only the workspace owner can change the appearance"
                      }
                      secondary={theme.mode !== mode}
                      aria-pressed={theme.mode === mode}
                      onClick={() => {
                        updateTheme({ mode })
                        saveTheme({ ...theme, mode })
                      }}
                    >
                      <Icon name={mode === "dark" ? "sparkles" : "dashboard"} size={15} />
                      {mode === "dark" ? "Dark mode" : "Light mode"}
                    </Button>
                  ))}
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <Title>Remove this workspace</Title>
                    <p className="muted">
                      {org?.organization.name ?? "This workspace"} and every
                      member, payment, invoice, class and attendance record in
                      it. There is no undo and no export once it is gone.
                    </p>
                  </div>
                  <Badge>{isOwner ? "Owner only" : "View only"}</Badge>
                </div>
                {isOwner ? (
                  <SlideCommit
                    label={
                      removingWorkspace
                        ? "Removing workspace…"
                        : "Slide to remove this workspace"
                    }
                    doneLabel="Workspace removed"
                    errorLabel="That did not work"
                    disabled={removingWorkspace}
                    height={46}
                    radius={999}
                    trackColor="color-mix(in srgb, var(--err) 16%, transparent)"
                    handleColor="var(--err)"
                    successColor="var(--err)"
                    onConfirm={async () => {
                      if (!org) throw new Error("No workspace is loaded");
                      setRemovingWorkspace(true)
                      try {
                        await api.removeWorkspace(org.organization.id)
                      } finally {
                        setRemovingWorkspace(false)
                      }
                    }}
                    onDone={() => {
                      signOut()
                    }}
                    onError={(reason) => {
                      notify(
                        reason instanceof Error
                          ? reason.message
                          : "Could not remove the workspace",
                      )
                    }}
                  />
                ) : (
                  <p className="muted">
                    Only the workspace owner can remove it.
                  </p>
                )}
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <Title>Gym details</Title>
                    <p className="muted">
                      The name, phone, address and logo members see. Edit these
                      whenever the gym changes; nothing is locked to setup.
                    </p>
                  </div>
                  <Badge>{isOwner ? "Owner" : "View only"}</Badge>
                </div>
                <form
                  className="settings-form"
                  onSubmit={async (event) => {
                    event.preventDefault()
                    if (!org) return
                    const data = new FormData(event.currentTarget)
                    setSettingsBusy(true)
                    try {
                      await api.updateOrganization(org.organization.id, {
                        name: String(data.get("name") || "").trim(),
                        phone: String(data.get("phone") || "").trim() || null,
                        address: String(data.get("address") || "").trim() || null,
                        logo_url: String(data.get("logo_url") || "").trim() || null,
                      })
                      await reloadOrg()
                      notify("Gym details saved")
                    } catch (err) {
                      notify(
                        err instanceof Error ? err.message : "Could not save the gym details",
                      )
                    } finally {
                      setSettingsBusy(false)
                    }
                  }}
                >
                  <fieldset disabled={!isOwner || settingsBusy}>
                    <div className="form-row">
                      <label>
                        Gym name
                        <Input name="name" required defaultValue={org?.organization.name ?? ""} />
                      </label>
                      <label>
                        Phone
                        <Input name="phone" type="tel" defaultValue={org?.organization.phone ?? ""} placeholder="+91" />
                      </label>
                    </div>
                    <label>
                      Address
                      <textarea name="address" defaultValue={org?.organization.address ?? ""} rows={2} />
                    </label>
                    <label>
                      Logo URL
                      <span className="settings-logo-row">
                        {org?.organization.logo_url && (
                          <img
                            className="settings-logo"
                            src={org.organization.logo_url}
                            alt="Gym logo preview"
                          />
                        )}
                        <Input
                          name="logo_url"
                          type="url"
                          defaultValue={org?.organization.logo_url ?? ""}
                          placeholder="https://"
                        />
                      </span>
                    </label>
                    <div className="settings-actions">
                      <Button type="submit" disabled={!isOwner || settingsBusy}>
                        {settingsBusy ? "Saving…" : "Save gym details"}
                      </Button>
                      <Button secondary type="button" onClick={() => go("Memberships")}>
                        Plans &amp; prices
                      </Button>
                      <span className="muted">
                        {org?.organization.currency ?? "INR"} · prices are edited with each plan
                      </span>
                    </div>
                  </fieldset>
                </form>
              </section>

              {org && (
                <GstSettings
                  organization={org.organization}
                  isOwner={isOwner}
                  onSaved={reloadOrg}
                  notify={notify}
                />
              )}

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <Title>Published contact</Title>
                    <p className="muted">
                      Saved on the workspace and used by the call, map and
                      sign-in actions.
                    </p>
                  </div>
                </div>
                <div className="workspace-contact">
                  <div>
                    <span className="muted">Name</span>
                    <strong>{org?.organization.name ?? "—"}</strong>
                  </div>
                  <div>
                    <span className="muted">Phone</span>
                    <strong>{org?.organization.phone || "Not set"}</strong>
                  </div>
                  <div>
                    <span className="muted">Address</span>
                    <strong>{org?.organization.address || "Not set"}</strong>
                  </div>
                  <div>
                    <span className="muted">Currency</span>
                    <strong>{org?.organization.currency ?? "—"}</strong>
                  </div>
                </div>
                <div className="workspace-contact-actions">
                  {/* Real destinations only: the phone and address the owner
                      saved, and the sign-in link the workspace shares. */}
                  <SocialFlipButton
                    items={[
                      ...(org?.organization.phone
                        ? [
                            {
                              letter: "C",
                              icon: <Icon name="mobile" size={16} />,
                              label: "Call",
                              href: `tel:${org.organization.phone.replace(/[^\d+]/g, "")}`,
                            },
                          ]
                        : []),
                      ...(org?.organization.address
                        ? [
                            {
                              letter: "M",
                              icon: <Icon name="building" size={16} />,
                              label: "Map",
                              href: `https://maps.google.com/?q=${encodeURIComponent(org.organization.address)}`,
                            },
                          ]
                        : []),
                      {
                        letter: "S",
                        icon: <Icon name="arrow" size={16} />,
                        label: "Sign-in link",
                        href:
                          typeof window !== "undefined"
                            ? `${window.location.origin}/login`
                            : "#",
                      },
                    ]}
                  />
                </div>
              </section>
            </>
          )}

          <footer className="page-footer">
            <span>TwoPlus · A little less admin. A lot more progress.</span>
            <button onClick={() => go("Workspace manual")}>Need a hand?</button>
          </footer>
        </main>
      </div>
      {profile && (
        <div className="modal-overlay" onMouseDown={() => setProfile(null)}>
          <section
            className="profile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Member details"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="drawer-top">
              <span>MEMBER PROFILE</span>
              <Button
                secondary
                aria-label="Close member profile"
                onClick={() => setProfile(null)}
              >
                <Icon name="close" size={17} />
              </Button>
            </div>
            <div className="profile-hero">
              <Avatar name={profile.name} />
              <h2>{profile.name}</h2>
              <p>{profile.email}</p>
              <Badge>{profile.status}</Badge>
            </div>
            <div className="profile-details">
              <Title>Personal details</Title>
              {[
                ["Phone number", profile.phone],
                ["Age", profile.age ? `${profile.age} years` : "—"],
                ["Member since", profile.joined],
                ["Assigned trainer", profile.trainer],
              ].map(([k, v]) => (
                <div className="detail-line" key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
              <Title>Goal</Title>
              <div className="detail-line">
                <span>Goal</span>
                <strong>{profileGoal ?? "Not set"}</strong>
              </div>
              <div className="detail-line">
                <span>Diet</span>
                <strong>{dietPrefLabel(profile.dietPreference) || "Not set"}</strong>
              </div>
              {profileSafety?.band && (
                <div className="detail-line">
                  <span>Age band</span>
                  <strong>
                    {AGE_BANDS.find((band) => band.id === profileSafety.band)?.label}
                  </strong>
                </div>
              )}
              <div className="profile-actions">
                <Button secondary onClick={() => setModal("Goal & safety")}>
                  Edit goal &amp; safety
                </Button>
                {canManagePlans && profile.goal && (
                  <Button onClick={applyGoalPreset} disabled={modalBusy}>
                    Apply preset plan
                  </Button>
                )}
              </div>
              {presetReport.length > 0 && (
                <div className="goal-report">
                  <strong>Preset applied. What changed:</strong>
                  <ul>
                    {presetReport.map((change) => (
                      <li key={change}>{change}</li>
                    ))}
                  </ul>
                </div>
              )}
              {profileSafety && !readsHealth && (
                <p className="muted">
                  Health and safety details are visible to the owner, managers and
                  trainers only.
                </p>
              )}
              {profileSafety && readsHealth && (
                <>
                  <Title>Safety</Title>
                  <div className="detail-line">
                    <span>Health flags</span>
                    <strong>
                      {HEALTH_FLAGS.filter((flag) =>
                        profileSafety.flags.includes(flag.id),
                      )
                        .map((flag) => flag.label)
                        .join(", ") || "None"}
                    </strong>
                  </div>
                  <div className="detail-line">
                    <span>What to avoid</span>
                    <strong>{profileSafety.avoid.join(", ") || "Nothing specific"}</strong>
                  </div>
                  {profileSafety.swaps.length > 0 && (
                    <div className="safety-block">
                      <span>Safer swaps</span>
                      <ul className="safety-list">
                        {profileSafety.swaps.map((swap) => (
                          <li key={swap.from}>
                            {swap.from} → {swap.to}
                            <span className="muted"> {swap.reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {profileSafety.intensityCaps.length > 0 && (
                    <div className="safety-block">
                      <span>Intensity</span>
                      <ul className="safety-list">
                        {profileSafety.intensityCaps.map((cap) => (
                          <li key={cap}>{cap}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {profileSafety.mustDo.length > 0 && (
                    <div className="safety-block">
                      <span>Must do</span>
                      <ul className="safety-list">
                        {profileSafety.mustDo.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {profileSafety.doctorClearance && (
                    <div className="safety-block">
                      <Badge>Doctor clearance recommended</Badge>
                      <p className="muted">
                        {profile.clearanceDate
                          ? `Recorded ${formatDate(profile.clearanceDate)}.`
                          : "Not recorded yet."}
                      </p>
                      <Button
                        secondary
                        onClick={() => setModal("Goal & safety")}
                      >
                        Record clearance
                      </Button>
                    </div>
                  )}
                  <p className="muted">
                    General fitness guidance, not medical advice.
                  </p>
                </>
              )}
              <Title>{isCoach ? "Membership" : "Membership & payments"}</Title>
              {[
                ["Current plan", profile.plan],
                ["Valid until", profile.expires],
                ...(isCoach ? [] : [["Outstanding balance", profile.due]]),
              ].map(([k, v]) => (
                <div className="detail-line" key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
              {isCoach && (
                <>
                  <Title>Training plans</Title>
                  {[
                    ["Workout", assignedWorkout?.name],
                    ["Diet", assignedDiet?.name],
                  ].map(([k, v]) => (
                    <div className="detail-line" key={k}>
                      <span>{k}</span>
                      <strong>{v ?? "Not assigned yet"}</strong>
                    </div>
                  ))}
                  <div className="profile-actions">
                    <Button
                      onClick={() => {
                        setAssignTarget(profile.memberId ?? "")
                        setModal("Assign workout plan")
                      }}
                    >
                      Assign workout
                    </Button>
                    <Button
                      secondary
                      onClick={() => {
                        setAssignTarget(profile.memberId ?? "")
                        setModal("Assign diet plan")
                      }}
                    >
                      Assign diet
                    </Button>
                    <Button secondary onClick={() => whatsAppMember(profile, "absence")}>
                      WhatsApp
                    </Button>
                  </div>
                </>
              )}
              {!isCoach && (
                <>
              <Title>Outstanding payments</Title>
              {[
                ...pendingPayments.filter((p) => p.member_id === profile.memberId),
              ].length ? (
                pendingPayments
                  .filter((p) => p.member_id === profile.memberId)
                  .map((p) => (
                    <div className="detail-line" key={p.id}>
                      <span>
                        {formatMoney(p.amount_minor, p.currency)} ·{" "}
                        {formatDate(p.paid_on)}
                      </span>
                      <Button
                        secondary
                        onClick={() => {
                          setPendingTarget(p.id)
                          setModal("Settle payment")
                        }}
                      >
                        Settle
                      </Button>
                    </div>
                  ))
              ) : (
                <p className="muted">Nothing outstanding for this member.</p>
              )}
              <Title>Membership history</Title>
              {profileMemberships.length ? (
                profileMemberships.map((m) => (
                  <div className="detail-line" key={m.id}>
                    <span>
                      {m.plan_name}
                      <br />
                      {formatDate(m.start_date)} – {formatDate(m.end_date)}
                    </span>
                    <Badge>{m.status}</Badge>
                  </div>
                ))
              ) : (
                <p className="muted">No membership has been issued yet.</p>
              )}
              <Title>Renewals</Title>
              {profileRenewals.length ? (
                profileRenewals.map((r) => (
                  <div className="detail-line" key={r.id}>
                    <span>
                      {formatDate(r.previous_end_date)} → {formatDate(r.new_end_date)}
                      <br />
                      +{r.extended_days} days
                      {r.amount_minor
                        ? ` · ${formatMoney(r.amount_minor, org?.organization.currency)}`
                        : ""}
                      {r.note ? ` · ${r.note}` : ""}
                    </span>
                    <Badge>{formatDate(r.created_at)}</Badge>
                  </div>
                ))
              ) : (
                <p className="muted">This member has never renewed.</p>
              )}
              <Title>Payment history</Title>
              {profilePayments.length ? (
                profilePayments.map((p) => (
                  <div className="detail-line" key={p.id}>
                    <span>
                      {formatMoney(p.amount_minor, p.currency)} · {p.method}
                      <br />
                      {formatDate(p.paid_on)}
                    </span>
                    <Badge>{p.status}</Badge>
                  </div>
                ))
              ) : (
                <p className="muted">No payment has been recorded for this member.</p>
              )}
                </>
              )}
              {!isCoach && (
              <div className="profile-actions">
                <Button
                  disabled={!profile.membershipId}
                  title={
                    profile.membershipId
                      ? undefined
                      : "This member has no membership to renew"
                  }
                  onClick={() => setModal("Renew membership")}
                >
                  Renew membership
                </Button>
                <Button secondary onClick={() => setModal("Edit member")}>
                  Edit details
                </Button>
                <Button
                  secondary
                  onClick={() =>
                    queueWhatsApp([
                      { name: profile.name, phone: profile.phone, message: memberMessage(profile) },
                    ])
                  }
                >
                  Send reminder
                </Button>
                <Button
                  secondary
                  onClick={() =>
                    setModal(
                      profile.status === "Archived"
                        ? "Restore member"
                        : "Archive member",
                    )
                  }
                >
                  {profile.status === "Archived"
                    ? "Restore member"
                    : "Archive member"}
                </Button>
              </div>
              )}
              <Title>Body measurements</Title>
              {profileMeasurements.length ? (
                profileMeasurements.map((m) => (
                  <div className="detail-line" key={m.id}>
                    <span>{formatDate(m.measured_on)}</span>
                    <strong>
                      {[
                        m.weight_kg ? `${m.weight_kg} kg` : null,
                        m.body_fat_pct ? `${m.body_fat_pct}% fat` : null,
                        m.waist_cm ? `${m.waist_cm} cm waist` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </strong>
                  </div>
                ))
              ) : (
                <p className="muted">No measurements recorded yet.</p>
              )}
              <Button
                secondary
                onClick={() => setModal("Record measurement")}
              >
                Record measurement
              </Button>
              {/* Notes are staff-only (RLS in 0023: owner, manager, trainer). */}
              {(org?.role === "owner" || org?.role === "manager" || isCoach) && (
                <>
                  <Title>Internal notes</Title>
                  <p className="muted">
                    Staff only. Members never see these.
                  </p>
                  {profileNotes.length ? (
                    profileNotes.map((n) => (
                      <div className="detail-line" key={n.id}>
                        <span>{formatDate(n.created_at)}</span>
                        <strong>{n.body}</strong>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No internal notes yet.</p>
                  )}
                  <Button secondary onClick={() => setModal("Add note")}>
                    Add internal note
                  </Button>
                </>
              )}
              <Title>Attendance history</Title>
              {profileVisits.length ? (
                profileVisits.map((v) => (
                  <div className="detail-line" key={v.id}>
                    <span>{formatDate(v.check_in)}</span>
                    <strong>
                      {new Date(v.check_in).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {leftUnrecorded(v)
                        ? " · not checked out"
                        : v.check_out
                        ? ` – ${new Date(v.check_out).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`
                        : " · still in"}
                    </strong>
                  </div>
                ))
              ) : (
                <p className="muted">No attendance recorded for this member.</p>
              )}
              {!isCoach && (
              <Button
                secondary
                onClick={async () => {
                  if (!profile?.membershipId) return
                  try {
                    if (profile.status === "Frozen") {
                      await api.resumeMembership(profile.membershipId)
                      notify("Membership unfrozen")
                    } else {
                      await api.freezeMembership(profile.membershipId)
                      notify("Membership frozen")
                    }
                    reload()
                  } catch (err) {
                    notify(
                      err instanceof Error ? err.message : "Could not update membership",
                    )
                  }
                }}
              >
                {profile.status === "Frozen" ? "Unfreeze" : "Freeze"} membership
              </Button>
              )}
            </div>
          </section>
        </div>
      )}
      {modal && (
        <div
          className="modal-overlay modal-front"
          onMouseDown={() => setModal("")}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={modal}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <Title>{modal}</Title>
                <p>
                  {modal.startsWith("Details:")
                    ? "Record details"
                    : modal === "Import members"
                      ? "Nothing is saved until you press Import. Existing phone numbers and member codes are skipped."
                      : modal === "Member filters"
                        ? "Changes stay in this session. Reloading clears them."
                        : "Saved securely to your gym workspace."}
                </p>
              </div>
              <Button
                secondary
                aria-label="Close dialog"
                onClick={() => setModal("")}
              >
                <Icon name="close" size={16} />
              </Button>
            </div>
            {modal === "Member filters" ? (
              <div className="modal-body">
                <label>
                  Membership plan
                  <Select
                    value={plan}
                    onChange={(e) => setPlan(e.target.value)}
                  >
                    <option>All plans</option>
                    {(records.Memberships || []).map((r, i) => <option key={i}>{r[0]}</option>)}
                  </Select>
                </label>
                <label>
                  Status
                  <Select value={tab} onChange={(e) => setTab(e.target.value)}>
                    {MEMBER_TABS.filter((s) => !isCoach || s !== "With dues").map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </Select>
                </label>
                <label>
                  Goal
                  <Select
                    value={goalFilter}
                    onChange={(e) => {
                      setGoalFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option>All goals</option>
                    <option>No goal</option>
                    {GOALS.map((goal) => (
                      <option key={goal.id} value={goal.id}>
                        {goal.label}
                      </option>
                    ))}
                  </Select>
                </label>
                <label>
                  Diet
                  <Select
                    value={dietFilter}
                    onChange={(e) => {
                      setDietFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option>All diets</option>
                    {DIET_PREFS.map((pref) => (
                      <option key={pref.id} value={pref.id}>
                        {pref.short}
                      </option>
                    ))}
                  </Select>
                </label>
                <Button onClick={() => setModal("")}>Show {filtered.length} members</Button>
              </div>
            ) : modal.startsWith("Details:") ? (
              <div className="modal-body">
                {[...(module?.rows || []), ...(records[active] || [])]
                  .filter((r) => r[0] === modal.slice(9))
                  .map((r, i) => (
                    <div key={i}>
                      {r.map((v, j) => (
                        <div className="detail-line" key={j}>
                          <span>{module?.columns[j]}</span>
                          <strong>{v}</strong>
                        </div>
                      ))}
                    </div>
                  ))}
                {planDetail && planDetail.name === modal.slice(9) && (
                  <>
                    <Title>
                      {active === "Workouts" ? "Exercises" : "Meals"}
                    </Title>
                    {planDetail.lines.length ? (
                      planDetail.lines.map((line, i) => (
                        <div className="detail-line" key={i}>
                          <strong>{line}</strong>
                        </div>
                      ))
                    ) : (
                      <p className="muted">
                        {active === "Workouts"
                          ? "No exercises added to this plan yet."
                          : "No meals added to this plan yet."}
                      </p>
                    )}
                  </>
                )}
                {active === "Classes & PT" && (
                  <>
                    <Title>Booked members</Title>
                    {(() => {
                      const booked = classBookings.filter(
                        (b) =>
                          b.class_id === openClassId &&
                          b.status !== "cancelled",
                      )
                      if (!booked.length)
                        return (
                          <p className="muted">
                            Nobody is booked into this class yet.
                          </p>
                        )
                      return booked.map((b) => (
                        <div className="detail-line" key={b.id}>
                          <span>
                            {b.member
                              ? `${b.member.first_name} ${b.member.last_name}`.trim()
                              : "Member"}
                          </span>
                          <span className="detail-actions">
                            <Badge>
                              {b.status === "attended" ? "Attended" : "Booked"}
                            </Badge>
                            {canWrite && (
                              <>
                                <Button
                                  secondary
                                  type="button"
                                  onClick={() =>
                                    void updateBooking(
                                      b.id,
                                      b.status === "attended"
                                        ? "booked"
                                        : "attended",
                                    )
                                  }
                                >
                                  {b.status === "attended"
                                    ? "Mark booked"
                                    : "Mark attended"}
                                </Button>
                                <Button
                                  secondary
                                  type="button"
                                  onClick={() => void updateBooking(b.id, "cancelled")}
                                >
                                  Cancel seat
                                </Button>
                              </>
                            )}
                          </span>
                        </div>
                      ))
                    })()}
                    <ClassWaitlist
                      rows={waitlist.filter((w) => w.class_id === openClassId)}
                      nameOf={memberName}
                      canEdit={canWrite}
                      onRemove={(id) => void removeWaiting(id)}
                    />
                  </>
                )}
                {(active === "Enquiries" || active === "Follow-ups") && openEnquiryId && (
                  <LeadHistory
                    enquiryId={openEnquiryId}
                    canEdit={canWrite}
                    notify={notify}
                    onChanged={() => {
                      setModuleTick((t) => t + 1)
                      reload()
                    }}
                  />
                )}
                <p className="muted">Saved to your workspace.</p>
                <Button secondary onClick={() => setModal("")}>
                  Done
                </Button>
              </div>
            ) : (
              <form
                className="modal-body"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!org) return
                  const data = new FormData(e.currentTarget)
                  const orgId = org.organization.id
                  setModalError("")
                  setModalBusy(true)
                  try {
                    if (modal === "Import members") {
                      // Match on phone or member code before each write. A retry
                      // after a lost response therefore skips the row the server
                      // already created, and a partial file can be re-imported.
                      const fresh = await api.listMembers(orgId)
                      const phones = new Set(fresh.map((m) => phoneKey(m.phone)))
                      const codes = new Set(
                        fresh.map((m) => m.member_code.toLowerCase()),
                      )
                      let imported = 0
                      const next = importRows.map((r) => ({ ...r }))
                      for (const row of next) {
                        if (row.error || row.state) continue
                        const phone = phoneKey(row.phone)
                        const code = row.member_code.toLowerCase()
                        if (phones.has(phone) || (code && codes.has(code))) {
                          row.state = "skipped"
                          row.result = "Already in this workspace"
                          continue
                        }
                        try {
                          const created = await api.createMember(orgId, {
                            first_name: row.first_name,
                            last_name: row.last_name,
                            phone: row.phone,
                            email: row.email || undefined,
                            joined_on: row.joined_on || undefined,
                            member_code: row.member_code || undefined,
                          })
                          row.state = "imported"
                          row.result = created.member_code
                          phones.add(phone)
                          if (code) codes.add(code)
                          imported++
                        } catch (err) {
                          row.error =
                            err instanceof Error
                              ? err.message
                              : "Could not import this row"
                        }
                      }
                      setImportRows(next)
                      if (imported) {
                        notify(
                          `${imported} member${imported === 1 ? "" : "s"} imported`,
                        )
                        reload()
                      } else if (!next.some((r) => r.state === "imported")) {
                        setModalError("No new rows were imported.")
                      }
                    } else if (modal === "Add member") {
                      const rawName = String(data.get("name") || "").trim()
                      const [first, ...rest] = rawName.split(/\s+/)
                      const planName = String(data.get("plan") || "Unassigned")
                      const chosen = plans.find((p) => p.name === planName)
                      const dob = String(data.get("dob") || "")
                      const guardian = guardianPatch(data, dob)
                      const created = createdInForm.current
                        ? { id: createdInForm.current }
                        : await api.createMember(orgId, {
                            first_name: first || rawName,
                            last_name: rest.join(" "),
                            email: String(data.get("email") || "") || undefined,
                            phone: String(data.get("phone") || ""),
                            date_of_birth: String(data.get("dob") || "") || undefined,
                            joined_on: String(data.get("joined") || "") || undefined,
                            photo_url: String(data.get("photo") || "").trim() || undefined,
                          })
                      createdInForm.current = created.id
                      if (guardian) await api.updateMember(created.id, guardian)
                      if (chosen) {
                        const start = String(data.get("joined") || "") ||
                          dayKey()
                        const end = String(data.get("expires") || "") || planEnd(start, chosen.duration_days)
                        await api.assignMembership(orgId, {
                          member_id: created.id,
                          plan_id: chosen.id,
                          plan_name: chosen.name,
                          price_minor: chosen.price_minor,
                          start_date: start,
                          end_date: end,
                        })
                      }
                      await api.saveMemberGoal(created.id, {
                        goal: String(data.get("goal") || "") || null,
                        healthFlags: data.getAll("health_flags").map(String),
                        clearanceDate: String(data.get("clearance_date") || "") || null,
                        dietPreference: String(data.get("diet_preference") || "") || null,
                      })
                      setModal("")
                      notify("Member saved to your workspace")
                      reload()
                    } else if (modal === "Goal & safety" && profile?.memberId) {
                      const goal = String(data.get("goal") || "") || null
                      const healthFlags = data.getAll("health_flags").map(String)
                      const clearanceDate =
                        String(data.get("clearance_date") || "") || null
                      const dietPreference =
                        String(data.get("diet_preference") || "") || null
                      await api.saveMemberGoal(profile.memberId, {
                        goal,
                        healthFlags,
                        clearanceDate,
                        dietPreference,
                      })
                      setProfile({
                        ...profile,
                        goal: goal ?? undefined,
                        healthFlags,
                        clearanceDate: clearanceDate ?? undefined,
                        dietPreference: dietPreference ?? undefined,
                      })
                      setModal("")
                      notify("Goal and safety details updated")
                      reload()
                    } else if (modal === "Renew membership" && profile?.membershipId) {
                      const rupees = Number(String(data.get("amount") || "0"))
                      if (!(rupees >= 0)) throw new Error("Enter a valid amount")
                      await api.updateMembershipExpiry(
                        profile.membershipId,
                        String(data.get("expires") || ""),
                        {
                          amount_minor: Math.round(rupees * 100),
                          note: String(data.get("note") || "") || undefined,
                          request_id: requestId.current,
                        },
                      )
                      setModal("")
                      notify("Membership renewed")
                      reload()
                    } else if (modal === "Add note" && profile?.memberId) {
                      const body = String(data.get("body") || "").trim()
                      if (!body) throw new Error("Write the note first")
                      await api.addInternalNote(orgId, profile.memberId, body)
                      setModal("")
                      notify("Note saved")
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Freeze memberships") {
                      const ids = members
                        .filter(
                          (m) =>
                            selected.includes(m.memberId ?? "") &&
                            m.membershipId &&
                            m.status !== "Frozen",
                        )
                        .map((m) => m.membershipId as string)
                      if (!ids.length) throw new Error("None of the selected members can be frozen")
                      const results = await Promise.allSettled(
                        ids.map((id) => api.freezeMembership(id)),
                      )
                      const failed = results.filter((r) => r.status === "rejected")
                      reload()
                      if (failed.length === ids.length) throw failed[0].reason
                      setModal("")
                      setSelected([])
                      notify(
                        failed.length
                          ? `${ids.length - failed.length} frozen, ${failed.length} could not be frozen`
                          : `${ids.length} membership(s) frozen`,
                      )
                    } else if (modal === "Record payment") {
                      const target = memberById(String(data.get("member") || ""))
                      if (!target?.memberId) throw new Error("Select a member")
                      const rupees = Number(String(data.get("amount") || "0"))
                      if (!(rupees > 0)) throw new Error("Enter a valid amount")
                      const invoiceId = String(data.get("invoice") || "")
                      if (invoiceId) {
                        const invoice = invoices.find((i) => i.id === invoiceId)
                        if (invoice && invoice.member_id !== target.memberId)
                          throw new Error("That invoice belongs to a different member")
                      }
                      const method = String(data.get("method") || "cash") as PaymentMethod
                      const status = String(data.get("status") || "paid") as "paid" | "pending"
                      await api.recordPayment(orgId, {
                        member_id: target.memberId,
                        membership_id: target.membershipId ?? null,
                        invoice_id: invoiceId || null,
                        amount_minor: Math.round(rupees * 100),
                        method,
                        status,
                        description: String(data.get("description") || "") || undefined,
                        request_id: requestId.current,
                      })
                      if (status === "paid") showReceipt(target.memberId, Math.round(rupees * 100), method)
                      else {
                        setModal("")
                        notify(`${target.name} now has ${formatMoney(Math.round(rupees * 100), org.organization.currency)} due`)
                      }
                      setModuleTick((t) => t + 1)
                      reload()
                    } else if (modal === "Raise invoice") {
                      const memberId = String(data.get("member") || "")
                      if (!memberId) throw new Error("Select a member")
                      const rupees = Number(String(data.get("total") || "0"))
                      if (!(rupees > 0)) throw new Error("Enter a total above zero")
                      const raised = await api.createInvoice(orgId, {
                        member_id: memberId,
                        total_minor: Math.round(rupees * 100),
                        issued_on: String(data.get("issued") || "") || undefined,
                        due_on: String(data.get("due") || "") || undefined,
                        notes: String(data.get("notes") || "") || undefined,
                        request_id: requestId.current,
                      })
                      setModal("")
                      notify("Invoice raised")
                      setBillNumber(raised.invoice_number)
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Void invoice") {
                      const invoiceId = String(data.get("invoice") || "")
                      if (!invoiceId) throw new Error("Select an invoice")
                      await api.voidInvoice(invoiceId)
                      setModal("")
                      notify("Invoice voided")
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Check in member") {
                      const target = memberById(String(data.get("member") || ""))
                      if (!target?.memberId) throw new Error("Select a member")
                      await api.checkInMember(orgId, target.memberId, org.branch?.id)
                      setModal("")
                      notify(
                        `Check-in recorded for ${target.name}${!isCoach && target.dueMinor ? `. ${target.due} is due` : ""}`,
                      )
                      go("Attendance")
                    } else if (modal === "Refund payment") {
                      const paymentId = String(data.get("payment") || "")
                      if (!paymentId) throw new Error("Select a payment to refund")
                      const target = refundable.find((p) => p.id === paymentId)
                      await api.refundPayment(paymentId, String(data.get("reason") || ""))
                      setModal("")
                      notify(
                        `Refund of ${formatMoney(target?.amount_minor ?? 0, target?.currency)} recorded. Return the money to the member yourself.`,
                      )
                      setModuleTick((t) => t + 1)
                      reload()
                    } else if (modal === "Settle payment") {
                      const paymentId = String(data.get("payment") || "")
                      if (!paymentId) throw new Error("Select a pending payment")
                      const method = String(data.get("method") || "cash") as PaymentMethod
                      const settled = pendingPayments.find((p) => p.id === paymentId)
                      await api.settlePayment(paymentId, { method })
                      setPendingTarget("")
                      showReceipt(settled?.member_id ?? "", settled?.amount_minor ?? 0, method)
                      setModuleTick((t) => t + 1)
                      reload()
                    } else if (modal === "Add enquiry") {
                      await api.createEnquiry(orgId, {
                        name: String(data.get("name") || ""),
                        phone: String(data.get("phone") || ""),
                        interest: String(data.get("interest") || "") || undefined,
                        source: String(data.get("source") || "walk_in") as
                          | "walk_in"
                          | "referral"
                          | "social"
                          | "website"
                          | "phone"
                          | "other",
                      })
                      setModal("")
                      notify("Enquiry added")
                      go("Enquiries")
                    } else if (modal === "Add employee") {
                      await api.createStaffMember(orgId, {
                        name: String(data.get("name") || ""),
                        phone: String(data.get("phone") || ""),
                        email: String(data.get("email") || "") || undefined,
                        job_role: String(data.get("role") || "Trainer"),
                      })
                      setModal("")
                      notify("Team member added")
                      go("Trainers & staff")
                    } else if (modal === "Add expense") {
                      const rupees = Number(String(data.get("amount") || "0"))
                      if (!(rupees > 0)) throw new Error("Enter a valid amount")
                      await api.createExpense(orgId, {
                        category: String(data.get("category") || ""),
                        amount_minor: Math.round(rupees * 100),
                        expense_date: String(data.get("date") || "") || undefined,
                        description: String(data.get("description") || "") || undefined,
                      })
                      setModal("")
                      notify("Expense recorded")
                      go("Expenses")
                    } else if (modal === "Book member") {
                      const classId = String(data.get("class") || "")
                      const memberId = String(data.get("member") || "")
                      if (!classId || !memberId)
                        throw new Error("Pick a class and a member")
                      const target = classes.find((c) => c.id === classId)
                      const alreadyOn = classBookings.some(
                        (b) =>
                          b.class_id === classId &&
                          b.member_id === memberId &&
                          b.status !== "cancelled",
                      )
                      const taken = classBookings.filter(
                        (b) => b.class_id === classId && b.status !== "cancelled",
                      ).length
                      // shortcut: capacity is checked in the browser, so two
                      // simultaneous bookings can both pass; a DB trigger is the
                      // real fix if overbooking ever happens.
                      const full = !alreadyOn && !!target && taken >= target.capacity
                      if (full && data.get("full") !== "waitlist")
                        throw new Error(
                          `${target.name} is full (${taken} of ${target.capacity} seats)`,
                        )
                      if (full) await api.addToClassWaitlist(classId, memberId)
                      else await api.bookMemberIntoClass(orgId, classId, memberId)
                      setModal("")
                      notify(
                        full
                          ? "Class is full. Member added to the waitlist"
                          : "Member booked into the class",
                      )
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Add branch") {
                      await api.createBranch(orgId, {
                        name: String(data.get("name") || ""),
                        address: String(data.get("address") || "") || undefined,
                      })
                      setModal("")
                      notify("Branch added")
                      go("Branches")
                    } else if (modal === "Schedule class") {
                      const startsAt = String(data.get("starts") || "")
                      if (!startsAt) throw new Error("Pick a start time")
                      await api.createClass(orgId, {
                        name: String(data.get("name") || ""),
                        starts_at: new Date(startsAt).toISOString(),
                        capacity: Number(String(data.get("capacity") || "20")) || 20,
                        duration_minutes:
                          Number(String(data.get("duration") || "60")) || 60,
                        trainer_id:
                          String(data.get("trainer") || "") ||
                          // A trainer scheduling a class must not create one they
                          // then cannot see, so an unassigned shift defaults to
                          // whoever is booking it.
                          (org?.role === "trainer" ? (myStaff?.id ?? null) : null),
                      })
                      setModal("")
                      notify("Class scheduled")
                      go("Classes & PT")
                    } else if (modal === "Create plan") {
                      const priceRupees = Number(String(data.get("price") || "0"))
                      const duration = Number(String(data.get("duration") || "0"))
                      if (!(priceRupees >= 0)) throw new Error("Enter a valid price")
                      if (!(duration > 0)) throw new Error("Enter a valid duration")
                      await api.createPlan(orgId, {
                        name: String(data.get("name") || ""),
                        description: String(data.get("description") || "") || undefined,
                        duration_days: duration,
                        price_minor: Math.round(priceRupees * 100),
                        ...planGst(data),
                      })
                      setModal("")
                      notify("Plan created")
                      reload()
                    } else if (modal === "Edit member" && profile?.memberId) {
                      const rawName = String(data.get("name") || "").trim()
                      const [first, ...rest] = rawName.split(/\s+/)
                      const guardian = guardianPatch(
                        data,
                        String(data.get("dob") || ""),
                        profile.guardianConsentAt,
                      )
                      await api.updateMember(profile.memberId, {
                        ...guardian,
                        first_name: first || rawName,
                        last_name: rest.join(" "),
                        email: String(data.get("email") || "") || null,
                        phone: String(data.get("phone") || ""),
                        date_of_birth: String(data.get("dob") || "") || null,
                        photo_url: String(data.get("photo") || "").trim() || null,
                        trainer_id: String(data.get("trainer") || "") || null,
                      })
                      await api.saveMemberGoal(profile.memberId, {
                        goal: String(data.get("goal") || "") || null,
                        healthFlags: data.getAll("health_flags").map(String),
                        clearanceDate: String(data.get("clearance_date") || "") || null,
                        dietPreference: String(data.get("diet_preference") || "") || null,
                      })
                      setModal("")
                      setProfile(null)
                      notify("Member details updated")
                      reload()
                    } else if (
                      (modal === "Archive member" || modal === "Restore member") &&
                      profile?.memberId
                    ) {
                      await api.updateMember(profile.memberId, {
                        status: modal === "Archive member" ? "archived" : "active",
                      })
                      setModal("")
                      setProfile(null)
                      notify(
                        modal === "Archive member"
                          ? "Member archived"
                          : "Member restored",
                      )
                      reload()
                    } else if (modal === "Check out member") {
                      const attendanceId = String(data.get("attendance") || "")
                      if (!attendanceId) throw new Error("Select a member to check out")
                      await api.checkOutMember(attendanceId)
                      setModal("")
                      notify("Check-out recorded")
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Convert enquiry") {
                      const enquiryId = String(data.get("enquiry") || "")
                      const enquiry = convertible.find((e) => e.id === enquiryId)
                      if (!enquiry) throw new Error("Select an enquiry to convert")
                      const [first, ...rest] = enquiry.name.trim().split(/\s+/)
                      const chosen = plans.find(
                        (p) => p.name === String(data.get("plan") || "Unassigned"),
                      )
                      const joined =
                        String(data.get("joined") || "") ||
                        dayKey()
                      // One transaction on databases with 0018; a retry returns
                      // the same member.
                      const converted = await api.convertEnquiry({
                        enquiry_id: enquiryId,
                        first_name: first || enquiry.name,
                        last_name: rest.join(" "),
                        plan_id: chosen?.id ?? null,
                        start_date: joined,
                        end_date: String(data.get("expires") || "") || null,
                      })
                      if (converted) {
                        setModal("")
                        notify("Enquiry converted to a member")
                        setModuleTick((t) => t + 1)
                        reload()
                        return
                      }
                      const created = createdInForm.current
                        ? { id: createdInForm.current }
                        : await api.createMember(orgId, {
                            first_name: first || enquiry.name,
                            last_name: rest.join(" "),
                            phone: enquiry.phone,
                          })
                      createdInForm.current = created.id
                      if (chosen) {
                        const start =
                          String(data.get("joined") || "") ||
                          dayKey()
                        const end = String(data.get("expires") || "") || start
                        await api.assignMembership(orgId, {
                          member_id: created.id,
                          plan_id: chosen.id,
                          plan_name: chosen.name,
                          price_minor: chosen.price_minor,
                          start_date: start,
                          end_date: end,
                        })
                      }
                      await api.updateEnquiry(enquiryId, {
                        status: "converted",
                        converted_member_id: created.id,
                      })
                      setModal("")
                      notify("Enquiry converted to a member")
                      setModuleTick((t) => t + 1)
                      reload()
                    } else if (modal === "Update enquiry") {
                      const enquiryId = String(data.get("enquiry") || "")
                      const target = enquiryList.find((e) => e.id === enquiryId)
                      if (!target) throw new Error("Select an enquiry to update")
                      const status = String(data.get("status") || "new") as Enquiry["status"]
                      if (status === "trial_booked") {
                        const trialAt = String(data.get("trial_at") || "")
                        if (!trialAt) throw new Error("Pick the trial date and time")
                        await api.bookTrial(enquiryId, new Date(trialAt).toISOString())
                      } else if (status === "lost") {
                        const reason = String(data.get("lost_reason") || "").trim()
                        if (!reason) throw new Error("Write why they did not join")
                        await api.markEnquiryLost(enquiryId, reason)
                      } else {
                        await api.updateEnquiry(enquiryId, { status })
                      }
                      setModal("")
                      notify("Enquiry status updated")
                      setModuleTick((t) => t + 1)
                      reload()
                    } else if (modal === "Log follow-up") {
                      const enquiryId = String(data.get("enquiry") || "")
                      const target = enquiryList.find((e) => e.id === enquiryId)
                      if (!target) throw new Error("Select an enquiry to follow up")
                      const date = String(data.get("date") || "")
                      if (!date) throw new Error("Pick a follow-up date")
                      await api.scheduleFollowUp(enquiryId, dueAt(date))
                      const notes = String(data.get("notes") || "")
                      if (notes) await api.updateEnquiry(enquiryId, { notes })
                      setModal("")
                      notify("Follow-up booked")
                      setModuleTick((t) => t + 1)
                      reload()
                    } else if (modal === "Edit plan") {
                      if (!editPlan) throw new Error("Pick a plan to edit")
                      const price = Number(String(data.get("price") || "0"))
                      const duration = Number(String(data.get("duration") || "0"))
                      if (!(price >= 0)) throw new Error("Enter a valid price")
                      if (!(duration > 0)) throw new Error("Enter a valid duration")
                      await api.updatePlan(editPlan.id, {
                        name: String(data.get("name") || "").trim(),
                        description: String(data.get("description") || "") || null,
                        duration_days: duration,
                        price_minor: Math.round(price * 100),
                        is_active: String(data.get("active") || "yes") === "yes",
                        ...planGst(data),
                      })
                      setModal("")
                      setEditPlan(null)
                      notify("Plan updated")
                      reload()
                    } else if (modal === "Edit employee") {
                      const target = staffList.find(
                        (s) => s.id === String(data.get("staff") || ""),
                      )
                      if (!target) throw new Error("Select an employee")
                      // Blank fields mean "leave unchanged" rather than "clear".
                      const patch: Partial<
                        Pick<
                          StaffMember,
                          | "name"
                          | "phone"
                          | "email"
                          | "job_role"
                          | "employment_status"
                          | "user_id"
                        >
                      > = {}
                      for (const key of ["name", "phone", "email", "job_role"] as const) {
                        const value = String(data.get(key) || "").trim()
                        if (value) patch[key] = value
                      }
                      const nextStatus = String(data.get("status") || "")
                      if (nextStatus === "active" || nextStatus === "inactive") {
                        patch.employment_status = nextStatus
                      }
                      const nextLogin = String(data.get("login") || "")
                      if (nextLogin) {
                        patch.user_id = nextLogin === "none" ? null : nextLogin
                      }
                      if (!Object.keys(patch).length) {
                        throw new Error("Change at least one field")
                      }
                      await api.updateStaffMember(target.id, patch)
                      setModal("")
                      notify("Employee updated")
                      go("Trainers & staff")
                    } else if (modal === "Invite to app") {
                      const staffId = String(data.get("staff") || "")
                      if (!staffId) throw new Error("Select an employee")
                      await api.createStaffInvite(orgId, {
                        staff_id: staffId,
                        email: String(data.get("email") || "").trim().toLowerCase(),
                        role: String(data.get("role") || "trainer") as StaffInvite["role"],
                      })
                      setModal("")
                      notify("Invite ready. Send it to them from Waiting to join.")
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Remove access") {
                      const target = removable.find(
                        (r) => r.user_id === String(data.get("member") || ""),
                      )
                      if (!target) throw new Error("Select a team member")
                      await api.removeOrgMember(orgId, target.user_id)
                      setModal("")
                      notify(`${target.full_name || "That person"} can no longer open this workspace`)
                      reload()
                    } else if (modal === "Change role") {
                      const target = roster.find(
                        (r) => r.user_id === String(data.get("member") || ""),
                      )
                      if (!target) throw new Error("Select a team member")
                      await api.updateOrgMemberRole(
                        orgId,
                        target.user_id,
                        String(data.get("role") || "trainer") as OrgRole,
                      )
                      setModal("")
                      notify("Role updated")
                      reload()
                    } else if (modal === "Create reminder") {
                      const userId = session?.user.id
                      if (!userId) throw new Error("Sign in again to create a reminder")
                      await api.createNotification(orgId, {
                        user_id: userId,
                        title: String(data.get("title") || ""),
                        body: String(data.get("body") || "") || undefined,
                        type: String(data.get("type") || "task") as AppNotification["type"],
                      })
                      setModal("")
                      notify("Reminder saved to your notifications")
                      reload()
                    } else if (modal === "Create workout") {
                      await api.createWorkoutPlan(orgId, {
                        name: String(data.get("name") || ""),
                        goal: String(data.get("goal") || "") || undefined,
                        description: String(data.get("description") || "") || undefined,
                      })
                      setModal("")
                      notify("Workout plan created")
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Create diet plan") {
                      const num = (key: string) => {
                        const raw = String(data.get(key) || "").trim()
                        if (!raw) return null
                        const n = Number(raw)
                        if (!(n >= 0)) throw new Error("Numbers must be zero or more")
                        return n
                      }
                      await api.createDietPlan(orgId, {
                        name: String(data.get("name") || ""),
                        description: String(data.get("description") || "") || undefined,
                        target_calories: num("calories"),
                        target_protein_g: num("protein"),
                        target_carbs_g: num("carbs"),
                        target_fat_g: num("fat"),
                      })
                      setModal("")
                      notify("Diet plan created")
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Assign workout plan") {
                      const target = members.find(
                        (m) => m.memberId === String(data.get("member") || ""),
                      )
                      if (!target?.memberId) throw new Error("Select a member")
                      const planId = String(data.get("plan") || "")
                      if (!planId) throw new Error("Select a workout plan")
                      await api.assignWorkoutPlan(orgId, {
                        member_id: target.memberId,
                        plan_id: planId,
                        effective_from: String(data.get("from") || "") || undefined,
                      })
                      setModal("")
                      notify(`Workout plan assigned to ${target.name}`)
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Assign diet plan") {
                      const target = members.find(
                        (m) => m.memberId === String(data.get("member") || ""),
                      )
                      if (!target?.memberId) throw new Error("Select a member")
                      const planId = String(data.get("plan") || "")
                      if (!planId) throw new Error("Select a diet plan")
                      await api.assignDietPlan(orgId, {
                        member_id: target.memberId,
                        plan_id: planId,
                        effective_from: String(data.get("from") || "") || undefined,
                      })
                      setModal("")
                      notify(`Diet plan assigned to ${target.name}`)
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Add exercise") {
                      const planId = String(data.get("plan") || "")
                      if (!planId) throw new Error("Select a workout plan")
                      const exerciseName = String(data.get("exercise") || "").trim()
                      // Warn, do not block: a coach may have a reason, but they
                      // should see the safety rule and the safer swap first.
                      const warnings: string[] = []
                      const planRow = workoutPlans.find((plan) => plan.id === planId)
                      for (const assignment of planRow?.assignments ?? []) {
                        const member = memberById(assignment.member_id)
                        if (!member) continue
                        const warning = avoidedReason(
                          exerciseName,
                          member.age || null,
                          member.healthFlags ?? [],
                        )
                        if (warning) {
                          warnings.push(
                            `${member.name}: ${warning.reason}${
                              warning.swap ? ` Safer swap: ${warning.swap.to}.` : ""
                            }`,
                          )
                        }
                      }
                      if (
                        warnings.length > 0 &&
                        !window.confirm(
                          `Safety warning for this plan:\n\n${warnings.join("\n\n")}\n\nAdd the exercise anyway?`,
                        )
                      ) {
                        return
                      }
                      const intOrNull = (key: string) => {
                        const raw = String(data.get(key) || "").trim()
                        if (!raw) return null
                        const n = Number(raw)
                        if (!Number.isInteger(n) || n <= 0)
                          throw new Error("Sets and rest must be whole numbers above zero")
                        return n
                      }
                      await api.addWorkoutExercise(planId, {
                        day_label: String(data.get("day") || "") || undefined,
                        exercise_name: exerciseName,
                        sets: intOrNull("sets"),
                        reps: String(data.get("reps") || "") || undefined,
                        rest_seconds: intOrNull("rest"),
                        instructions: String(data.get("instructions") || "") || undefined,
                      })
                      setModal("")
                      notify("Exercise added to the plan")
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Add meal") {
                      const planId = String(data.get("plan") || "")
                      if (!planId) throw new Error("Select a diet plan")
                      // One food per line, so a whole meal is typed in one go.
                      const items = String(data.get("items") || "")
                        .split("\n")
                        .map((line) => line.trim())
                        .filter(Boolean)
                        .map((line) => {
                          const [food, ...portion] = line.split("·")
                          return {
                            food_item: food.trim(),
                            portion: portion.join("·").trim() || undefined,
                          }
                        })
                      await api.addDietMeal(planId, {
                        name: String(data.get("name") || ""),
                        timing: String(data.get("timing") || "") || undefined,
                        coach_notes: String(data.get("notes") || "") || undefined,
                        items,
                      })
                      setModal("")
                      notify("Meal added to the plan")
                      setModuleTick((t) => t + 1)
                    } else if (modal === "Record measurement") {
                      const target = members.find(
                        (m) => m.memberId === String(data.get("member") || ""),
                      )
                      if (!target?.memberId) throw new Error("Select a member")
                      const num = (key: string) => {
                        const raw = String(data.get(key) || "").trim()
                        if (!raw) return null
                        const n = Number(raw)
                        if (!(n > 0)) throw new Error("Measurements must be above zero")
                        return n
                      }
                      const weight = num("weight")
                      if (weight === null) throw new Error("Enter the member's weight")
                      await api.recordMeasurement(orgId, {
                        member_id: target.memberId,
                        measured_on: String(data.get("date") || "") || undefined,
                        weight_kg: weight,
                        height_cm: num("height"),
                        body_fat_pct: num("bodyfat"),
                        chest_cm: num("chest"),
                        waist_cm: num("waist"),
                        hips_cm: num("hips"),
                        arms_cm: num("arms"),
                        thighs_cm: num("thighs"),
                        notes: String(data.get("notes") || "") || undefined,
                      })
                      setModal("")
                      notify(`Measurement recorded for ${target.name}`)
                      setModuleTick((t) => t + 1)
                    } else {
                      setModal("")
                    }
                  } catch (err) {
                    setModalError(
                      err instanceof Error ? err.message : "Could not save. Try again.",
                    )
                  } finally {
                    setModalBusy(false)
                  }
                }}
              >
                {modal === "Import members" ? (
                  <>
                    <label>
                      CSV file
                      <Input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0]
                          if (file) void chooseImportFile(file)
                        }}
                      />
                    </label>
                    <p>
                      Columns: name (or first name and last name), phone,
                      email, member code and joined date. The first row must be
                      a header. Nothing is written until you press Import.
                    </p>
                    {importFile && (
                      <div className="detail-line">
                        <span>{importFile}</span>
                        <strong>
                          {importRows.filter((r) => !r.error && !r.state).length}{" "}
                          ready
                          {importRows.some((r) => r.error) &&
                            `, ${importRows.filter((r) => r.error).length} with errors`}
                        </strong>
                      </div>
                    )}
                    {importRows.some((r) => r.error) && (
                      <Button
                        secondary
                        onClick={() => {
                          const url = URL.createObjectURL(
                            new Blob([rejectedRowsCsv(importRows)], { type: "text/csv" }),
                          )
                          const a = document.createElement("a")
                          a.href = url
                          a.download = "members-to-fix.csv"
                          a.click()
                          URL.revokeObjectURL(url)
                        }}
                      >
                        Download rows with errors
                      </Button>
                    )}
                    {importRows.length > 0 && (
                      <div className="table-scroll import-preview">
                        <table>
                          <thead>
                            <tr>
                              <th>Row</th>
                              <th>Name</th>
                              <th>Phone</th>
                              <th>Email</th>
                              <th>Code</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {importRows.map((row) => (
                              <tr key={row.line}>
                                <td data-label="Row">{row.line}</td>
                                <td data-label="Name">
                                  {`${row.first_name} ${row.last_name}`.trim()}
                                </td>
                                <td data-label="Phone">{row.phone}</td>
                                <td data-label="Email">{row.email || "—"}</td>
                                <td data-label="Code">{row.member_code || "—"}</td>
                                <td data-label="Status">
                                  <span className={row.error ? "import-error" : undefined}>
                                    {row.error
                                      ? row.error
                                      : row.state === "imported"
                                        ? `Imported as ${row.result}`
                                        : row.state === "skipped"
                                          ? row.result
                                          : "Ready"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                ) : modal === "Add member" ? (
                  <>
                    <label>
                      Full name
                      <Input
                        name="name"
                        required
                        placeholder="Full name"
                        autoFocus
                      />
                    </label>
                    <div className="form-row">
                      <label>
                        Email address
                        <Input
                          name="email"
                          type="email"
                          placeholder="Optional"
                        />
                      </label>
                      <label>
                        Phone number
                        <Input
                          name="phone"
                          type="tel"
                          required
                          placeholder="+91"
                        />
                      </label>
                    </div>
                    <label>
                      Date of birth
                      <Input
                        type="date"
                        name="dob"
                        required
                        value={dobDraft}
                        onChange={(e) => setDobDraft(e.target.value)}
                      />
                    </label>
                    <GuardianFields dob={dobDraft} />
                    <GoalSafetyFields readsHealth={readsHealth} />
                    <label>
                      Membership plan
                      <Select
                        name="plan"
                        onChange={(e) => fillExpiry(e.currentTarget.form)}
                      >
                        <option>Unassigned</option>
                        {plans.map((p) => (
                          <option key={p.id}>{p.name}</option>
                        ))}
                      </Select>
                    </label>
                    <div className="form-row"><label>Start date<Input type="date" name="joined" required defaultValue={dayKey()} onChange={(e) => fillExpiry(e.currentTarget.form)} /></label><label>Expiry date<Input type="date" name="expires" /></label></div>
                    <label>
                      Profile photo URL (optional)
                      <Input
                        name="photo"
                        type="url"
                        placeholder="https://…"
                      />
                    </label>
                  </>
                ) : modal === "Renew membership" ? (
                  <>
                    <div className="detail-line">
                      <span>Member</span>
                      <strong>{profile?.name}</strong>
                    </div>
                    <div className="detail-line">
                      <span>Plan</span>
                      <strong>{profile?.plan}</strong>
                    </div>
                    <label>New expiry date<Input name="expires" type="date" required /></label>
                    <div className="form-row">
                      <label>
                        Amount collected (₹)
                        <Input name="amount" type="number" min="0" step="1" defaultValue={0} />
                      </label>
                      <label>
                        Note
                        <Input name="note" placeholder="e.g. 3-month extension" />
                      </label>
                    </div>
                    <p>This updates the membership date and logs the renewal. Recording the money here is optional; use Record payment to collect it properly.</p>
                  </>
                ) : modal === "Record payment" ? (
                  <>
                    <MemberPicker
                      members={members}
                      defaultValue={paymentMember}
                      showDues
                      onPick={setPaymentMember}
                    />
                    {pendingPayments.some((p) => p.member_id === paymentMember) && (
                      <div className="due-hint">
                        <span>
                          {memberById(paymentMember)?.due} is already marked as due. If this
                          is that money, settle it instead.
                        </span>
                        <Button secondary onClick={() => collectFrom(paymentMember)}>
                          Settle due
                        </Button>
                      </div>
                    )}
                    <label>
                      Amount (₹)
                      <Input
                        name="amount"
                        className="amount-input"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        step="1"
                        required
                        placeholder="1500"
                      />
                    </label>
                    <MethodPicker legend="Paid by" />
                    <label>
                      Status
                      <Select name="status" defaultValue="paid">
                        <option value="paid">Paid — collected and verified</option>
                        <option value="pending">Pending — not yet received</option>
                      </Select>
                    </label>
                    <details className="more-fields">
                    <summary>Add a note or link an invoice</summary>
                    <label>
                      Description
                      <Input name="description" placeholder="e.g. Monthly membership fee" />
                    </label>
                    <label>
                      Apply to invoice (optional)
                      <Select name="invoice" defaultValue="">
                        <option value="">Not linked to an invoice</option>
                        {invoices
                          .filter((i) => i.status !== "void")
                          .map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.invoice_number} ·{" "}
                              {i.member
                                ? `${i.member.first_name} ${i.member.last_name}`.trim()
                                : "Member"}{" "}
                              ·{" "}
                              {formatMoney(i.total_minor, org?.organization.currency)}
                            </option>
                          ))}
                      </Select>
                    </label>
                    </details>
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      Online payment gateway is not connected. Record only payments
                      you have actually collected. Card details are never stored.
                    </div>
                  </>
                ) : modal === "Check in member" ? (
                  <MemberPicker
                    members={members}
                    showDues={!isCoach}
                    checkedIn={new Set(openCheckins.filter((c) => c.recent).map((c) => c.memberId))}
                  />
                ) : modal === "Payment received" && receipt ? (
                  <div className="receipt">
                    <span className="receipt-mark">
                      <Icon name="check" size={30} />
                    </span>
                    <strong>{receipt.amount}</strong>
                    <p>
                      {receipt.member.name} paid by {receipt.method}
                    </p>
                    <Button
                      onClick={() =>
                        window.open(
                          waLink(
                            receipt.member.phone,
                            receiptMessage(receipt.member.name, org?.organization.name ?? "the gym", {
                              amount: receipt.amount,
                              method: receipt.method,
                              date: formatDate(dayKey()),
                            }),
                          ),
                          "_blank",
                          "noopener,noreferrer",
                        )
                      }
                    >
                      <Icon name="message" size={16} />
                      Send receipt on WhatsApp
                    </Button>
                  </div>
                ) : modal === "Refund payment" ? (
                  <>
                    <label>
                      Confirmed payment
                      <Select name="payment" required defaultValue="">
                        <option value="">Select a payment…</option>
                        {refundable.map((p) => (
                          <option key={p.id} value={p.id}>
                            {members.find((m) => m.memberId === p.member_id)?.name ?? "Member"} ·{" "}
                            {formatMoney(p.amount_minor, p.currency)} · {p.method.replace("_", " ")} ·{" "}
                            {formatDate(p.paid_on)}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      Reason
                      <Input name="reason" required minLength={3} maxLength={500} placeholder="For example: member moved city" />
                    </label>
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      The whole payment is refunded and the member's balance goes back up
                      by that amount. TwoPlus does not send money: return it yourself.
                    </div>
                  </>
                ) : modal === "Settle payment" ? (
                  <>
                    <label>
                      Pending payment
                      <Select name="payment" required defaultValue={pendingTarget}>
                        <option value="">Select a payment…</option>
                        {pendingPayments.map((p) => {
                          const who =
                            members.find((m) => m.memberId === p.member_id)?.name ??
                            "Member"
                          return (
                            <option key={p.id} value={p.id}>
                              {who} · {formatMoney(p.amount_minor, p.currency)} ·{" "}
                              {formatDate(p.paid_on)}
                            </option>
                          )
                        })}
                      </Select>
                    </label>
                    <MethodPicker legend="Paid by" />
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      No payment gateway is connected. Only mark this once the money
                      has actually reached you.
                    </div>
                  </>
                ) : modal === "Add enquiry" ? (
                  <>
                    <div className="form-row">
                      <label>
                        Lead name
                        <Input name="name" required placeholder="Full name" autoFocus />
                      </label>
                      <label>
                        Phone
                        <Input name="phone" type="tel" required placeholder="+91" />
                      </label>
                    </div>
                    <label>
                      Interested in
                      <Select name="interest">
                        <option>Not sure yet</option>
                        {plans.map((p) => (
                          <option key={p.id}>{p.name}</option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      Source
                      <Select name="source" defaultValue="walk_in">
                        <option value="walk_in">Walk-in</option>
                        <option value="referral">Referral</option>
                        <option value="instagram">Instagram</option>
                        <option value="facebook">Facebook</option>
                        <option value="google">Google</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="social">Other social media</option>
                        <option value="website">Website</option>
                        <option value="phone">Phone</option>
                        <option value="other">Other</option>
                      </Select>
                    </label>
                  </>
                ) : modal === "Add employee" ? (
                  <>
                    <label>
                      Name
                      <Input name="name" required placeholder="Full name" autoFocus />
                    </label>
                    <div className="form-row">
                      <label>
                        Phone
                        <Input name="phone" type="tel" required placeholder="+91" />
                      </label>
                      <label>
                        Email
                        <Input name="email" type="email" placeholder="Optional" />
                      </label>
                    </div>
                    <label>
                      Role
                      <Select name="role" defaultValue="Trainer">
                        <option>Trainer</option>
                        <option>Front desk</option>
                        <option>Manager</option>
                        <option>Cleaner</option>
                        <option>Other</option>
                      </Select>
                    </label>
                  </>
                ) : modal === "Add expense" ? (
                  <>
                    <div className="form-row">
                      <label>
                        Category
                        <Select name="category" defaultValue="Rent">
                          <option>Rent</option>
                          <option>Utilities</option>
                          <option>Equipment</option>
                          <option>Salaries</option>
                          <option>Marketing</option>
                          <option>Maintenance</option>
                          <option>Other</option>
                        </Select>
                      </label>
                      <label>
                        Amount (₹)
                        <Input name="amount" type="number" min="1" step="1" required placeholder="5000" />
                      </label>
                    </div>
                    <label>
                      Date
                      <Input name="date" type="date" required defaultValue={dayKey()} />
                    </label>
                    <label>
                      Description
                      <Input name="description" placeholder="e.g. Treadmill belt replacement" />
                    </label>
                  </>
                ) : modal === "Book member" ? (
                  <>
                    <label>
                      Class
                      <Select name="class" required autoFocus>
                        <option value="">Select a class…</option>
                        {classes
                          .filter((c) => c.status === "scheduled")
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} · {formatDate(c.starts_at)}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <label>
                      Member
                      <Select name="member" required>
                        <option value="">Select a member…</option>
                        {members.map((m) => (
                          <option key={m.memberId} value={m.memberId}>
                            {memberOption(m)}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      If the class is full
                      <Select name="full" defaultValue="waitlist">
                        <option value="waitlist">Add them to the waitlist</option>
                        <option value="stop">Don't add them</option>
                      </Select>
                    </label>
                    <p>
                      Booking a member who is already on the list reactivates
                      their seat instead of creating a duplicate.
                    </p>
                  </>
                ) : modal === "Add note" ? (
                  <>
                    <div className="detail-line">
                      <span>Member</span>
                      <strong>{profile?.name}</strong>
                    </div>
                    <label>
                      Note
                      <textarea
                        name="body"
                        required
                        autoFocus
                        placeholder="e.g. Asked to pause for a month after surgery"
                      />
                    </label>
                    <p>Only owners and managers can read these notes.</p>
                  </>
                ) : modal === "Add branch" ? (
                  <>
                    <label>
                      Branch name
                      <Input name="name" required placeholder="Koramangala" autoFocus />
                    </label>
                    <label>
                      Address
                      <textarea name="address" placeholder="Street, area, city" />
                    </label>
                  </>
                ) : modal === "Schedule class" ? (
                  <>
                    <label>
                      Class title
                      <Input name="name" required placeholder="Morning yoga" autoFocus />
                    </label>
                    <div className="form-row">
                      <label>
                        Starts at
                        <Input name="starts" type="datetime-local" required />
                      </label>
                      <label>
                        Capacity
                        <Input name="capacity" type="number" min="1" required defaultValue={20} />
                      </label>
                    </div>
                    <label>
                      Duration (minutes)
                      <Input name="duration" type="number" min="15" step="15" required defaultValue={60} />
                    </label>
                    <label>
                      Trainer
                      <Select name="trainer" defaultValue="">
                        <option value="">Unassigned</option>
                        {staffList
                          .filter((s) => s.job_role === "Trainer")
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </Select>
                    </label>
                  </>
                ) : modal === "Create plan" ? (
                  <>
                    <label>
                      Plan name
                      <Input name="name" required placeholder="e.g. Annual Unlimited" autoFocus />
                    </label>
                    <div className="form-row">
                      <label>
                        Duration (days)
                        <Input name="duration" type="number" min="1" required placeholder="365" />
                      </label>
                      <label>
                        Price (₹)
                        <Input name="price" type="number" min="0" step="1" required placeholder="12000" />
                      </label>
                    </div>
                    {org?.organization.gstin && <PlanGstFields />}
                    <label>
                      Description
                      <textarea name="description" placeholder="What does this plan include?" />
                    </label>
                  </>
                ) : modal === "Freeze memberships" ? (
                  <p>
                    Freeze {selected.length} selected membership(s)? The days
                    spent frozen are added to the end date when you unfreeze
                    them from the member's profile.
                  </p>
                ) : modal === "Edit member" ? (
                  <>
                    <label>
                      Full name
                      <Input
                        name="name"
                        required
                        defaultValue={profile?.name}
                        autoFocus
                      />
                    </label>
                    <div className="form-row">
                      <label>
                        Email address
                        <Input
                          name="email"
                          type="email"
                          defaultValue={profile?.email === "—" ? "" : profile?.email}
                          placeholder="member@email.com"
                        />
                      </label>
                      <label>
                        Phone number
                        <Input
                          name="phone"
                          type="tel"
                          required
                          defaultValue={profile?.phone}
                        />
                      </label>
                    </div>
                    <label>
                      Date of birth
                      <Input
                        type="date"
                        name="dob"
                        value={dobDraft}
                        onChange={(e) => setDobDraft(e.target.value)}
                      />
                    </label>
                    <GuardianFields dob={dobDraft} member={profile} />
                    <GoalSafetyFields member={profile} readsHealth={readsHealth} />
                    <label>
                      Coach
                      <Select name="trainer" defaultValue={profile?.trainerId ?? ""}>
                        <option value="">No coach assigned</option>
                        {staffList
                          .filter((s) => s.job_role === "Trainer")
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <label>
                      Profile photo URL (optional)
                      <Input
                        name="photo"
                        type="url"
                        defaultValue={profile?.photo}
                        placeholder="https://…"
                      />
                    </label>
                    <p>
                      Plan changes are handled through renewals. This edits
                      contact details, goal and safety notes.
                    </p>
                  </>
                ) : modal === "Goal & safety" ? (
                  <>
                    <div className="detail-line">
                      <span>Member</span>
                      <strong>{profile?.name}</strong>
                    </div>
                    <GoalSafetyFields member={profile} readsHealth={readsHealth} />
                  </>
                ) : modal === "Archive member" ? (
                  <p>
                    Archive {profile?.name}? They leave your active list, but
                    their history, payments and attendance stay intact. You can
                    restore them any time.
                  </p>
                ) : modal === "Restore member" ? (
                  <p>
                    Restore {profile?.name} to your active member list?
                  </p>
                ) : modal === "Check out member" ? (
                  <label>
                    Member with an open check-in
                    <Select name="attendance" required>
                      <option value="">Select a member…</option>
                      {openCheckins.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </label>
                ) : modal === "Convert enquiry" ? (
                  <>
                    <label>
                      Enquiry
                      <Select name="enquiry" required>
                        <option value="">Select an enquiry…</option>
                        {convertible.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name} · {e.phone}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      Membership plan
                      <Select name="plan">
                        <option>Unassigned</option>
                        {plans.map((p) => (
                          <option key={p.id}>{p.name}</option>
                        ))}
                      </Select>
                    </label>
                    <div className="form-row">
                      <label>
                        Start date
                        <Input
                          type="date"
                          name="joined"
                          required
                          defaultValue={dayKey()}
                        />
                      </label>
                      <label>
                        Expiry date
                        <Input type="date" name="expires" required />
                      </label>
                    </div>
                    <div className="integration-note">
                      <Icon name="check" size={15} />
                      The enquiry stays in your history, marked as converted.
                    </div>
                  </>
                ) : modal === "Update enquiry" ? (
                  <>
                    <label>
                      Enquiry
                      <Select name="enquiry" required>
                        <option value="">Select an enquiry…</option>
                        {enquiryList.filter((e) => e.status !== "converted").map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name} · {e.phone} ·{" "}
                            {e.status.charAt(0).toUpperCase() + e.status.slice(1).replace("_", " ")}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      New status
                      <Select
                        name="status"
                        value={leadStatus}
                        onChange={(e) => setLeadStatus(e.target.value)}
                        required
                      >
                        <option value="new">New — not contacted yet</option>
                        <option value="contacted">Contacted — waiting on a decision</option>
                        <option value="follow_up">Follow up — needs another call</option>
                        <option value="trial_booked">Trial booked</option>
                        <option value="trial_done">Trial done</option>
                        <option value="lost">Lost — not joining</option>
                      </Select>
                    </label>
                    {leadStatus === "trial_booked" && (
                      <label>
                        Trial date and time
                        <Input type="datetime-local" name="trial_at" required />
                      </label>
                    )}
                    {leadStatus === "lost" && (
                      <label>
                        Why they did not join
                        <Input name="lost_reason" maxLength={300} required />
                      </label>
                    )}
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      This only changes the lead's status in your workspace. No
                      message is sent to them. Converting a lead into a paying
                      member is done with Convert to member.
                    </div>
                  </>
                ) : modal === "Log follow-up" ? (
                  <>
                    <label>
                      Enquiry
                      <Select name="enquiry" required>
                        <option value="">Select an enquiry…</option>
                        {enquiryList
                          .filter((e) => e.status !== "converted")
                          .map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name} · {e.phone}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <label>
                      Follow-up date
                      <Input type="date" name="date" required />
                    </label>
                    <label>
                      Notes
                      <textarea name="notes" placeholder="What was discussed, and the next step" />
                    </label>
                    <div className="integration-note">
                      <Icon name="check" size={15} />
                      Saved against the enquiry and marked as follow-up. No
                      message is sent to the lead.
                    </div>
                  </>
                ) : modal === "Edit plan" ? (
                  <>
                    <label>
                      Plan name
                      <Input
                        name="name"
                        required
                        defaultValue={editPlan?.name}
                        autoFocus
                      />
                    </label>
                    <div className="form-row">
                      <label>
                        Duration (days)
                        <Input
                          name="duration"
                          type="number"
                          min="1"
                          required
                          defaultValue={editPlan?.duration_days}
                        />
                      </label>
                      <label>
                        Price (₹)
                        <Input
                          name="price"
                          type="number"
                          min="0"
                          step="1"
                          required
                          defaultValue={
                            editPlan ? editPlan.price_minor / 100 : undefined
                          }
                        />
                      </label>
                    </div>
                    {org?.organization.gstin && <PlanGstFields plan={editPlan} />}
                    <label>
                      Availability
                      <Select
                        name="active"
                        defaultValue={editPlan?.is_active ? "yes" : "no"}
                      >
                        <option value="yes">Active — can be sold</option>
                        <option value="no">Archived — hidden from new sales</option>
                      </Select>
                    </label>
                    <label>
                      Description
                      <textarea
                        name="description"
                        defaultValue={editPlan?.description ?? ""}
                        placeholder="What does this plan include?"
                      />
                    </label>
                    <p>
                      Existing memberships keep their terms. Archiving only stops
                      new assignments.
                    </p>
                  </>
                ) : modal === "Edit employee" ? (
                  <>
                    <label>
                      Employee
                      <Select name="staff" required>
                        <option value="">Select an employee…</option>
                        {staffList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {s.job_role}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <div className="form-row">
                      <label>
                        Name
                        <Input name="name" placeholder="Leave blank to keep" />
                      </label>
                      <label>
                        Phone
                        <Input name="phone" type="tel" placeholder="Leave blank to keep" />
                      </label>
                    </div>
                    <label>
                      Email
                      <Input name="email" type="email" placeholder="Leave blank to keep" />
                    </label>
                    <div className="form-row">
                      <label>
                        Role
                        <Select name="job_role" defaultValue="">
                          <option value="">Keep current role</option>
                          <option>Trainer</option>
                          <option>Front desk</option>
                          <option>Manager</option>
                          <option>Cleaner</option>
                          <option>Other</option>
                        </Select>
                      </label>
                      <label>
                        Employment
                        <Select name="status" defaultValue="">
                          <option value="">Keep current status</option>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </Select>
                      </label>
                    </div>
                    <label>
                      Linked login
                      <Select name="login" defaultValue="">
                        <option value="">Keep current login</option>
                        <option value="none">Not linked</option>
                        {roster.map((r) => (
                          <option key={r.user_id} value={r.user_id}>
                            {r.full_name || r.email} · {r.role}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      Linking an employee to their login is what shows a trainer
                      only the classes assigned to them.
                    </div>
                  </>
                ) : modal === "Invite to app" ? (
                  <>
                    <label>
                      Employee
                      <Select
                        name="staff"
                        required
                        value={inviteStaffId}
                        onChange={(e) => setInviteStaffId(e.target.value)}
                      >
                        <option value="">Select an employee…</option>
                        {invitable.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {s.job_role}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      Their email
                      <Input
                        key={inviteStaffId}
                        name="email"
                        type="email"
                        required
                        defaultValue={invitable.find((s) => s.id === inviteStaffId)?.email ?? ""}
                        placeholder="coach@example.com"
                      />
                    </label>
                    <label>
                      What they can do
                      <Select name="role" defaultValue="trainer" required>
                        <option value="trainer">Trainer: own members, plans, classes</option>
                        <option value="receptionist">Receptionist: members, check-in, payments</option>
                        <option value="finance">Finance: payments, invoices, expenses</option>
                        {isOwner && <option value="manager">Manager: everything except ownership</option>}
                      </Select>
                    </label>
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      Only someone who signs in with this exact email can join.
                      The invite lasts 7 days and replaces any earlier one.
                    </div>
                  </>
                ) : modal === "Remove access" ? (
                  <>
                    <label>
                      Team member
                      <Select name="member" required>
                        <option value="">Select a team member…</option>
                        {removable.map((r) => (
                          <option key={r.user_id} value={r.user_id}>
                            {r.full_name || r.email} · {r.role}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      They lose access to this workspace straight away. Their
                      employee record and past work stay.
                    </div>
                  </>
                ) : modal === "Change role" ? (
                  <>
                    <label>
                      Team member
                      <Select name="member" required>
                        <option value="">Select a team member…</option>
                        {roster.map((r) => (
                          <option key={r.user_id} value={r.user_id}>
                            {r.full_name} · {r.role}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      Role
                      <Select name="role" defaultValue="trainer" required>
                        <option value="manager">Manager</option>
                        <option value="trainer">Trainer</option>
                        <option value="receptionist">Receptionist</option>
                        <option value="finance">Finance</option>
                        <option value="owner">Owner</option>
                      </Select>
                    </label>
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      Only the workspace owner can change roles. The change takes
                      effect the next time that person signs in.
                    </div>
                  </>
                ) : modal === "Create reminder" ? (
                  <>
                    <label>
                      Title
                      <Input
                        name="title"
                        required
                        placeholder="e.g. Call Priya about her renewal"
                        autoFocus
                      />
                    </label>
                    <label>
                      Detail
                      <textarea name="body" placeholder="Optional context" />
                    </label>
                    <label>
                      Type
                      <Select name="type" defaultValue="task">
                        <option value="task">Task</option>
                        <option value="info">Info</option>
                        <option value="warning">Warning</option>
                        <option value="success">Success</option>
                      </Select>
                    </label>
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      Saved to your own in-app notifications. No SMS or email is
                      sent.
                    </div>
                  </>
                ) : modal === "Create workout" ? (
                  <>
                    <label>
                      Plan name
                      <Input
                        name="name"
                        required
                        minLength={2}
                        maxLength={120}
                        placeholder="e.g. 12-week strength base"
                        autoFocus
                      />
                    </label>
                    <label>
                      Goal
                      <Select name="goal" defaultValue="">
                        <option value="">No specific goal</option>
                        <option>Strength</option>
                        <option>Muscle gain</option>
                        <option>Fat loss</option>
                        <option>Endurance</option>
                        <option>Mobility</option>
                        <option>General fitness</option>
                      </Select>
                    </label>
                    <label>
                      Description
                      <textarea
                        name="description"
                        placeholder="How the plan is meant to be run"
                      />
                    </label>
                    <p>
                      Exercises are added to the plan afterwards. Assign it to a
                      member from the Workouts directory.
                    </p>
                  </>
                ) : modal === "Create diet plan" ? (
                  <>
                    <label>
                      Plan name
                      <Input
                        name="name"
                        required
                        minLength={2}
                        maxLength={120}
                        placeholder="e.g. Lean bulk, 2,600 kcal"
                        autoFocus
                      />
                    </label>
                    <label>
                      Description
                      <textarea
                        name="description"
                        placeholder="Approach, restrictions, meal timing"
                      />
                    </label>
                    <div className="form-row">
                      <label>
                        Daily calories
                        <Input name="calories" type="number" min="0" placeholder="2600" />
                      </label>
                      <label>
                        Protein (g)
                        <Input name="protein" type="number" min="0" placeholder="160" />
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Carbs (g)
                        <Input name="carbs" type="number" min="0" placeholder="280" />
                      </label>
                      <label>
                        Fat (g)
                        <Input name="fat" type="number" min="0" placeholder="70" />
                      </label>
                    </div>
                    <p>Targets are optional. Meals are added to the plan afterwards.</p>
                  </>
                ) : modal === "Assign workout plan" ? (
                  <>
                    <label>
                      Member
                      <Select name="member" required defaultValue={assignTarget}>
                        <option value="">Select a member…</option>
                        {members
                          .filter((m) => m.memberId)
                          .map((m) => (
                            <option key={m.memberId} value={m.memberId}>
                              {memberOption(m)} · {m.plan}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <label>
                      Workout plan
                      <Select name="plan" required>
                        <option value="">Select a plan…</option>
                        {workoutPlans
                          .filter((p) => !p.is_archived)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                              {p.goal ? ` · ${p.goal}` : ""}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <label>
                      Start date
                      <Input name="from" type="date" />
                    </label>
                    <div className="integration-note">
                      <Icon name="settings" size={15} />
                      Any existing active plan ends today, so the member always
                      has one current plan.
                    </div>
                  </>
                ) : modal === "Assign diet plan" ? (
                  <>
                    <label>
                      Member
                      <Select name="member" required defaultValue={assignTarget}>
                        <option value="">Select a member…</option>
                        {members
                          .filter((m) => m.memberId)
                          .map((m) => (
                            <option key={m.memberId} value={m.memberId}>
                              {memberOption(m)} · {m.plan}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <label>
                      Diet plan
                      <Select name="plan" required>
                        <option value="">Select a plan…</option>
                        {dietPlans
                          .filter((p) => !p.is_archived)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                              {p.target_calories ? ` · ${p.target_calories} kcal` : ""}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <label>
                      Start date
                      <Input name="from" type="date" />
                    </label>
                  </>
                ) : modal === "Record measurement" ? (
                  <>
                    <label>
                      Member
                      <Select name="member" required>
                        <option value="">Select a member…</option>
                        {members
                          .filter((m) => m.memberId)
                          .map((m) => (
                            <option key={m.memberId} value={m.memberId}>
                              {memberOption(m)}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <div className="form-row">
                      <label>
                        Date
                        <Input name="date" type="date" />
                      </label>
                      <label>
                        Weight (kg)
                        <Input
                          name="weight"
                          type="number"
                          min="1"
                          step="0.1"
                          required
                          placeholder="72.5"
                        />
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Height (cm)
                        <Input name="height" type="number" min="1" step="0.1" />
                      </label>
                      <label>
                        Body fat (%)
                        <Input name="bodyfat" type="number" min="1" step="0.1" />
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Chest (cm)
                        <Input name="chest" type="number" min="1" step="0.1" />
                      </label>
                      <label>
                        Waist (cm)
                        <Input name="waist" type="number" min="1" step="0.1" />
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Hips (cm)
                        <Input name="hips" type="number" min="1" step="0.1" />
                      </label>
                      <label>
                        Arms (cm)
                        <Input name="arms" type="number" min="1" step="0.1" />
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Thighs (cm)
                        <Input name="thighs" type="number" min="1" step="0.1" />
                      </label>
                    </div>
                    <label>
                      Notes
                      <textarea name="notes" placeholder="Optional context" />
                    </label>
                    <p>
                      Only weight is required. Saving the same member and date
                      twice updates that record instead of adding a duplicate.
                    </p>
                  </>
                ) : modal === "Add exercise" ? (
                  <>
                    <label>
                      Workout plan
                      <Select name="plan" required autoFocus>
                        <option value="">Select a plan…</option>
                        {workoutPlans
                          .filter((p) => !p.is_archived)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <label>
                      Exercise
                      <Input
                        name="exercise"
                        required
                        maxLength={80}
                        placeholder="e.g. Back squat"
                      />
                    </label>
                    <div className="form-row">
                      <label>
                        Day
                        <Input name="day" placeholder="e.g. Day A" />
                      </label>
                      <label>
                        Sets
                        <Input name="sets" type="number" min="1" step="1" placeholder="4" />
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Reps
                        <Input name="reps" placeholder="e.g. 8-10" />
                      </label>
                      <label>
                        Rest (seconds)
                        <Input name="rest" type="number" min="1" step="1" placeholder="90" />
                      </label>
                    </div>
                    <label>
                      Instructions
                      <textarea
                        name="instructions"
                        placeholder="Form cues, tempo, substitutions"
                      />
                    </label>
                    <p>Exercises appear in the order they are added.</p>
                  </>
                ) : modal === "Add meal" ? (
                  <>
                    <label>
                      Diet plan
                      <Select name="plan" required autoFocus>
                        <option value="">Select a plan…</option>
                        {dietPlans
                          .filter((p) => !p.is_archived)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <div className="form-row">
                      <label>
                        Meal
                        <Input
                          name="name"
                          required
                          maxLength={80}
                          placeholder="e.g. Breakfast"
                        />
                      </label>
                      <label>
                        Timing
                        <Input name="timing" placeholder="e.g. 7:30 am" />
                      </label>
                    </div>
                    <label>
                      Foods
                      <textarea
                        name="items"
                        placeholder={"Oats · 60 g\nGreek yoghurt · 150 g"}
                      />
                    </label>
                    <label>
                      Coach notes
                      <textarea name="notes" placeholder="Swaps, prep notes" />
                    </label>
                    <p>
                      One food per line. Add a portion after a middle dot, like
                      &quot;Oats · 60 g&quot;.
                    </p>
                  </>
                ) : modal === "Raise invoice" ? (
                  <>
                    <label>
                      Member
                      <Select name="member" required autoFocus>
                        <option value="">Select a member…</option>
                        {members.map((m) => (
                          <option key={m.memberId} value={m.memberId}>
                            {memberOption(m)}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <div className="form-row">
                      <label>
                        Total (₹)
                        <Input
                          name="total"
                          type="number"
                          min="1"
                          step="1"
                          required
                          placeholder="2500"
                        />
                      </label>
                      <label>
                        Due date
                        <Input name="due" type="date" />
                      </label>
                    </div>
                    <label>
                      Issued on
                      <Input name="issued" type="date" />
                    </label>
                    <label>
                      Notes
                      <textarea name="notes" placeholder="What this bill covers" />
                    </label>
                    <p>
                      The invoice number is assigned automatically. Record a
                      payment against it to settle it.
                    </p>
                  </>
                ) : modal === "Void invoice" ? (
                  <>
                    <label>
                      Invoice
                      <Select name="invoice" required autoFocus>
                        <option value="">Select an invoice…</option>
                        {invoices
                          .filter((i) => i.status !== "void")
                          .map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.invoice_number} ·{" "}
                              {i.member
                                ? `${i.member.first_name} ${i.member.last_name}`.trim()
                                : "Member"}
                            </option>
                          ))}
                      </Select>
                    </label>
                    <p>
                      Voiding keeps the row and its number for your records. It
                      cannot be undone.
                    </p>
                  </>
                ) : modal === "Send reminders" ? (
                  <div className="wa-queue">
                    <p className="wa-counter">
                      <strong>{waSent}</strong> of {waQueue.length} sent
                    </p>
                    {waQueue.length === 0 || waSent >= waQueue.length ? (
                      <p>
                        All reminders opened. WhatsApp keeps a draft for each one, so nothing
                        sends until you press send there.
                      </p>
                    ) : (
                      <>
                        <p>
                          Next: <strong>{waQueue[waSent].name}</strong> ·{" "}
                          {waQueue[waSent].phone}
                        </p>
                        <Button
                          onClick={() => {
                            window.open(
                              waLink(waQueue[waSent].phone, waQueue[waSent].message),
                              "_blank",
                              "noopener,noreferrer",
                            )
                            setWaSent((count) => count + 1)
                          }}
                        >
                          Open WhatsApp for {waQueue[waSent].name.split(" ")[0]}
                        </Button>
                      </>
                    )}
                    <ol className="wa-list">
                      {waQueue.map((row, index) => (
                        <li key={`${row.phone}-${index}`} className={index < waSent ? "is-sent" : ""}>
                          <span>
                            {index < waSent ? "Sent" : `${index + 1}`}
                          </span>
                          {row.name}
                        </li>
                      ))}
                    </ol>
                    <p className="muted">
                      This opens WhatsApp with the message ready. TwoPlus never sends messages
                      on its own.
                    </p>
                  </div>
                ) : module ? (
                  module.columns.map((c, i) => (
                    <label key={c}>
                      {c}
                      <Input
                        required
                        name={`field${i}`}
                        placeholder={`Enter ${c.toLowerCase()}`}
                      />
                    </label>
                  ))
                ) : (
                  <>
                    <label>
                      Name
                      <Input
                        name="name"
                        required
                        placeholder="Enter a name"
                      />
                    </label>
                    <label>
                      Description
                      <textarea
                        name="description"
                        required
                        placeholder="Add details..."
                      />
                    </label>
                  </>
                )}
                {modalError && (
                  // A long form scrolls; bring the error to where the person just tapped.
                  <div className="auth-alert" role="alert" style={{ margin: 0 }} ref={(el) => el?.scrollIntoView({ block: "nearest" })}>
                    {modalError}
                  </div>
                )}
                <div className="modal-footer">
                  {modal === "Send reminders" || modal === "Payment received" ? (
                    <Button secondary={modal === "Payment received"} onClick={() => setModal("")}>
                      {modal === "Payment received" ? "Done" : "Close"}
                    </Button>
                  ) : (
                  <>
                  <Button secondary type="button" onClick={() => setModal("")}>
                    Cancel
                  </Button>
                  {modal === "Archive member" ? (
                    <HoldButton disabled={modalBusy}>
                      {modalBusy ? "Saving…" : "Hold to archive"}
                    </HoldButton>
                  ) : (
                  <Button type="submit" disabled={modalBusy}>
                    {modalBusy
                      ? "Saving…"
                      : modal === "Import members"
                        ? "Import members"
                        : modal === "Add member"
                        ? "Add member"
                        : modal === "Create plan"
                          ? "Create plan"
                          : modal === "Add branch"
                            ? "Add branch"
                            : modal === "Book member"
                              ? "Book member"
                              : modal === "Freeze memberships"
                            ? "Freeze memberships"
                            : modal === "Restore member"
                                ? "Restore member"
                                : modal === "Check in member"
                                  ? "Check in"
                                : modal === "Record payment"
                                  ? "Save payment"
                                : modal === "Settle payment"
                                  ? "Mark as paid"
                                : modal === "Refund payment"
                                  ? "Record refund"
                                : modal === "Check out member"
                                  ? "Check out"
                                  : modal === "Convert enquiry"
                                    ? "Convert to member"
                                    : modal === "Update enquiry"
                                      ? "Update status"
                                      : modal === "Log follow-up"
                                        ? "Save follow-up"
                                        : modal === "Edit plan"
                                          ? "Save plan"
                                          : modal === "Edit employee"
                                            ? "Save employee"
                                            : ["Change role", "Remove access"].includes(modal)
                                              ? modal
                                            : modal === "Invite to app"
                                              ? "Create invite"
                                              : modal === "Create reminder"
                                                ? "Create reminder"
                                                : modal === "Create workout" ||
                                                    modal === "Create diet plan"
                                                  ? modal
                                                  : modal === "Add exercise"
                                                    ? "Add exercise"
                                                    : modal === "Add meal"
                                                      ? "Add meal"
                                                      : modal === "Assign workout plan" ||
                                                          modal === "Assign diet plan"
                                                        ? "Assign plan"
                                                        : modal === "Record measurement"
                                                          ? "Save measurement"
                                                          : modal === "Raise invoice"
                                                            ? "Raise invoice"
                                                            : modal === "Void invoice"
                                                              ? "Void invoice"
                                                              : modal === "Add note"
                                                                ? "Save note"
                                                                : "Save changes"}
                  </Button>
                  )}
                  </>
                  )}
                </div>
              </form>
            )}
          </section>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <Icon name="check" size={16} />
          {notice}
          <button
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}
