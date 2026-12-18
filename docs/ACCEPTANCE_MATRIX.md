# Acceptance matrix

State on branch `premium-ux-pass`, 2026-12-18. One row per PRD scenario (A01 to
A18) plus the two flows added this pass. "DB" means the in-process Postgres
suite (`npm run test:db`, PGlite, every migration applied, two synthetic gyms):
it proves SQL, RLS and RPC behaviour, not PostgREST, Auth or Storage. "Demo"
means clicked through in the browser against the in-memory sample gym. Nothing
below was run against a staging project, and no real device was used.

| ID | Scenario | DB | Demo / UI | Staging | Device | Gap to close |
|---|---|---|---|---|---|---|
| A01 | Signup, staff return, member claim, recovery | Pass (claim) | Not run | Not run | Not run | Real signup and recovery email on a staging project |
| A02 | Register and search a member | Pass | Not run this pass | Not run | n/a | Importer retry on staging |
| A03 | Assign, renew, suspend, archive | Pass | Not run this pass | Not run | n/a | Interrupted renewal through the UI |
| A04 | Collect, part-pay, settle, void (Rs 3,000 fixture) | Pass | Not run this pass | Not run | n/a | Same figures in member view and period report on staging |
| A05 | Check in and out | Pass | Dialog checked at 375px | Not run | n/a | Two-tap check-in through the UI on staging |
| A06 | Enquiry to member | Pass | Not run | Not run | n/a | Retry after a dropped response through the UI |
| A07 | Last seat in a class | Pass (row lock, one connection) | Not run | Not run | n/a | Two real concurrent sessions; PGlite has one connection |
| A08 | Deliver a training programme | Pass | Member app demo workout: start, rest timer, skip | Not run | Not run | Trainer assigns on staging, member logs on a phone |
| A09 | Measurements and photos | Pass (rows) | Not run | Not run | Not run | Storage object upload and delete on staging |
| A10 | Nutrition, run, permissions | n/a (device-local) | Not run | n/a | Not run | Permission denial on a real Android phone |
| A11 | Offline, restart, user switch | Mobile unit tests (outbox, local data) | Not run | n/a | Not run | Airplane-mode replay on a phone |
| A12 | Notifications and tasks | Pass (reminders) | Not run | Not run | n/a | No external channel exists; WhatsApp is a draft only |
| A13 | Reports and role boundaries | Pass | Close day hidden from reception and trainer (unit) | Not run | n/a | Least-privilege reads on staging |
| A14 | Platform operations | Pass | Demo request inbox not rendered (needs admin login) | Not run | n/a | Admin login on staging |
| A15 | Export and delete | Pass | Not run | Not run | Not run | Member export on staging |
| A16 | Device and store candidates | n/a | n/a | n/a | Not run | Android bundle exports; no APK installed this pass |
| A17 | Import, receipt, invite, support, scheduled reminder | Partial (invites, receipts numbering) | Not run | Not run | n/a | Scheduled reminder does not exist |
| A18 | Restore drill | n/a | n/a | Not run | n/a | Restore into an isolated project |
| New | Website demo request to operator inbox | Pass (5 tests) | Form layout and validation at 390 and 1440 | Not run (0038 not live) | n/a | Apply 0038, submit one request on twoplus.fit |
| New | Close day | Pass (4 tests) | Record Rs 1,500 cash, count Rs 1,300, short by Rs 200, closed | Not run (0039 not live) | n/a | Apply 0039 |

## Suites run on 2026-12-18

- `npm run test:db`: 103 passed.
- `npm run test:unit`: 50 passed.
- `npm run check` (build and lint): 0 errors.
- Playwright, offline specs only (`home-path`, `outbox`, `workout-stats`,
  `attempt-limit` with `--no-deps`): 25 passed. The other specs sign in to the
  configured Supabase project and write rows, so they were not run against the
  live project.
- `mobile`: `npm test` 90 passed, `tsc --noEmit` clean, Android bundle exports.
