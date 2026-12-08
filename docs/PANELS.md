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
Enquiries and follow-ups, Expenses, Trainers and staff, and Reports. Reports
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
2. In Settings, set the gym name, phone, address and logo URL.
3. In Memberships, create the real plans with duration and price.
4. In Trainers and staff, add coaches, then assign members to a coach from Edit
   member. A coach login must be linked to the staff record (linked by user id)
   or their panel starts with no members.
5. Import members through Members > Import CSV, or add them one by one. Phone
   numbers must include the country code for WhatsApp links to work.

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

## Known limits

- WhatsApp links open the chat; the app cannot prove the message was sent.
- The demo resets on reload from the seed, so it is a sales tool, not storage.
- A plan assignment row carries the member's name, so the member drawer matches
  the assigned plan by full name. Renaming a member updates the member record
  but not an already saved assignment display until it is reassigned.
