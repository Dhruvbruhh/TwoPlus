# Baseline audit (14 Dec 2026)

Starting point for the production-launch brief. Every status below comes from
the repository on branch `premium-ux-pass`, the migration files
(`0001`-`0025`) and commands run on this machine. "Unverified" means it may
work but nothing here proves it.

## Gates at baseline

| Gate | Result |
| --- | --- |
| `npm run build` (tsc + vite) | pass |
| `npm run test:db` (PGlite, real migrations) | 25/25 pass |
| `npm run test:unit` | 19/19 pass |
| `npm run lint` (oxlint) | 22 warning lines, no errors |
| `npm test` (Playwright) | not run: needs live credentials and a dev server |

## Architecture as found

- Web CRM: Vite + React SPA (`src/`), served as a Cloudflare Worker (`gymos`,
  assets only, no server code). `vercel.json` is still present as the old host.
- Member app: Expo React Native (`mobile/`), signed Android APK/AAB built.
- Backend: Supabase (Postgres + RLS + RPCs + Auth + Storage). No server of our
  own, so nothing can hold a secret except Supabase itself.
- Tenancy: every gym table carries `organization_id`; every policy resolves the
  caller through `org_has_role()`. Roles: owner, manager, trainer, receptionist,
  finance. Suspension makes a workspace read-only through the same check.

## Module status against the brief

| Area | Status | Evidence / gap |
| --- | --- | --- |
| Platform administration | Works | `SuperAdmin.tsx`; platform tables reachable only through security-definer RPCs |
| Owner dashboard | Works | `SummaryBoard` figures come from records; verified at 400 px |
| Branch manager / branch isolation | **Partial** | `branches` table and `branch_id` on some rows, but RLS is organization-level only: a manager can read every branch |
| Receptionist / trainer views | Partial | Roles exist; per-role screen scoping unverified |
| Members (CRUD, import, export) | Works | owner journey + `member-import.test.mjs` |
| Membership plans, renewal, expiry | Works | `renew_membership` (idempotent, 0018) |
| Freeze / pause / resume | **Missing** | status `frozen` allowed, no workflow or expiry extension |
| Upgrade / downgrade, discounts, grace period | **Missing** | |
| Attendance (manual check-in) | Works | QR unverified; biometric boundary missing |
| Leads / enquiries | Partial | enquiries + `convert_enquiry`; no sources, stages, lost reasons |
| Payments (manual record, dues) | Works | `record_payment` idempotent; `provider` refuses anything but `manual` |
| Online gateway (Razorpay/Cashfree) | **Missing** | no server to create orders or verify webhooks |
| GST invoicing | **Missing** | no GSTIN, CGST/SGST/IGST fields |
| Staff, roles | Works | |
| Payroll | **Missing** | no tables; module renders a "not stored" notice |
| Classes and booking | Partial | `book_class` enforces capacity; no waitlist; concurrency untested |
| Analytics | Partial | real figures; MRR, retention, branch comparison absent |
| Member fitness app | Works | workouts, PRs, muscle map, measurements, photos, CSV import |
| Community chat | Missing | announcements only |
| WhatsApp / SMS / email / push | Missing | no providers; UI says nothing was sent |
| SaaS subscription entitlements | Partial | `max_members` enforced on insert; billing state unverified |

## What blocks a controlled pilot

1. **Branch isolation** if multi-branch is sold: today any staff role sees all
   branches of its gym.
2. **No verified online payments.** Manual recording is honest and works; a
   pilot can run on it if online collection is not promised.
3. **Live database behind the repo.** Migrations after the last applied one
   have not been pushed (owner action: credentials are not on this host).
4. **No GST invoices** if pilot gyms need tax invoices.
5. **Legal**: DPDP review of `/privacy` and `/terms`; licence choice.

## Plan, in risk order

1. Two-org, all-role isolation test suite in the PGlite harness; fix gaps with
   forward migrations.
2. Payment boundary: Worker API for gateway orders, signed-webhook verification,
   idempotent event table; payment marked paid only from a verified event.
3. GST invoicing fields and server-side tax split.
4. Membership lifecycle: freeze/resume with expiry extension, upgrade/downgrade.
5. Class waitlist and a booking concurrency test.
6. Lead pipeline: sources, stages, lost reasons.
7. Payroll tables behind owner/finance-only policies.
8. Required documentation set and the GO/NO-GO report.
