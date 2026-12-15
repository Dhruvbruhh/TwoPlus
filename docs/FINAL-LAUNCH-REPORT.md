# Final launch report

Date: 14 December 2026. Branch: `premium-ux-pass`. This report covers the
production-readiness pass that started from `docs/BASELINE-AUDIT.md`.

## Work completed this pass

| Commit | Change |
| --- | --- |
| `cf9b34f` | Baseline audit for production launch; `workers.dev` kept enabled |
| `81a4530` | Exhaustive cross-tenant isolation probe at the database layer |
| `3b20d4a` | Verified Razorpay boundary: Worker routes, signed webhook, idempotent ledger |
| `969cbf4` | GST invoicing: GSTIN, plan slabs, CGST/SGST vs IGST split |
| `51e5f43` | Membership freeze/resume and class waitlist with promotion |
| `f6dadc5` | Lead pipeline (follow-ups, trials, lost reasons, funnel) and private payroll |

The payroll, GST and waitlist screens and the Pay now checkout were added afterwards.

Migrations added: 0026 to 0037. Existing migrations were not
edited.

## What was tested

| Check | Result |
| --- | --- |
| `npm run test:db` (all migrations, PGlite) | 92 tests, 92 pass, 0 fail |
| `npm run build` (tsc + vite) | pass |
| `npm test` (Playwright) | not run, needs live credentials and a dev server |
| `npm run test:unit` | 41 tests, 41 pass, 0 fail |
| `npm run lint` | not run in this pass |

The 92 database tests include the new isolation, gateway, GST, lifecycle, lead
and payroll suites. `docs/TESTING.md` lists each file and what it proves.

## Credentials required for launch

Names only. Values are never in this repo.

- Worker secrets: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
  `RAZORPAY_WEBHOOK_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`.
- Build variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- Owner-held: Supabase database password and access token, Cloudflare account.
- Store builds: Android keystore and Apple signing credentials, held by the
  owner outside the repo.

## Risks

- Online payments are not proven. The member page can open Razorpay Checkout,
  but no sandbox order or payment has been completed.
- A double payment on two open checkouts is possible and needs a manual refund.
- Migrations 0026 to 0037 are not on the live database. Branch isolation is not
  implemented. The custom domain is not attached.
- Playwright has not run on this pass, so no browser flow is proven by a test.

## Verdict

Verdict: NO-GO for paid public launch until the RELEASE_CHECKLIST items are done;
GO for a supervised pilot with offline/manual payments.

Why:

- The payment path is built and unit-covered, but no live sandbox payment has
  completed. A paid launch needs one.
- The database layer is strong: 92 of 92 tests pass, including tenant isolation
  across every org-scoped table and salary privacy by role.
- Follow-up history and the lead funnel are database and RPC only. GST, payroll,
  waitlist, freeze, trials and lost reasons have screens.
- The live database has not received 0026 to 0037, so the current production data
  does not have these features at all.
- Manual and offline payments work today and do not depend on any of the
  unproven parts, so a supervised pilot can run now.
