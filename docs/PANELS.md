# Owner and coach panels

TwoPlus has one workspace, two working views. The owner runs the gym. A coach
sees only their own members and training. The same screens serve both, with
navigation and route guards deciding what each role can open.

## Owner panel (role `owner`)

Managers see the same panel minus billing settings. The owner home is the
Overview screen:

- **Today's check-ins** opens Attendance.
- **Active members and expiring in 7 days** open the member directory, already
  filtered.
- **Overdue dues** opens pending payments.
- **Collected this month vs last month**, new enquiries and expenses this month
  open Reports, Enquiries and Expenses.
- **Needs attention** is generated from records, never typed. It lists:
  - memberships expiring in the next 7 days or already expired,
  - members with a pending payment,
  - enquiries with no follow-up for 48 hours,
  - members with no visit for 14 days, or no visit since joining after 14 days.

Each row has a one-click action. Renew opens the renewal form, Record payment
opens the payment form with the member selected, Mark contacted updates the
enquiry, and WhatsApp opens `wa.me` with a prefilled message and the member's
phone. **Send all reminders** queues every renewal, dues and absence reminder
and opens them one at a time with a counter. No WhatsApp API or paid messaging
service is used.

The owner also gets Members, Plans and memberships, Payments and invoices,
Enquiries and follow-ups, Expenses, Payroll, Trainers and staff, and Reports.
Payroll is open to the owner and finance only. Reports
shows monthly collections, pending dues, expenses, visits, renewals and new
members, plus attendance by day for the last 60 days. Both tables export to CSV.
Settings holds the gym name, logo URL, phone and address, all editable later. A brand new gym sees a three-step checklist on the home screen:
add plans, add coaches, import members through the existing CSV import. The
checklist disappears once members exist.

## Coach panel (role `trainer`)

A coach sees only members assigned to them. Finance, staff, enquiries, reports
and settings are removed from the navigation and the routes are guarded: opening
one by URL redirects to Overview and explains that the area is for the owner.

The coach home shows:

- today's classes and PT sessions, with one-tap **Mark attended** for each
  booking,
- their members who checked in today,
- their members absent for 7 or more days, with a WhatsApp action,
- memberships ending in the next 14 days, framed as a plan review,
- a member list with **Workout** and **Diet** assignment shortcuts.

The member detail drawer shows attendance, the assigned workout and diet plan,
measurements and progress, and notes. A coach can assign or change workout and
diet plans, record measurements and add internal notes. Renewal, payment,
billing and archive controls are hidden. The database policies in migration
`0023_panels.sql` allow a trainer to read and write internal notes.

## Goals and safety

Every member can carry one goal from nine built-in presets: Fat loss, Muscle
building, Strength, General fitness, Beginner, Endurance, Weight gain,
Senior / mobility, and Post-injury rehab (light). The presets live in
`src/lib/goal-presets.ts`; the safety rules live in `src/lib/safety-rules.ts`.

- The goal picker is on Add member and Edit member, and on the **Goal & safety**
  form in the member drawer so a coach can edit it too. The goal shows as a badge
  on the member card and in the drawer, and the member list can be filtered by
  goal.
- **Apply preset plan** in the drawer creates the member's workout and diet from
  the template using the normal plan APIs. The coach can edit both afterwards.
  If the member already has an active plan, the app asks before replacing it.
- The owner Overview shows **Members by goal** counts. The coach home groups the
  coach's own member list by goal.
- Health flags are multi-select: knee pain, lower back pain, shoulder injury,
  high blood pressure, diabetes, heart condition, osteoporosis, pregnancy,
  recent surgery and asthma. Age bands come from date of birth: Teen (under 18),
  Adult (18-49), 50-64, 65+.
- Applying a preset filters avoided exercises and swaps them for a safer option.
  The drawer lists exactly what changed. Adding an exercise to a plan warns, but
  does not block, when a member on that plan has a matching flag, and names the
  safer swap.
- Heart condition, pregnancy, recent surgery or 65+ starting out shows a
  **Doctor clearance recommended** badge. A clearance date can be recorded on the
  member.
- The member drawer has a Safety card with the age band, flags, what to avoid,
  safer swaps, intensity caps and must-do notes. This is general fitness
  guidance, not medical advice.

## Demo mode

Two buttons on the login page start the demo:

- `/demo?role=owner`
- `/demo?role=coach`

The demo runs entirely in the browser. It swaps the data source in
`src/lib/data.ts` for the in-memory sample gym in `src/lib/demo.ts`, so the
screens are the production screens, not copies. The sample includes about 40
members, 3 coaches, 4 plans, payments and attendance across 60 days, several
enquiries, classes, workout and diet plans, and a few overdue records. Dates are
relative to today, so the pitch always has check-ins and renewals to show.

