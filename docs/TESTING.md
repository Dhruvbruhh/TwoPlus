# Testing

The database tests run against an in-process Postgres (PGlite) with every
migration applied in filename order. They do not need Supabase credentials.

## Commands

| Command | What it does | Last result |
| --- | --- | --- |
| `npm run test:db` | `node --test supabase/tests/*.test.mjs`. Applies all 37 migrations in a fresh PGlite database and runs every SQL and RLS scenario. | 92 tests, 92 pass |
| `npm run test:unit` | `node --test tests/*.test.mjs`. Pure unit tests, including the Razorpay signature helper. | 24 pass |
| `npm run lint` | oxlint | not run in this pass |
| `npm run build` | `tsc -b && vite build` | pass |
| `npm test` | Playwright browser suite. Needs a dev server and live test credentials. Not run in this pass. | not run |

`npm run test:db` takes about 20 seconds on this machine. Some suites build a
fresh database each, so PGlite work dominates the time.

## Database test files

| File | What it proves |
| --- | --- |
| `acceptance.test.mjs` | The main PRD acceptance scenarios across every role: claim, register, renew, money, check-in, conversion, booking, training, privacy, reminders, platform admin, deletion. |
| `baseline-0017.test.mjs` | Reproduces four defects on the 0017 schema, so the 0018 fixes are shown to fix something real. |
| `gst.test.mjs` | Tax-inclusive GST splits: CGST/SGST, IGST, odd totals, rate rules, role checks, GSTIN shape, owner-only GSTIN. |
| `isolation.test.mjs` | Every table with an `organization_id` hides gym A rows from gym B and from anonymous callers; trainer sees no money; members stay in their gym. |
| `lifecycle.test.mjs` | Freeze and resume extend `end_date` by the frozen days; class waitlist, promotion when a member or staff cancels, and who may change a queue; role and capacity refusals. |
| `payment_gateway.test.mjs` | The payment boundary: no authenticated intent write, service-role intent, signed webhook records one payment, replay and wrong amount are rejected. |
| `transactional_ops.test.mjs` | Replay binding on renewal, invoice counter under a lock, atomic conversion rollback, role limits. |
| `leads.test.mjs` | Follow-ups, trial booking, lost reason, funnel counts, role refusals and cross-gym assignment refusal. |
| `payroll.test.mjs` | Salary and payroll privacy by role, idempotent generation, own-entry read, draft to approved to paid flow. |

`harness.mjs` holds the PGlite setup, the platform schema stub and the `as()`,
`user()` and `admin()` helpers. `platform_admin_auth.sql` is a helper SQL file.

## Browser and unit tests

- `tests/*.spec.ts` are Playwright specs: owner journey, member app, money,
  screens, security journey, auth, contrast, home path, outbox, goals, diet,
  panels, workout stats, error boundary.
- `tests/*.test.mjs` are Node unit tests: member import, money formatting,
  goals, diet preference, panels, Razorpay signature.
- Playwright needs `tests/auth.setup.ts` to sign in with a real account, so it
  cannot run without credentials.

## Honest limits

- PGlite is a single connection. It cannot prove behaviour under real
  concurrency. The booking path uses `FOR UPDATE`, and the waitlist test shows
  the logic, but this is not a load test.
- The database tests prove SQL, RLS and RPC behaviour. They do not prove
  PostgREST, GoTrue, Storage or the Worker runtime.
