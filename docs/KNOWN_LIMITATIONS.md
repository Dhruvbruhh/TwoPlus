# Known limitations

These are true on this commit. They are the reasons the launch verdict is
NO-GO for paid public launch.

## Payments

- The member page has a Pay now button, shown only when the Worker reports that
  Razorpay is configured. No live sandbox round trip has been run. Only the
  database side and the signature helper have tests.
- Razorpay does not publish the hosts a CSP must allow. The ones in
  `public/_headers` were read from its script, and the payment window opens
  under them, but a completed payment has not been tried.
- The native member app has no online payment.
- A member who pays two open checkouts for the same invoice can be recorded
  twice, because each intent takes the balance at creation time. Each payment is
  real money, so the fix is a manual refund.
- No rate limiting on order creation.

## Features without a UI

- The follow-up history table and the lead funnel exist as tables and RPCs.
  Their screens are not built.
- Memberships frozen before 0028 have no freeze date, so unfreezing them adds no
  days. Correct the end date by hand.
- Payroll commission is typed in by hand, not calculated.
  Payroll is not added to Expenses or Reports. An approved entry cannot be
  reopened from the screen. Staff cannot see their own payslip in the app yet.

## Class waitlist

- Nobody is messaged when they get a seat. Staff see who moved up and tell them;
  members see it when they next open the app.
- A seat freed by deleting an account, or by marking a booking attended, is not
  passed on. Only a cancelled seat is.
- The phone app needs a new release before its members can join a waitlist. That
  part is type-checked but has not been run on a device.

## GST

- GST is a second step after raising an invoice, for owner, manager and finance.
  An invoice raised by a receptionist has no GST until one of them adds it.
- The split always uses CGST and SGST, because fitness services are supplied
  where they are performed (IGST Act s.12(4)). There is no IGST choice on screen.
- One rate per invoice. A gym selling 18% goods with a 5% membership needs two
  invoices.
- The bill prints the gym's current GSTIN, name and address, not those on the
  day it was issued.
- GST on an issued invoice can still be changed, and credit notes are not built.
- No GSTR export, e-invoicing or filing. Members cannot open the bill in their
  app. An accountant must confirm the rate, SAC code and invoice layout.

## Data and logic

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

- All migrations 0001 to 0037 are applied to the live database (2026-12-17).
- 0038 (demo requests from the website) is not applied to the live database.
  Until it is, the website form shows its failure message and the email
  fallback. The operator inbox is in /super-admin under Demo requests.
- Demo requests are rate limited per phone (3 a day) and platform-wide
  (60 an hour), not per IP. Nobody is notified of a new request; the operator
  checks the inbox.
- 0039 (end-of-day close) is not applied to the live database. Close day shows
  a "needs migration 0039" message until it is.
- Close day counts a refund on the original payment's date, because payments
  keep no refund date. It compares counted cash with cash recorded only; cash
  paid out of the drawer goes in the note.
- The custom domain is not on the Worker.
