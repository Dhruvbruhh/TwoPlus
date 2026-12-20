# Implementation plan

Order: release what is built first, then the money gaps, then what the pilot asks for.
Each step is one migration (if any) with PGlite tests, one API function in `src/lib/api.ts`, a demo copy in `src/lib/demo.ts`, and the UI.
No step starts before the one above it ships, except where a step is marked parallel.

## Phase 0: ship what is built (owner approvals)

1. Push `premium-ux-pass`.
2. Dry run, then apply migrations 0038 to 0041 (`docs/MIGRATION-CHECKLIST.md`).
3. `npm run deploy`.
4. Do the owner-only gate items in `PRODUCTION_READINESS.md` (Razorpay secrets, Auth settings, live signup and invite, Android build).

Exit: the decisive demo runs on the live site with a test gym.

## Phase 1: pilot (1 gym, 2 weeks)

5. Run `USABILITY_SCRIPT.md` with 3 to 5 desk staff. Log the fails in `docs/FLOW_MAP.md`.
6. Fix any task that fails the bar in the script before Phase 2.

## Phase 2: money gaps (`PRODUCT_REQUIREMENTS.md`)

| Step | Requirement | Migration | Main files | Notes |
|------|-------------|-----------|------------|-------|
| 7 | R2 part refunds and void reason | 0042 `refunds` table, `refund_payment` takes an amount | `src/App.tsx` refund dialog, `src/components/DayClose.tsx` | Close day reads refunds by refund date |
| 8 | R1 upgrade and cancel | 0043 `change_membership` | `src/App.tsx` member drawer | Uses R2 for any money back |
| 9 | R3 expired check-in override | 0044 override flag on check-ins | check-in dialog | Can run in parallel with 8 |

## Phase 3: member and trainer paths

| Step | Requirement | Migration | Main files |
|------|-------------|-----------|------------|
| 10 | R4 renewal request recipient | 0045 `renewal_requests` | `mobile/app/(tabs)`, growth/follow-ups module |
| 11 | R6 pay dues online | none (Worker and gateway exist) | `mobile` dues screen, `worker/index.js` checks only |
| 12 | R5 class reschedule and cancel | 0046 | schedule/classes-pt module, member notices |

## Phase 4: mobile packages (owner approval for each install)

13. FlashList for long lists, NetInfo for offline detection, expo-notifications for push, expo-updates for over-the-air fixes. Then a new EAS build and a real-device test.

## Rules for every step

- Migration numbers are fixed only when the step starts; check `supabase/migrations` first.
- `npm run test:db`, `npm run test:unit` and `npm run check` pass before any commit.
- Add an apply/check/rollback block to `docs/MIGRATION-CHECKLIST.md`.
- No live database change without the owner's approval for that migration.

## Redesign pass, 2026-12-20

Shipped on `feat/product-upgrade`: stages 0 to 6 (`SPEC.md`, `TASKS.md`), desk fixes
`b2b7c2b` and `f3eaabd`, list and accessibility fixes `2ece555`. Priorities and
what was left out: `PRODUCT_OPPORTUNITIES.md`. Next, in order: apply migration
0042 to the live database (owner approval), Razorpay keys and webhook (owner),
a pricing decision for the site, then QR check-in only if a pilot gym asks.