Writes change memory only. Nothing is sent to Supabase. A **Demo data** banner
appears on every screen with **Exit demo**, which clears the demo flag and
returns to the login page. Reloading keeps the demo role for the tab; closing the
tab or exiting resets the sample.

## What the gym fills in later

1. Apply `supabase/migrations/0023_panels.sql` once. It adds the optional
   organization `logo_url` column and lets trainers record member notes. The app
   saves the rest of the gym profile even before the column exists.
2. Apply `supabase/migrations/0024_member_goals.sql` once. It adds the optional
   `goal`, `health_flags` and `clearance_date` columns and the narrow
   `set_member_safety` RPC, which lets a trainer edit goal and safety fields on
   their own members. Without it the app still runs; goal and safety fields are
   simply not persisted.
3. In Settings, set the gym name, phone, address and logo URL.
4. In Memberships, create the real plans with duration and price.
5. In Trainers and staff, add coaches, then assign members to a coach from Edit
   member. A coach login must be linked to the staff record (linked by user id)
   or their panel starts with no members.
6. Import members through Members > Import CSV, or add them one by one. Phone
   numbers must include the country code for WhatsApp links to work.

## Mobile layout (web)

The web app is usable from 360px up; the desktop layout is unchanged at 768px
and wider.

- **Navigation.** Below 768px the fixed side rail is replaced by a bottom tab
  bar. Owner: Home, Members, Money, Reports, More. Coach: Home, Members,
  Sessions, More. The active tab follows the open module. More opens a sheet
  listing every section the role can reach, so no page is desktop-only. The bar
  respects `env(safe-area-inset-bottom)` and page content carries the same
  padding, so the last row is never hidden behind it.
- **Headers.** The category strip under the unified header scrolls sideways
  with touch, and every category is also in the More sheet.
- **Tables.** At 640px and below, tables fold into labelled cards
  (`data-label` per cell). From 641 to 767px they scroll inside their own
  container with the first column pinned. The page itself never scrolls
  sideways.
- **Dialogs and the member drawer.** On phones both become full-screen sheets.
  The title and close button stay pinned at the top, the action buttons stay
  pinned at the bottom, and the height follows the visual viewport so the
  keyboard never covers the focused field. The drawer header stays visible
  while the record scrolls.
- **Forms.** One column, labels above fields, 16px controls (no iOS zoom),
  correct `type` (tel, email, number, date) and `inputmode` where relevant.
- **Touch.** Primary actions sit at full width within thumb reach. Buttons,
  tabs, and icon controls are at least 44px tall. Nothing needs a swipe: the
  drawer and dialogs all open by tap, and the bottom bar never hides a section.
  The workspace removal control stays a deliberate slide (or keyboard
  Left/Right/End) so a destructive action cannot be triggered by one tap.
- **Content.** Stats stack in one or two columns, SVG charts scale to their
  container, long names truncate with an ellipsis, and type and spacing use the
  existing clamp() and CSS variables.
- **Motion and theme.** The bar and sheet entrances are skipped under
  `prefers-reduced-motion: reduce`. Viewport meta and theme-color are set in
  `index.html`.

Checked at 360, 375, 414 and 768px on the owner and coach demos: every module
reports `document.documentElement.scrollWidth <= window.innerWidth`, with no
console errors.

## Verification

From the repo root:

```
npm run build
npm run lint
npm run test:unit
npm run test:db
```

`tests/panels.test.mjs` covers role gating (a trainer cannot open finance or
admin routes) and the needs-attention generator (expiry, dues, 48-hour
follow-up, 14-day absence, frozen and converted records excluded).

`tests/goals.test.mjs` checks that every goal preset has a valid workout and
diet template, that every safety rule's avoid list and swaps name real preset
exercises, that age bands are correct, and that a 65+ member with osteoporosis
gets a plan with no avoided exercise.

## Known limits

- WhatsApp links open the chat; the app cannot prove the message was sent.
- The demo resets on reload from the seed, so it is a sales tool, not storage.
- A plan assignment row carries the member's name, so the member drawer matches
  the assigned plan by full name. Renaming a member updates the member record
  but not an already saved assignment display until it is reassigned.

## Diet preference

Each member has a diet preference: Vegetarian, Non-vegetarian, Eggetarian or Vegan. Set it in Add member, Edit member or Goal & safety. Apply preset plan uses it (veg and non-veg come from the preset, eggetarian uses the egg meal when it has no meat or fish, vegan swaps dairy and honey for soy, tofu and peanut butter). Owner home shows counts; the member list filters by it. Needs migration 0025_member_diet_preference.sql; without it the preference is skipped and everything else saves.

