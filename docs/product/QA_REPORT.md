# QA report

Branch `premium-ux-pass`, at commit `7e0f6ef` and later. Date: 2026-12-19.
This lists only checks that were actually run. Anything not run is marked NOT RUN.

## Automated tests

| Suite | Command | Result | What it covers |
|-------|---------|--------|----------------|
| Database (PGlite) | `npm run test:db` | 106/106 pass | RLS tenant isolation, roles, payments, refunds (0041), demo requests (0038), close day (0039), advisor hardening (0040) |
| Web unit | `npm run test:unit` | 51/51 pass | Import parsing and rejected-row CSV, money and date helpers |
| Mobile unit | `cd mobile && npm test` | 90/90 pass | Member app logic, offline outbox, workout stats |
| Build and lint | `npm run check` | 0 errors | Type check, Vite build, oxlint (warnings only, pre-existing) |
| Mobile type check | `cd mobile && npx tsc --noEmit` | clean | Expo app types |
| Android bundle | `npx expo export -p android` | builds (5.6 MB Hermes) | The JS bundle compiles; not a device test |
| Playwright, offline specs | `npx playwright test home-path outbox workout-stats attempt-limit --no-deps` | 25/25 pass | Demo-mode flows in a real browser |
| Playwright, live specs | needs a real Supabase login | NOT RUN | Signup, invite, live payments |

## Browser checks (demo mode, dev server)

| Check | Width | Result |
|-------|-------|--------|
| Members filter chips and select are at least 44px | 375px | Pass |
| Check-in dialog fits without sideways scroll | 375px | Pass |
| Homepage has no sideways scroll | 375px | Pass |
| Import: "Download rows with errors" gives a CSV of bad rows | desktop | Pass |
| Demo request: a retry keeps the same request id; an edit after a failure gets a new id | desktop | Pass |
| Refund dialog records a refund, and the payment row shows Refunded | desktop | Pass |
| Close day shows "Not saved yet", the cash difference, and "(cannot undo)" | desktop | Pass |

## Reviews by other agents (each finding checked by hand)

| Source | Finding | Outcome |
|--------|---------|---------|
| OpenCode diff review | Demo form reused the request id after the user edited the form | Fixed in `7d7910d` |
| Freebuff, close-day copy | Five wording points | Four applied in `b139714`; one was wrong (refunds are already left out of the total) |
| Freebuff, demo form edge cases | Server cut an 11-digit typo down to a different 10-digit number | Fixed in `7e0f6ef`, with a test. Hindi digits now accepted |

## Not covered

- Real Android and iOS devices: NOT RUN. Only the bundle compiles.
- Razorpay live payment and webhook: NOT RUN. Needs the owner's keys on the Worker.
- Email signup and staff invite on the live site: NOT RUN.
- Migrations 0038 to 0041 on the live database: NOT APPLIED. Tested only in PGlite.
- Usability with real gym staff: NOT RUN. Script ready in `docs/product/USABILITY_SCRIPT.md`.
- Load and performance testing: NOT RUN.
- Screen reader pass: NOT RUN. Only checks for focus, Escape and labels were done.

## QA pass on `feat/product-upgrade`, 2026-12-20 (after stages 0 to 6)

Gates at `f3eaabd`: `npx tsc -b` 0, lint 0 errors, `npm run test:unit` 60/60, `npm run test:db` 110/110, `npx vite build` 0, mobile `tsc` clean, mobile `npm test` 110/110.

Walked in demo mode on the dev server, 375x812 and 1280x720:

| Journey | Result |
|---|---|
| Needs attention > Record payment > Mark as paid > Escape | Pass. Row leaves the list (17 to 16), receipt dialog closes on Escape |
| Tab bar Home > scroll > Check-in | **Bug, fixed** (`b2b7c2b`): new section opened mid-list at the old scroll offset, hiding the search. Now starts at the top |
| Check in member | **Bug, fixed** (`b2b7c2b`): any member with an unclosed past visit was refused ("already has an open check-in"), with the error off-screen below the list. Real database had the same rule (`attendance_open_checkin_idx`, one open visit per member, ever). Migration 0042 closes visits older than 3 hours on the next check-in; shown as "Not checked out". Picker marks members checked in within 3 hours and disables them; the error scrolls into view. 4 new PGlite tests |
| Add member | **Friction, fixed** (`f3eaabd`): email was required (walk-ins often have none) and expiry had to be counted by hand. Email optional; picking a plan or changing the start date fills expiry with start + plan days. Unit test for month and year ends |
| Payments page at 1280 | Pass: 98 records render. Screenshots taken mid-entrance look empty; computed opacity is 1 |

Not run in this pass: live accounts, real devices, screen reader, the member app.
Migration 0042 is not on the live database.

## Redesign pass, 2026-12-20 (commit `2ece555`)

Gates: `npx tsc -b` 0, `npm run lint` exit 0 (no warnings in changed files), `npm run test:unit` 60/60.

| Check | Result |
|---|---|
| Attendance (demo, 780 visits) at 1280x720 | **Fixed**: 8,784 DOM nodes before, 1,306 after. Shows 100 rows and "Show all 780"; pressing it renders 780 |
| Row entrance animation | **Fixed**: stagger capped to 12 rows. Before, the last row started about 27 s after load |
| Stat figures for screen readers | **Fixed**: digit strip `aria-hidden`, plain figure in `.sr-only` (computed: position absolute, 1 px). Enquiries funnel reads 2, 2, 0 |
| Settings > Appearance copy | **Fixed**: removed mention of the photo backdrop. Now states the mode is saved for the gym and only the owner changes it (checked against `src/lib/theme.tsx`) |
| Failed network requests on Enquiries | 0 |
| Console | One `leftUnrecorded is not defined` render error, marked "from an earlier page load" during a hot reload while `b2b7c2b` was landing. The symbol is imported in the current file; not seen after reload |

Not run: screen reader by hand, live accounts, Playwright e2e (needs credentials and writes rows), mobile app in this pass.
