# Technical architecture

Drafted by OpenCode (deepseek-v4.1-flash-free) from the repo docs and code, then checked and corrected by Claude.

This document describes what exists in the repository. It does not claim a live deployment or a vendor sandbox test unless a repo file says so.

## Stack

- The web CRM uses Vite, React, TypeScript and Tailwind CSS, with Supabase JS as the data client. The build and lint commands are in `package.json`.
- The backend is Supabase: Postgres, Auth, Storage and PostgREST. The repo has no separate application server (`docs/ARCHITECTURE.md`).
- The payment boundary is a Cloudflare Worker named `gymos`, with entry `worker/index.js` and config in `wrangler.jsonc`.
- The member app is a separate Expo and React Native package in `mobile/`, using Expo Router and Supabase JS (`mobile/package.json`, `docs/ARCHITECTURE.md`).
- Money is stored as integer minor units (paise). The `payments.amount_minor` column is the example (`supabase/migrations/0001_init.sql`).
- The web repo also contains Electron and Capacitor shells around the built web bundle (`docs/ARCHITECTURE.md`).

## Apps

### Web CRM

- The web app lives in `src/` and is built to `dist/client` (`docs/ARCHITECTURE.md`).
- Screens cover login, members, memberships, payments, attendance, classes, enquiries, staff and payroll (`docs/ARCHITECTURE.md`).
- Every normal data call goes through the typed API in `src/lib/api.ts`. The screens normally call the `api` object exported by `src/lib/data.ts` (`src/lib/data.ts`, `src/lib/api.ts`).
- Supabase provides the browser URL and anon key through `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; the service-role key is not shipped to the browser (`docs/DEPLOYMENT.md`, `docs/SECURITY.md`).
- Electron serves `dist/` over `app://bundle`, and Capacitor wraps the same bundle for Android and iOS (`docs/ARCHITECTURE.md`).

### Member mobile app

- The Expo app package is named `twoplus-member` and is versioned separately (`mobile/package.json`).
- It uses `@supabase/supabase-js`, Expo Router, AsyncStorage and SecureStore (`mobile/package.json`).
- It talks to the same Supabase project with the anon key; its claimed app id is `fit.twoplus.member` (`docs/ARCHITECTURE.md`).
- Mobile screens call the client selected in `mobile/src/lib/supabase.ts`. That file switches to the in-memory demo client when demo mode is on (`mobile/src/lib/supabase.ts`).

### Cloudflare Worker

