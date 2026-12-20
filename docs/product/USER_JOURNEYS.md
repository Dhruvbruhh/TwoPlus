# User journeys

The full map of 50 journeys (S01 to S06 sales, D01 to D14 desk, T01 to T06 trainer, M01 to M20 member, O01 to O04 operator) is in `docs/FLOW_MAP.md`. It gives each journey's role, route, server path, status and gaps. This page does not copy it. It lists the one journey a sale depends on, the decisive demo, step by step, with the FLOW_MAP id for each step.

## The decisive demo

| # | Who | Step | FLOW_MAP | Status |
|---|-----|------|----------|--------|
| 1 | Gym owner, on a phone | Opens twoplus.fit, taps "Request a demo", gets a reference like D-3F9A21; a double tap saves once | S01, S03 | Built, needs 0038 live |
| 2 | Operator | Sees the request in the inbox and calls back | O01 | Built, needs 0038 live |
| 3 | Operator or owner | Creates the gym and signs in | D01 | Built, not re-run live |
| 4 | Reception | Imports the member roster from CSV; downloads the bad rows, fixes them and imports again | D03 | Built |
| 5 | Reception | Converts a walk-in enquiry into a member | D08 | Built |
| 6 | Reception | Assigns a monthly plan | D05, D09 | Built |
| 7 | Reception | Records a part payment by UPI; the balance shows the rest | D12 | Built |
| 8 | Member, in the app | Sees the balance due | M05 | Partial (online pay is R6) |
| 9 | Member | Books the last seat in a class; a second member is refused | M08 | Built |
| 10 | Member | Logs a workout, also offline | M10, M12 | Built |
| 11 | Trainer | Sees only their own clients and assigns a plan | T01, T02 | Built |
| 12 | Owner | Closes the day: counts cash, sees the difference, saves | D14 | Built, needs 0039 live |
| 13 | Anyone | A second gym's staff cannot see any of it | A04 in `docs/ACCEPTANCE_MATRIX.md` | Built, tested |

## Gaps on this journey

- Steps 1, 2 and 12 need migrations 0038 and 0039 applied live (owner approval).
- Step 3 has not been run on the live site since the last changes (owner action).
- Step 8 shows the balance, but paying from the app waits on R6 and Razorpay keys.

Desk tasks 1 to 5 of `USABILITY_SCRIPT.md` test steps 4 to 7 and 12 with real staff.
