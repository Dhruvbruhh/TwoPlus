# Project audit

Drafted by OpenCode (deepseek-v4.1-flash-free), then checked and corrected by Claude against the code.

Date: 19 Dec 2026. Inputs: the six docs named in the brief. No code was read or run by the drafter. Test status on current HEAD is in `docs/product/QA_REPORT.md`: database 106/106, unit 51/51, mobile 90/90, check 0 errors. Where docs disagree, the conflict is named in section 4.

## 1. What exists and works

- Architecture: Web CRM is a Vite + React SPA served as a Cloudflare Worker (assets only). Member app is Expo React Native under `mobile/`, signed Android APK/AAB built. Backend is Supabase (Postgres, RLS, RPCs, Auth, Storage). No server of our own. (docs/BASELINE-AUDIT.md)
- Tenancy: every gym table carries `organization_id`; policies resolve the caller through `org_has_role()`. Suspension makes a workspace read-only through the same check. (docs/BASELINE-AUDIT.md)
- Platform admin: `SuperAdmin.tsx`; platform tables reachable only through security-definer RPCs. Demo requests inbox under `/super-admin`. (docs/BASELINE-AUDIT.md, docs/KNOWN_LIMITATIONS.md)
- Core CRM: owner dashboard figures from records, member CRUD, import and export, membership plans, renewal and expiry (`renew_membership` idempotent, 0018), manual check-in, manual payments and dues (`record_payment` idempotent, `manual` provider only), staff and roles. (docs/BASELINE-AUDIT.md)
- Gates at baseline (14 Dec 2026): `npm run build` pass, `npm run test:db` 25/25, `npm run test:unit` 19/19, `npm run lint` 22 warnings and 0 errors, Playwright not run. (docs/BASELINE-AUDIT.md)
- Later state (17 to 18 Dec 2026): migrations 0001 to 0037 applied live; freeze and resume with 0028; class waitlist; GST second step; Razorpay Pay now button when Worker reports it configured; payroll tables; close day (0039); demo request inbox. (docs/KNOWN_LIMITATIONS.md)
- Member app: workouts, PRs, muscle map, measurements, photos, CSV import. (docs/BASELINE-AUDIT.md)
- Member parity: native and web share sign-in, claim, payments, attendance, plans, set logging, class booking, measurements, photos, offline reads and writes, export, account deletion. Native only: weight trend, coach insights, trainer contact, device-local nutrition and water, run tracking, announcements, training preferences, per-account cache wipe. (docs/FEATURE_MATRIX.md)
- Backup restore rehearsal passed on 2026-11-04 with 0 row-count mismatches; runbook defects fixed. Site `twoplus.fit` returned 200 on Vercel at 2026-11-06. (docs/BACKLOG_TRIAGE.md)

## 2. What is partial

- Branch isolation: `branches` table and `branch_id` on some rows, but RLS is organization-level only. A manager can read every branch. (docs/BASELINE-AUDIT.md, docs/KNOWN_LIMITATIONS.md)
- Receptionist and trainer per-role screen scoping is unverified. (docs/BASELINE-AUDIT.md)
- Leads: enquiries and `convert_enquiry` exist; follow-up history and lead funnel exist as tables and RPCs with no screens; no sources, stages or lost reasons. (docs/BASELINE-AUDIT.md, docs/KNOWN_LIMITATIONS.md)
- Classes: `book_class` enforces capacity. Waitlist exists, but nobody is messaged, seats freed by account deletion or marking attended are not passed on, only cancelled seats are. Reschedule and cancel-class with affected bookings are not built. (docs/BASELINE-AUDIT.md, docs/KNOWN_LIMITATIONS.md, docs/FLOW_MAP.md)
- Booking concurrency relies on a `FOR UPDATE` row lock; not load tested. PGlite tests use one connection. (docs/KNOWN_LIMITATIONS.md)
- Analytics: real figures; MRR, retention and branch comparison absent. (docs/BASELINE-AUDIT.md)
- SaaS entitlements: `max_members` enforced on insert; billing state unverified. (docs/BASELINE-AUDIT.md)
- Online payments: Pay now shown only when Worker reports Razorpay configured. No live sandbox round trip; CSP hosts read from the Razorpay script only. A member with two open checkouts on one invoice can be recorded twice. No rate limiting on order creation. Native app has no online payment. (docs/KNOWN_LIMITATIONS.md)
- Refunds: whole-payment only (0041), no partial refunds. Void has no reason field. (docs/FLOW_MAP.md)
- Payroll: commission typed by hand, not in Expenses or Reports, approved entry cannot be reopened, staff cannot see a payslip in the app. (docs/KNOWN_LIMITATIONS.md)
- GST: second step after raising an invoice; a receptionist's invoice has no GST until owner, manager or finance adds it. Always CGST/SGST, no IGST choice. One rate per invoice. Bill prints current GSTIN, name and address. GST on an issued invoice can still be changed. (docs/KNOWN_LIMITATIONS.md)
- Memberships: freeze and resume RPCs exist (flow partial). Upgrade, downgrade, proration and cancel have no RPC. Memberships frozen before 0028 have no freeze date, so unfreezing adds no days. (docs/KNOWN_LIMITATIONS.md, docs/FLOW_MAP.md)
- Close day: counts a refund on the original payment date. Cash paid out of the drawer goes in the note only. (docs/KNOWN_LIMITATIONS.md)
- Other flow map partials: demo plan choice not carried into the form (S05), expired or frozen check-in copy (D07), trainer programme replacement version not shown (T03), member renewal request has no recipient (M04), no attendance discrepancy route (M06), reset timer lock-screen untested (M11), photo storage delete unverified on staging (M15), nutrition photo analysis unverified (M16), run tracking device only (M18), platform invoice ledger to check (O02). (docs/FLOW_MAP.md)

