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
