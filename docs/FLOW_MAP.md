# Flow map: the 50 journeys of the v2 brief

Branch `premium-ux-pass`, 2026-12-18. Workspace routes are
`/app/<category>/<module>`; the member app is Expo (`mobile/app`). Status uses
what the code has and what was run, not what a screen suggests:

- **Built**: route and server path exist, and a test or a browser run covered it this pass or earlier (see `ACCEPTANCE_MATRIX.md`).
- **Built, not re-run**: route and server path exist; not exercised in this pass.
- **Partial**: some of the sequence exists; the gap is named.
- **Missing**: no server path. Not claimed anywhere public.

| ID | Roles | Entry route | Server path | Status | Gap or edge case to verify |
|---|---|---|---|---|---|
| S01 | Visitor | `/` nav "Request a demo" to `#talk` | `submit_demo_request` | Built (390 and 1440) | Keyboard-open reachability on a real phone |
| S02 | Any | `/login`, then `homePathFor` | Auth, `list_org_members` | Built (Playwright `home-path`) | Live sign-in not run this pass |
| S03 | Visitor | `#talk` form, double submit | `client_request_id` unique | Built (DB test) | Poor-signal retry in a browser |
| S04 | Visitor | `/demo?role=owner`, Exit demo | In-memory `demoApi` | Built | No reset button inside the demo; exit and re-enter resets |
| S05 | Visitor | `/` pricing and FAQ sections | none | Partial | Plan choice is not carried into the demo form |
| S06 | Visitor | `*` 404, `/privacy`, `/terms` | none | Built, not re-run | Share image and sitemap not re-checked |
| D01 | Owner | `/signup`, then `/onboarding` | `create_organization` | Built, not re-run | Resume after a dropped setup on staging |
| D02 | Owner | `people/trainers-staff` | `create_staff_invite`, `accept_staff_invite`, `revoke_staff_invite` | Built (DB) | Real invite email untested (user-only) |
| D03 | Reception | `people/members`, Import CSV | `create_member` per row, phone/code skip | Built (browser this pass) | Rejected rows now download as CSV; no column-mapping step, headers are matched by name |
| D04 | Reception | `people/members` search | `list_org_members` | Built, not re-run | Back does not restore scroll position |
| D05 | Reception | Add member, optional plan | `create_member`, then plan | Built, not re-run | "Member saved, plan failed" copy not verified |
| D06 | Reception | `operations/attendance`, Check in member | check-in RPC, one open visit | Built (DB, dialog at 375) | Next-person flow after check-in |
| D07 | Reception | Check in an expired or frozen member | plan state shown | Partial | No explicit "who can resolve" line |
| D08 | Reception | `growth/enquiries`, follow-ups | `book_trial`, `schedule_follow_up`, `convert_enquiry` | Built (DB) | |
| D09 | Manager | `finance/memberships` plans | `createPlan`, `updatePlan` | Built, not re-run | Joining fee shown separately? To check |
| D10 | Reception | Renew | `renew_membership` (replay safe) | Built (DB) | Date policy line in the dialog |
| D11 | Manager | Freeze, resume | `freeze_membership`, `resume_membership` | Partial | Upgrade and cancel have no RPC: Missing |
| D12 | Reception, finance | `finance/payments` record payment | `record_payment`, pending vs confirmed | Built (DB A04) | Receipt share on phone |
| D13 | Owner, manager, finance | Payments, Refund payment; Invoices, Void | `refund_payment` (0041), `voidInvoice` | Partial (refund: DB tests and demo) | Whole-payment refunds only; partial refund needs a refunds table. Void has no reason field |
| D14 | Owner | `finance/close-day`, `finance/expenses`, `growth/reports` | `close_day`, `day_close_summary` | Built (DB, browser) | Export after reload |
| T01 | Trainer | `/app` overview | trainer role reads | Built (DB A13) | Unlinked-trainer message |
| T02 | Trainer | `schedule/workouts` | `createWorkoutPlan`, `assignWorkoutPlan` | Built (DB A08) | Draft kept on error |
| T03 | Trainer | Replace programme | assign again | Partial | Which version an active session uses is not shown |
| T04 | Trainer | `schedule/diet-nutrition` | `createDietPlan`, `assignDietPlan` | Built, not re-run | |
| T05 | Trainer | `schedule/classes-pt` | `createClass`, bookings, waitlist | Partial | Reschedule and cancel-class with affected bookings not built |
| T06 | Trainer | Member profile notes | `addInternalNote` | Built, not re-run | Measurement unit edits |
| M01 | Member | `/join`, then `/member` claim | `claim_member_account` | Built (DB A01) | |
| M02 | Member | `/forgot-password`, `/reset-password` | Supabase Auth | Built, not re-run | Expired link copy on a real email |
| M03 | Member | app `(tabs)/index` | local plus server | Partial | Resume-workout card state on Today to check |
| M04 | Member | Profile plan | read only | Partial | Renewal request has no recipient flow |
| M05 | Member | `/member` dues, pay online | Razorpay (secrets not set) | Partial | Online pay needs Worker secrets (user-only) |
| M06 | Member | visits list | read only | Partial | No "report a discrepancy" route |
| M07 | Member | `(tabs)/train` classes | `class_seats` | Built, not re-run | Filters by trainer |
| M08 | Member | Book last seat | `book_class` row lock | Built (DB A07) | Two real sessions |
| M09 | Member | Cancel booking | `cancel_class_booking` | Built (DB) | Offline pending label |
| M10 | Member | `workout` | sets per exercise | Built (DB A08, demo) | |
| M11 | Member | Background during rest | timer from start time | Partial | Real lock-screen test needs a device |
| M12 | Member | Offline logging | outbox | Built (mobile unit tests) | Airplane mode on a device |
| M13 | Member | Finish partial workout | session finish | Built, not re-run | |
| M14 | Member | Measurements | member rows | Built (DB A09) | |
| M15 | Member | Progress photo | storage plus row | Partial | Storage object delete on staging |
| M16 | Member | `(tabs)/nutrition` | device local | Partial | Photo analysis availability to verify |
| M17 | Member | Water around midnight | device local | Built, not re-run | |
| M18 | Member | `run` | foreground GPS | Partial | Device only |
| M19 | Member | Reminder or update | reminders read | Built (DB A12) | No push delivery (package not installed) |
| M20 | Member | Profile, export, delete, sign out | `exportMyData`, `delete_my_account`, wipe on sign-out | Built (DB A15) | Account switch on a device |
| O01 | Platform admin | `/super-admin` Demo requests | `admin_update_demo_request` | Built (DB) | Provision from a lead is a separate step |
| O02 | Platform admin | `/super-admin` plans, subscriptions | `admin_list_plans` | Partial | Platform invoice ledger to check |
| O03 | Platform admin | Suspend, reactivate | admin RPCs | Built (DB A14) | Staff return after reactivation on staging |
| O04 | Platform admin | Support case | none found | Missing | No support-case table |

## Dead ends and gaps found

1. Membership upgrade and cancel have no server path (D11). Refunds are whole-payment only (D13).
2. No support-case flow for operators or members (O04, M06).
3. The member's renewal request has no recipient (M04).
4. Class reschedule or cancel does not notify or rebook affected members (T05).
5. Back from a member profile on a phone does not restore the list scroll (D04).

Each is a separate task. None is presented as built.
