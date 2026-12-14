# Known limitations

These are true on this commit. They are the reasons the launch verdict is
NO-GO for paid public launch.

## Payments

- No Razorpay checkout UI. The Worker can create an order, but no screen calls
  it.
- The CSP in `public/_headers` does not allow `checkout.razorpay.com`, so the
  Razorpay script would be blocked.
- No live sandbox round trip has been run. Only the database side and the
  signature helper have tests.
- A member who pays two open checkouts for the same invoice can be recorded
  twice, because each intent takes the balance at creation time. Each payment is
  real money, so the fix is a manual refund.
- No rate limiting on order creation.

## Features without a UI

- GST invoicing, membership freeze/resume, class waitlist, lead pipeline and
  payroll exist as tables and RPCs. Their screens are not built.
- Payroll data is entered only through SQL or a future screen.

## Data and logic

- Lead funnel date range uses UTC days. Gym timezone is not applied, so a late
  evening enquiry can fall on the next UTC day.
- Branch level isolation is not implemented. Isolation is per gym only. A
  manager can read every branch of their gym.
- Membership upgrade, downgrade and proration are not built.
- Booking concurrency relies on a `FOR UPDATE` row lock. It is not load tested.
  PGlite tests run on one connection.

## Testing

- Playwright (`npm test`) was not run in this pass. It needs live credentials
  and a dev server.
- `npm run test:unit` and `npm run lint` were not run in this pass.

## Integrations

- WhatsApp, SMS, email, push and biometric attendance are not built. WhatsApp
  links open a draft in the staff member's own app.
- Cashfree is a reserved provider value only. No code handles it.

## Deployment

- Migrations 0026 to 0030 are not applied to the live database.
- The custom domain is not on the Worker.
