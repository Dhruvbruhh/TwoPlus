# Security

This page states the rules the code enforces. Scan results are in
`SECURITY-SCAN.md`. Incident steps are in `BREACH-RUNBOOK.md`.

## Access model

- Postgres RLS is on for every table in `public`.
- Gym data is scoped by `organization_id` and a role check through
  `org_has_role()`.
- Write operations that span rows go through `SECURITY DEFINER` functions. Each
  function checks the caller's role first and raises SQLSTATE `42501` when the
  check fails.
- Function grants are narrow: `revoke ... from public, anon` then `grant ... to
  authenticated`, or `to service_role` for gateway functions.
- The browser holds only the anon key. The anon key is not a secret, and RLS
  decides what it can read.

## Service-role key

The service-role key bypasses RLS. It is used in one place: the Cloudflare Worker
(`worker/index.js`), read from `env.SUPABASE_SERVICE_ROLE_KEY`. It is never
placed in a `VITE_` variable, never sent to the browser, and never committed.
The build reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only.

## Online payments

- The browser cannot mark money paid. There is no insert or update policy on
  `payments` that would let an authenticated user create a gateway payment, and
  `gateway_record_payment` is executable only by `service_role`.
- `POST /api/payments/razorpay/webhook`:
  1. reads the raw body as text;
  2. verifies `x-razorpay-signature` as HMAC-SHA256 of that raw body with
     `RAZORPAY_WEBHOOK_SECRET`;
  3. compares with a constant-time function (`timingSafeEqual` in
     `worker/razorpay.js`);
  4. returns 400 on mismatch;
  5. only then parses JSON.
- A payment row is written only by `gateway_record_payment`, called from the
  verified webhook path.
- Replays are deduplicated by the unique key `(provider, event_id)` on
  `gateway_events`. The function claims the event first. A second delivery
  returns `duplicate` and writes nothing.
- The order must match an intent in `payment_intents`, and the amount must match
  the intent exactly. An unknown order or a wrong amount is rejected and
  recorded in `gateway_events.outcome`.

## Salary privacy

- No pay column exists on `public.staff`.
- Salary is in `staff_compensation`. Select, insert and update policies allow
  only `owner` and `finance`.
- `payroll_entries` follows the same rule, plus one extra select policy: a
  staff member whose `staff.user_id = auth.uid()` can read their own entry and
  nothing else.
- `supabase/tests/payroll.test.mjs` checks that manager, receptionist and
  trainer read zero rows from both tables, and that another gym reads zero.

## Tenant isolation

`supabase/tests/isolation.test.mjs` finds every table with an `organization_id`
from `information_schema`, seeds gym A through the real APIs, then tries to
read, update and delete each gym A row as gym B and as an anonymous caller. It
also checks that a trainer sees no money rows and that a member of one gym cannot
read the other gym's members.

A permission refusal (SQLSTATE 42501) counts as zero visible rows. Any other
error fails the test.

Result on the current schema: all tables pass. Tables with no seeded row are
reported as vacuous, so the test output names them instead of hiding them.

## Known gaps

- Branch level isolation is not implemented. A manager can read every branch of
  their gym.
- No rate limiting on order creation.
- No live sandbox test of the Razorpay round trip. See `INTEGRATIONS.md`.