## 3. What is missing

- Branch-level isolation. (docs/KNOWN_LIMITATIONS.md)
- Migrations 0038 (demo requests) and 0039 (close day) are not applied live. Until then the website form shows its failure message and email fallback, and Close day shows a "needs migration 0039" message. (docs/KNOWN_LIMITATIONS.md)
- WhatsApp, SMS, email, push and biometric attendance are not built. WhatsApp links open a draft in the staff member's own app. (docs/KNOWN_LIMITATIONS.md)
- Cashfree is a reserved provider value only, no code handles it. (docs/KNOWN_LIMITATIONS.md)
- Community chat: announcements only. (docs/BASELINE-AUDIT.md)
- Support-case flow for operators or members (O04), member attendance discrepancy route (M06), renewal request recipient flow (M04). (docs/FLOW_MAP.md)
- GST: credit notes, GSTR export, e-invoicing, filing, member access to the bill in the app. (docs/KNOWN_LIMITATIONS.md)
- Mutable-action-tag hardening in CI workflows is deferred. (docs/SECURITY-SCAN.md)
- Scheduled backups: no job found. Storage buckets are not in the dump. (docs/BACKLOG_TRIAGE.md)
- Licence choice, DPDP review of `/privacy` and `/terms`, store submissions. (docs/BASELINE-AUDIT.md, docs/BACKLOG_TRIAGE.md)

## 4. Conflicting sources

- Baseline audit (14 Dec) says freeze, GST, online gateway, payroll and waitlist are missing. Known limitations (17 Dec onward) and flow map (18 Dec) describe all of them as built in part. Treat `docs/KNOWN_LIMITATIONS.md` and `docs/FLOW_MAP.md` as newer. (docs/BASELINE-AUDIT.md, docs/KNOWN_LIMITATIONS.md, docs/FLOW_MAP.md)
- Live migration state: baseline says migrations were not pushed; known limitations says 0001 to 0037 applied and 0038, 0039 not; flow map cites `refund_payment` in 0041. Resolved 2026-12-19: 0001 to 0037 are live; 0038 to 0041 are not (`docs/product/PRODUCTION_READINESS.md`). (docs/BASELINE-AUDIT.md, docs/KNOWN_LIMITATIONS.md, docs/FLOW_MAP.md)
- Hosting: backlog triage says `twoplus.fit` is live on Vercel; known limitations says the custom domain is not on the Worker. Both can be true at once, but which host serves production is UNKNOWN. (docs/BACKLOG_TRIAGE.md, docs/KNOWN_LIMITATIONS.md)
- Security scan is from 2026-11-03 against commit `a1972b9`; backlog triage is from 2026-11-06. Neither covers current HEAD. (docs/SECURITY-SCAN.md, docs/BACKLOG_TRIAGE.md)

## 5. Risks

### High

