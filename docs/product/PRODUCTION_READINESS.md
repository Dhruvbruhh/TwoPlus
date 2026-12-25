# Production readiness

Status on 2026-12-19: **not ready to sell yet.** The code is tested and the steps that remain are known.
Every open item below is either an owner action or needs the owner's approval.

## Gate

| # | Item | Owner | State |
|---|------|-------|-------|
| 1 | Push branch `premium-ux-pass` and merge | Owner approves | Waiting |
| 2 | Apply migrations 0038 to 0041 to live (dry run first, see `docs/MIGRATION-CHECKLIST.md`) | Owner approves | Waiting |
| 3 | Deploy web and Worker (`npm run deploy`) | Owner approves | Waiting (needs 1 and 2 first) |
| 4 | Set Worker secrets `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and the webhook URL `https://twoplus.fit/api/payments/razorpay/webhook` in Razorpay | Owner only | Open |
| 5 | Supabase Auth: turn on leaked-password protection; keep Confirm email on | Owner only | Open |
| 6 | Real signup, then a staff invite, end to end on the live site | Owner only | Open |
| 7 | New EAS / Play build of the member app, then test it on a real Android phone | Owner only | Open |
| 8 | One pilot gym runs the usability script (`USABILITY_SCRIPT.md`) and the fails are fixed | Owner and pilot | Open |
| 9 | Remove `rls_auto_enable()` from live, or add it to migrations (anon can run it; it is not in the repo) | Owner approves | Open, finding only |

Do not delete the Cloudflare DNS record that points at Vercel. The routes depend on it.
Deleting the old Vercel project itself is optional.

## Ready now

- Tenant isolation, roles and money RPCs are covered by 106 database tests.
- Refunds, close day with cash difference, demo requests with retry safety and rate limits are covered.
- The web build and lint pass. Member app unit tests and type check pass.
- Rollback steps exist for each new migration (`docs/MIGRATION-CHECKLIST.md`).

## Known limits after launch (accepted for now)

- Refunds return a whole payment only; a part refund needs a refunds table.
- Membership upgrade or cancel, class reschedule, and support cases are not built (`docs/FLOW_MAP.md`).
- A member's renewal request has no staff recipient yet.
- Demo-request limits are per phone, not per IP.
- Mobile list speed (FlashList), offline detection (NetInfo), push and over-the-air updates wait on package approval.

## Rollback

- Web: redeploy the previous Worker version from the Cloudflare dashboard.
- Database: run the rollback block for the migration in `docs/MIGRATION-CHECKLIST.md`, newest first.
- Mobile: stop the staged rollout in Play Console.
