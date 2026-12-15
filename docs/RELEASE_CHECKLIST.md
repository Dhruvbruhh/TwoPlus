# Release checklist

A human ticks each line before launch. Do not tick a line without the evidence
named in it.

## Database

- [ ] Backup taken and copied off the machine. Path and SHA-256 recorded.
- [ ] Migrations 0026 to 0030 applied to the target Supabase project.
- [ ] `select ... from pg_class` shows RLS on every new table, and the
  policy-less table query returns zero rows (see `MIGRATION-CHECKLIST.md`).
- [ ] `npm run test:db` passes on the committed migrations: 53 of 53.

## Secrets and config

- [ ] `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` set as
  Worker secrets.
- [ ] `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` set as
  Worker secrets.
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set for the build.
- [ ] Supabase Auth redirect URLs include the production URL.
- [ ] `/api/payments/config` returns `razorpay: true` on the deployed Worker.

## Payments

- [ ] One Razorpay sandbox order created from the deployed Worker.
- [ ] One sandbox payment completes and the webhook writes exactly one payment.
- [ ] The same webhook is replayed. It returns `duplicate` and writes nothing.
- [ ] A wrong amount is rejected and writes nothing.
- [ ] A refund is tested in the sandbox and the ledger is checked by hand.
- [ ] UPI, card and netbanking each complete in the sandbox with no CSP errors in
  the browser console.

## App and tests

- [ ] `npm run build` passes.
- [ ] `npm test` (Playwright) is green with real test credentials.
- [ ] `npm run lint` has no errors.
- [ ] Member app and CRM tested on a real phone and a real browser.

## Recovery

- [ ] Backup and restore rehearsed in a scratch project. See
  `RESTORE-REHEARSAL.md` and `OPERATIONS.md`.
- [ ] Rollback path agreed: revert deploy, or write a forward migration.

## Cutover

- [ ] Old DNS records for `twoplus.fit` removed.
- [ ] Domain attached to the Worker and verified.
- [ ] Old host kept available until the new one is stable.

## Stores

- [ ] Android release build signed with the owner keystore.
- [ ] iOS build and TestFlight upload with owner credentials.
- [ ] Store listings, privacy declarations and screenshots approved.