- H1. Any staff role can read every branch of its gym. Selling multi-branch on this is unsafe. (docs/KNOWN_LIMITATIONS.md, docs/BASELINE-AUDIT.md)
- H2. Online payment can double-record one invoice across two open checkouts, needing a manual refund; no live sandbox test; no rate limit on order creation. (docs/KNOWN_LIMITATIONS.md)
- H3. GST gaps: issued invoice GST can be changed, no credit notes, receptionist invoices lack GST until a manager adds it, rate/SAC/layout unconfirmed by an accountant. (docs/KNOWN_LIMITATIONS.md)
- H4. Migrations 0038 to 0041 not live: the website demo form fails to send, close day and refunds are unavailable. Waiting on owner approval. (docs/KNOWN_LIMITATIONS.md, docs/product/PRODUCTION_READINESS.md)
- H5. Backup and restore not scheduled; storage objects excluded from dumps; only one rehearsal recorded. (docs/BACKLOG_TRIAGE.md)
- H6. Security scans do not assess RLS policies or `SECURITY DEFINER` logic, and the live probes need credentials not shown as run. (docs/SECURITY-SCAN.md)
- H7. Launch blockers: no licence chosen, DPDP review of `/privacy` and `/terms` pending. Launch verdict is NO-GO for paid public launch. (docs/KNOWN_LIMITATIONS.md, docs/BASELINE-AUDIT.md, docs/BACKLOG_TRIAGE.md)

### Medium

- M1. Membership upgrade, downgrade, proration and cancel have no server path. (docs/FLOW_MAP.md, docs/KNOWN_LIMITATIONS.md)
- M2. Booking concurrency is untested under real load; waitlist gives no notifications and drops seats freed by deletion or attendance. (docs/KNOWN_LIMITATIONS.md)
- M3. Phone app waitlist code is type-checked only, not run on a device; it needs a new release. Native has no online payment. (docs/KNOWN_LIMITATIONS.md)
- M4. Payroll is incomplete (manual commission, excluded from Expenses and Reports, locked approved entries, no in-app payslip). (docs/KNOWN_LIMITATIONS.md)
- M5. Refunds are whole-payment only, void has no reason, and close day uses the original payment date for refunds. (docs/FLOW_MAP.md, docs/KNOWN_LIMITATIONS.md)
- M6. 11 of 42 Playwright tests skip without `SHOT_EMAIL` and `SHOT_PASS`, including the contrast gate. (docs/BACKLOG_TRIAGE.md)
- M7. Demo request rate limit is per phone and platform-wide, not per IP, and nobody is notified of a new request. (docs/KNOWN_LIMITATIONS.md)
- M8. Older freeze records have no freeze date, so unfreezing adds no days. (docs/KNOWN_LIMITATIONS.md)
- M9. Stale docs (baseline audit, security scan, backlog triage) disagree with newer ones; decisions may be based on outdated status. (docs/BASELINE-AUDIT.md, docs/SECURITY-SCAN.md, docs/BACKLOG_TRIAGE.md)

### Low

- L1. CI workflows use mutable action tags `@v4` and `@v2`. (docs/SECURITY-SCAN.md)
- L2. Seven moderate npm advisories, all in build tooling (`minimatch` and `glob` under `@capacitor/cli` and `@electron/packager`); 0 in production dependencies. (docs/SECURITY-SCAN.md)
- L3. Trivy does not flag the Supabase anon key while gitleaks does; coverage gap only. (docs/SECURITY-SCAN.md)
- L4. `src/App.tsx` is a single 4430-line component with 47 `useState` calls. (docs/BACKLOG_TRIAGE.md)
- L5. Glass tokens are only partly applied; shell, rail and top bar use a parallel token set. (docs/BACKLOG_TRIAGE.md)
- L6. Stale comment in `.env.local` about applied migrations. (docs/BACKLOG_TRIAGE.md)
- L7. Custom domain is not on the Worker. (docs/KNOWN_LIMITATIONS.md)
- L8. Follow-up history and lead funnel have no screens. (docs/KNOWN_LIMITATIONS.md)

## 6. Unknown

- Whether live RLS probes and tenant probes were run and passed against production. (docs/SECURITY-SCAN.md)
- Which host serves production today. (docs/BACKLOG_TRIAGE.md, docs/KNOWN_LIMITATIONS.md)
- Store submission status. (docs/BACKLOG_TRIAGE.md)

## 7. Audit update, 2026-12-20

Found in the demo and fixed: duplicate Needs-attention rows, truncated member
names, attendance rendering every row (780) with a 27 s entrance, stat figures
read as ten digits by screen readers, stale "gym photograph" copy, check-in
blocked by yesterday's open visit, email required for walk-ins. Commits are
listed in `PRODUCT_OPPORTUNITIES.md`. Still open: CORS on
`/api/payments/config` from Expo web (Worker change), Close day shows 0
payments for today in demo data (demo seed, not a product bug), migration 0042
not on the live database.