- `worker/index.js` handles `POST /api/payments/razorpay/order`, `POST /api/payments/razorpay/webhook` and `GET /api/payments/config` (`worker/index.js`).
- All other requests go to the `ASSETS` binding. `wrangler.jsonc` sets single-page-app fallback and runs the Worker first for `/api/*` (`worker/index.js`, `wrangler.jsonc`).
- Razorpay keys, the Razorpay webhook secret, the Supabase URL, the Supabase anon key and the Supabase service-role key are Worker environment values (`worker/index.js`, `docs/DEPLOYMENT.md`).
- If required payment variables are missing, order and webhook routes return `503 payments_not_configured`. The config route reports whether Razorpay is configured (`worker/index.js`).
- `wrangler.jsonc` enables `workers_dev` and lists routes for `twoplus.fit/*` and `www.twoplus.fit/*`. `docs/ARCHITECTURE.md` and `docs/DEPLOYMENT.md` say no custom domain route is set. Confirm live routing in Cloudflare; the repository sources disagree (`wrangler.jsonc`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`).

## Data and tenancy

- Postgres schema truth is `supabase/migrations/`. Migrations are forward-only, and an applied migration must never be edited (`docs/DATABASE.md`).
- Every gym table carries `organization_id`, referencing `organizations(id)` (`docs/DATABASE.md`, `docs/ARCHITECTURE.md`).
- Row Level Security is enabled on public tables, and gym data is scoped by `organization_id` plus role checks (`docs/SECURITY.md`, `supabase/migrations/0001_init.sql`).
- `org_has_role(org, roles...)` is a `SECURITY DEFINER`, `search_path = public` SQL function. It checks `organization_members` for `organization_id = org`, `user_id = auth.uid()` and `role = any(roles)` (`supabase/migrations/0001_init.sql`).
- Staff roles in `organization_members.role` are `owner`, `manager`, `receptionist`, `trainer` and `finance` (`supabase/migrations/0001_init.sql`, `docs/DATABASE.md`).
- Members are not staff. A member reaches their own rows through `members.user_id = auth.uid()` or related self-read policies (`docs/DATABASE.md`).
- Multi-step writes use `SECURITY DEFINER` functions with pinned `search_path = public` and their own role checks. Named examples include `create_member`, `record_payment`, `create_invoice`, `convert_enquiry`, `freeze_membership`, `schedule_follow_up` and `generate_payroll` (`docs/ARCHITECTURE.md`).
- Function grants are narrow: execute is revoked from `public` and `anon`, then granted to `authenticated` or `service_role` as appropriate (`docs/SECURITY.md`).
- Gateway functions are service-role only: `gateway_prepare_order`, `gateway_attach_order` and `gateway_record_payment` (`supabase/migrations/0026_payment_gateway.sql`).
- `payment_intents` and `gateway_events` have RLS. Gateway tables have no browser write policy. `payment_intents` is readable only by owner, manager, receptionist and finance roles (`supabase/migrations/0026_payment_gateway.sql`).
- A helper test checks tenant isolation by seeding gym A, then trying reads, updates and deletes as gym B and as an anonymous caller (`docs/SECURITY.md`, `supabase/tests/isolation.test.mjs`).
- Branch-level isolation is not implemented. A manager can read every branch in their own gym (`docs/KNOWN_LIMITATIONS.md`).

### Migrations present

The directory `supabase/migrations/` contains these 41 files:

- 0001_init, 0002_platform_admin, 0003_workspace_theme, 0004_reminders_and_roster, 0005_member_photos, 0006_member_crm
- 0007_member_accounts, 0008_workspace_media, 0009_member_plan_read, 0010_remove_workspace, 0011_harden_member_claim, 0012_workout_logging
- 0013_member_class_booking, 0014_progress_photo_storage, 0015_member_measurements, 0016_account_deletion, 0017_rls_member_fixes, 0018_retry_safe_writes
- 0019_minor_guardian_consent, 0020_erase_guardian_on_delete, 0021_privacy_notice, 0022_transactional_ops, 0023_panels, 0024_member_goals
- 0025_member_diet_preference, 0026_payment_gateway, 0027_gst_invoicing, 0028_freeze_and_waitlist, 0029_lead_pipeline, 0030_payroll
- 0031_tenant_reference_fix, 0032_class_booking_and_log_guard, 0033_member_privacy, 0034_gym_today, 0035_staff_invites, 0036_phone_key
- 0037_waitlist_desk, 0038_demo_requests, 0039_day_close, 0040_advisor_hardening, 0041_refund_payment

Their short purposes are documented in `docs/DATABASE.md`. That file lists only through 0037; 0038 to 0041 are listed from `supabase/migrations/` itself (`docs/DATABASE.md`, `supabase/migrations/`).

## Money flow

### Payment record and statuses

- The `payments` table allows four statuses: `paid`, `pending`, `failed` and `refunded`. Default is `paid` (`supabase/migrations/0001_init.sql`, `src/lib/types.ts`).
- Allowed methods are `cash`, `upi`, `card`, `bank_transfer` and `other` (`supabase/migrations/0001_init.sql`).
- Staff record manual payments through the `record_payment` RPC. It allows owner, manager, receptionist and finance roles and validates that the member, membership and invoice belong to the same gym (`supabase/migrations/0018_retry_safe_writes.sql`).
- `record_payment` accepts an optional request id. A replay with the same organization and request id returns the first payment, so a retry does not record money twice (`supabase/migrations/0018_retry_safe_writes.sql`, `src/lib/api.ts`).
- The record-payment screen sends `paid` or `pending`. A paid entry opens a receipt. A pending entry is recorded as an amount due (`src/App.tsx`).
- `settlePayment` sets a recorded payment to `paid`, updates method and date, and checks that a row was updated. RLS permits payment updates only for owner, manager and finance (`src/lib/api.ts`, `supabase/migrations/0001_init.sql`).
- The inspected UI and API paths use `paid`, `pending` and `refunded`. The schema and `record_payment` also permit `failed`, but the reviewed write paths do not set it (`supabase/migrations/0018_retry_safe_writes.sql`, `src/App.tsx`, `src/lib/api.ts`).

### Whole-payment refunds

- `refund_payment` is a `SECURITY DEFINER` RPC for owner, manager or finance (`supabase/migrations/0041_refund_payment.sql`).
- It returns the existing row on a retry if status is already `refunded`. It refuses any status other than `paid` and requires a reason of at least 3 characters (`supabase/migrations/0041_refund_payment.sql`).
- A successful refund changes `payments.status` to `refunded` and writes a `payment.refunded` activity entry with amount, method and reason (`supabase/migrations/0041_refund_payment.sql`).
- Balances, collections and day close sum payments with status `paid`, so flipping to `refunded` removes the amount from those totals (`supabase/migrations/0041_refund_payment.sql`).
- Refunds are whole-payment only. The SQL file marks partial refunds as not built and says they need a separate refunds table (`supabase/migrations/0041_refund_payment.sql`).
- The screen reminds staff to return the money to the member themselves; the app records the refund, it does not move money (`src/App.tsx`).
- A refund counts on the original payment date in day close, not on the refund date, because payments keep no refund date (`supabase/migrations/0041_refund_payment.sql`, `docs/KNOWN_LIMITATIONS.md`).

### Razorpay online payment

- The browser never marks an invoice paid. `src/lib/pay-online.ts` only requests a gateway order and opens Razorpay Checkout (`src/lib/pay-online.ts`, `docs/INTEGRATIONS.md`).
- `POST /api/payments/razorpay/order` requires a Bearer token. The Worker verifies the user with Supabase Auth, then calls `gateway_prepare_order` with the service-role key (`worker/index.js`).
- `gateway_prepare_order` checks staff or member ownership of the invoice, refuses `void` or `paid` invoices, and computes unpaid balance as invoice total minus payments with status `paid` (`supabase/migrations/0026_payment_gateway.sql`).
- The Worker creates a Razorpay order for the intent amount and currency, then binds the returned order id through `gateway_attach_order`. It returns the order id, amount, currency and public key id only after binding succeeds (`worker/index.js`).
- `POST /api/payments/razorpay/webhook` reads the raw body and verifies `x-razorpay-signature` with HMAC-SHA256 using the webhook secret. Comparison is constant-time, and the body is parsed only after signature verification (`worker/index.js`, `worker/razorpay.js`, `docs/SECURITY.md`).
- Non-`payment.captured` events return an ignored response. For `payment.captured`, the Worker calls `gateway_record_payment` with the service-role key (`worker/index.js`).
- `gateway_record_payment` first claims `(provider, event_id)` in `gateway_events`. A duplicate event returns `duplicate` and writes no second payment (`supabase/migrations/0026_payment_gateway.sql`).
- It matches `provider_order_id` to a locked `payment_intents` row, checks the amount exactly, maps the method, inserts a `paid` payment and marks the intent `paid` (`supabase/migrations/0026_payment_gateway.sql`).
- Unknown orders and amount mismatches are rejected and recorded in `gateway_events.outcome`. A unique index on `(gateway_provider, gateway_payment_id)` also prevents crediting one gateway payment twice (`supabase/migrations/0026_payment_gateway.sql`).
- Payment intents have statuses `created`, `paid`, `failed` and `expired` (`supabase/migrations/0026_payment_gateway.sql`).
- Razorpay Checkout integration exists for the web member page only. The native member app has no online payment (`docs/INTEGRATIONS.md`, `docs/KNOWN_LIMITATIONS.md`).
- Cashfree is only an accepted provider value in schema. No Worker route, client code or function handles it (`docs/INTEGRATIONS.md`).

## Demo mode

- Web demo mode is an in-memory sample gym behind the same API function names as the real data layer (`src/lib/demo.ts`, `src/lib/data.ts`).
- `src/lib/data.ts` uses a proxy. It resolves calls to `demoApi` when `isDemo()` is true, otherwise to the real Supabase API (`src/lib/data.ts`).
- The web demo stores its role in `sessionStorage`. `/demo` opens owner view by default and coach view when `role=coach`; starting or exiting demo clears or resets the in-memory store (`src/lib/demo.ts`).
- The web demo store includes its own local arrays for members, plans, memberships, payments, attendance, enquiries, staff, payroll, classes, bookings, waitlist, plans, invoices and other screens. Writes change those arrays only (`src/lib/demo.ts`).
- The demo `refundPayment` refuses non-paid payments like the server does. No unit test covers the demo refund path; the server path is covered by `supabase/tests/refunds.test.mjs` (`src/lib/demo.ts`).
- Mobile demo mode is off by default. `setDemo(true)` seeds in-memory tables. Ending demo drops that state (`mobile/src/lib/demo.ts`, `mobile/tests/demo.test.mjs`).
- When mobile demo is on, `mobile/src/lib/supabase.ts` routes client calls to `demoClient`. Demo account deletion returns a demo refusal and photo saves are not persisted (`mobile/src/lib/demo.ts`, `mobile/tests/demo.test.mjs`).

## Testing layers

- Database tests run with `node --test supabase/tests/*.test.mjs` against in-process PGlite, applying every migration in filename order. They need no Supabase credentials (`docs/TESTING.md`, `package.json`).
- Database suites cover acceptance journeys, tenant isolation, GST, membership lifecycle, payment gateway, transactional operations, leads, payroll, refunds, privacy, day close, staff invites and demo requests (`docs/TESTING.md`, `supabase/tests/`).
- The gateway database suite exercises intent preparation, signed webhook recording, replay and wrong amount cases (`supabase/tests/payment_gateway.test.mjs`, `docs/INTEGRATIONS.md`).
- Unit tests run with `node --test tests/*.test.mjs`. They include the Razorpay signature helper and other pure logic (`docs/TESTING.md`, `package.json`).
- The signature unit test is `tests/razorpay-signature.test.mjs` (`tests/razorpay-signature.test.mjs`, `docs/INTEGRATIONS.md`).
- Web build and lint are separate commands: `npm run build` runs `tsc -b && vite build`, and `npm run lint` runs `oxlint`. `npm run check` runs both (`package.json`).
- Browser tests use Playwright with specs in `tests/*.spec.ts`. They need a running dev server and real sign-in credentials, so they cannot run from the repo alone (`package.json`, `docs/TESTING.md`).
- Some Playwright specs are offline and do not need credentials. `docs/ACCEPTANCE_MATRIX.md` records that four offline specs ran and 25 tests passed (`docs/ACCEPTANCE_MATRIX.md`).
- Mobile tests run with `tsx --test tests/*.test.mjs` from `mobile/`, and typecheck is `tsc --noEmit` (`mobile/package.json`).
- Mobile unit tests cover demo client, local data, outbox, sessions, progression, nutrition, muscles, insights, day keys, import CSV and workout UI (`mobile/tests/`, `mobile/package.json`).
- Rerun on 2026-12-19 at `7e0f6ef`: `npm run test:db` 106 passed, `npm run test:unit` 51 passed, `npm run check` 0 errors, mobile `npm test` 90 passed. Offline Playwright 25 passed on 2026-12-18 (`docs/product/QA_REPORT.md`).
- The matrix states that staging, live vendor services and real devices were not tested. It also marks storage upload and delete, device permissions and airplane-mode replay as not run (`docs/ACCEPTANCE_MATRIX.md`).

## Known limits

- No live Razorpay sandbox round trip is documented. Only the signature helper and database-side gateway behavior have tests (`docs/KNOWN_LIMITATIONS.md`, `docs/INTEGRATIONS.md`).
- Two open checkouts for the same invoice can both be recorded because each intent takes the balance at creation time. Each charge is real money, so the documented fix is a manual refund (`docs/KNOWN_LIMITATIONS.md`).
- Order creation has no rate limiting (`docs/KNOWN_LIMITATIONS.md`, `docs/SECURITY.md`).
- Refunds are whole-payment only. There is no partial refund table or refund-date accounting (`supabase/migrations/0041_refund_payment.sql`).
- Tenant isolation is per gym, not per branch. A manager can read all branches of their gym (`docs/KNOWN_LIMITATIONS.md`).
- Booking concurrency relies on a `FOR UPDATE` row lock. PGlite uses one connection, so it does not prove behavior under real concurrent sessions or load (`docs/KNOWN_LIMITATIONS.md`, `docs/TESTING.md`).
- Database tests prove SQL, RLS and RPC behavior. They do not prove PostgREST, Auth, Storage or the Worker runtime (`docs/TESTING.md`).
- Playwright suites requiring sign-in were not run in the recorded pass. Nothing in the matrix was run against a staging project, vendor sandbox or real device (`docs/ACCEPTANCE_MATRIX.md`).
- WhatsApp is a `wa.me` link generator only. Nothing is sent by the app. SMS, push notifications, transactional email and biometric attendance are not built. Email exists only for Supabase Auth (`docs/INTEGRATIONS.md`).
- Follow-up history and the lead funnel exist as tables and RPCs, but their screens are not built (`docs/KNOWN_LIMITATIONS.md`).
- Payroll commission is entered by hand. Payroll is not included in Expenses or Reports. An approved payroll entry cannot be reopened from the screen, and staff cannot view a payslip in the app (`docs/KNOWN_LIMITATIONS.md`).
- Waitlist promotion does not notify anyone. A seat freed by account deletion or by marking attendance is not passed on; only cancellation triggers promotion (`docs/KNOWN_LIMITATIONS.md`).
- GST has screen and accounting limits: it is a second step, uses one rate per invoice, prints the gym's current details, and has no credit notes or GSTR export (`docs/KNOWN_LIMITATIONS.md`).
- `docs/KNOWN_LIMITATIONS.md` says migrations 0001 to 0037 were applied on 2026-12-17, and 0038 and 0039 were not. 0038 to 0041 are not applied live as of 2026-12-19; they wait on the owner's approval (`docs/product/PRODUCTION_READINESS.md`).
- The custom domain routing state is inconsistent between `wrangler.jsonc` and deployment docs. Live routing is UNKNOWN from the repository alone (`wrangler.jsonc`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`).
