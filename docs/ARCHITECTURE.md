# Architecture

TwoPlus has three surfaces and one backend. The browser CRM and the member app
both talk to Supabase directly. A Cloudflare Worker serves the built CRM and
holds the only payment entry points.

## Surfaces

- Web CRM: Vite + React in `src/`. Built to `dist/client`. Login, members,
  memberships, payments, attendance, classes, enquiries, staff, payroll screens.
- Member app: Expo / React Native in `mobile/`. Separate package, app id
  `fit.twoplus.member`. Talks to the same Supabase project with the anon key.
- Capacitor shells: Android and iOS wrappers around the same `dist/` bundle. See
  `BUILDING.md`.
- Desktop shell: Electron, serves `dist/` over `app://bundle`.

## Backend

Supabase provides Postgres, Auth, Storage and PostgREST. There is no application
server of our own.

- Every gym table has `organization_id`.
- Access is decided by RLS policies. Most call `org_has_role(org, roles...)`,
  which reads `organization_members` for `auth.uid()`.
- Multi-step writes are `SECURITY DEFINER` functions with `search_path = public`
  and their own role check. Examples: `create_member`, `record_payment`,
  `create_invoice`, `convert_enquiry`, `freeze_membership`, `schedule_follow_up`,
  `generate_payroll`.
- Schema is in `supabase/migrations/`, 0001 to 0036. See `DATABASE.md`.

## Cloudflare Worker `gymos`

Config: `wrangler.jsonc`. Entry: `worker/index.js`.

- Static assets come from the `ASSETS` binding. Unmatched paths fall back to the
  single-page app.
- `/api/*` runs the Worker first.
- Routes: `POST /api/payments/razorpay/order`, `POST
  /api/payments/razorpay/webhook`, `GET /api/payments/config`. Any other path is
  served as an asset.
- Gateway secrets and the Supabase service-role key exist only in Worker `env`.

## Data flow

### Login

1. The browser calls Supabase Auth with the project URL and anon key, both taken
   from `VITE_` build variables.
2. Supabase returns a JWT. The client sends it as `Authorization: Bearer` to
   PostgREST and to the Worker.
3. `auth.uid()` in the database reads the JWT `sub` claim. RLS and RPC role
   checks use it.

### Check-in

1. Staff open a member and tap check-in.
2. The client calls the `record_attendance` RPC.
3. The function checks the caller's role in that organization and inserts an
   `attendance` row with `check_in = now()`.
4. A unique partial index keeps one open visit per member. A second tap returns
   the open row instead of a duplicate.
5. Check-out is an update on that row, allowed to the desk and to trainers
   (0017).

### Invoice

1. The desk calls `create_invoice` with an optional request id.
2. The function checks role (`owner`, `manager`, `finance`, `receptionist`),
   takes the per-gym, per-year counter row with `FOR UPDATE`, increments it, and
   inserts the invoice.
3. A replay with the same request id returns the first invoice.
4. GST is applied by a second call, `apply_invoice_gst` (0027), from the bill
   that opens on the Invoices page (`src/components/Gst.tsx`). The split is stored on the invoice; `total_minor` does not change.

### Online payment

1. The browser asks `POST /api/payments/razorpay/order` with its JWT and an
   invoice id. No checkout UI exists in `src/` yet.
2. The Worker reads the user from Supabase Auth, then calls
   `gateway_prepare_order` with the service-role key. That function computes the
   unpaid balance and writes a `payment_intents` row.
3. The Worker creates the Razorpay order and calls `gateway_attach_order` to
   bind the provider order id to the intent.
4. Razorpay posts to `/api/payments/razorpay/webhook`. The Worker reads the raw
   body, verifies `x-razorpay-signature` (HMAC-SHA256, constant-time compare)
   before parsing, and ignores events other than `payment.captured`.
5. The Worker calls `gateway_record_payment` with the service-role key. The
   function claims `(provider, event_id)` in `gateway_events`, matches the order
   to an intent, checks the amount, and inserts the `payments` row. A replay
   returns `duplicate` and writes no second payment.

## Hosting today

- Supabase project ref and region: see `OPERATIONS.md`.
- The Worker is deployed on `workers.dev` (`workers_dev: true`). No custom
  domain route is set in `wrangler.jsonc`.
- `vercel.json` is still in the repo as an old host config.
