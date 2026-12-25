# Integrations

Status comes from code and tests in this repository. An integration is called
built only when code exists for it. Credentials are listed by name only.

## Razorpay

Status: built for the web member page. Not tested against a live sandbox.

What exists:

- `worker/index.js`: order creation and webhook routes.
- `worker/razorpay.js`: HMAC-SHA256 signature check with constant-time compare.
- `supabase/migrations/0026_payment_gateway.sql`: `payment_intents`,
  `gateway_events` and three service-role-only functions.
- `supabase/tests/payment_gateway.test.mjs`: intent preparation, signed webhook
  recording, replay and wrong-amount cases against the database.
- `tests/razorpay-signature.test.mjs`: unit test of the signature helper.

- `src/lib/pay-online.ts`: opens Razorpay Checkout from the member page. It never
  marks an invoice paid; only the webhook does.
- `public/_headers`: CSP entries for the Razorpay script, frame and API.

What does not exist:

- Online payment in the native member app.
- A live sandbox run: no order has been created on Razorpay servers by this
  code.

Credentials, as Worker secrets:

| Name | Used for |
| --- | --- |
| `RAZORPAY_KEY_ID` | Basic auth for order creation, and returned by `/api/payments/config` |
| `RAZORPAY_KEY_SECRET` | Basic auth for order creation |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook HMAC-SHA256 verification |

Set them with `npx wrangler secret put <NAME>`. They live only in the Worker
environment. Without them, `/api/payments/*` returns
`503 payments_not_configured`.

The Worker also needs `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
`SUPABASE_SERVICE_ROLE_KEY`.

## Cashfree

Status: not built.

`payments.gateway_provider` and `payment_intents.provider` accept the value
`cashfree`, but no Worker route, no client code and no function call handles it.
No credentials are configured. A real integration needs its own routes and
signature check.

## WhatsApp

Status: not built as an API integration.

`src/lib/whatsapp.ts` builds `https://wa.me/<number>?text=...` links and message
text. A staff member sends the message from their own WhatsApp account. Nothing
is sent by the app. No credentials, no provider.

## SMS

Status: not built. No provider, no code, no credentials. Reminder screens state
that nothing was sent.

## Email

Status: not built beyond Supabase Auth mail.

Supabase sends sign-in and reset mail. There is no transactional or marketing
email code in this repo. No email provider credentials.

## Push notifications

Status: not built. The member app has no push provider package and no token
registration. No credentials.

## Biometric attendance

Status: not built. Attendance is manual or self check-in through
`record_attendance`. There is no device integration and no biometric template
storage.
