# Product requirements: the "Next" bucket

Scope: the features `PRODUCT_STRATEGY.md` marks **Next**. The "MVP now" features are built and tested (`QA_REPORT.md`).
Each requirement has a user, a rule and acceptance checks. A requirement is done only when its checks are automated tests that pass.

Shared rules for every item:
- Money is integer paise. Only `paid` payments count toward a balance or a day total.
- Every write is a security definer RPC that checks `org_has_role` and calls `log_activity`.
- A retry of the same request never writes twice.
- Staff see a plain reason when an action is refused, never a raw database error.

## R1. Upgrade or cancel a membership (FLOW_MAP D11)

User: owner or manager at the desk.

- Upgrade: the current membership ends today. The new plan starts today. The unused days of the old plan become a credit against the new price, rounded down to the rupee.
- Cancel: the membership ends on a date the staff member picks, today or later, and a reason is required. No refund is created automatically; a refund goes through R2.
- A cancelled or upgraded membership stays in history and is never deleted.

Checks:
- Upgrade on day 10 of a 30-day Rs 3,000 plan to Rs 9,000 for 90 days leaves Rs 7,000 due.
- Trainer and reception roles are refused.
- Cancel without a reason is refused.
- Two gyms: staff of gym A cannot cancel a membership in gym B.

## R2. Part refund and void reason (D13)

User: owner, manager or finance.

- A refund can be less than the payment. The total refunded can never go over the amount paid.
- Each refund is its own row with amount, reason, staff member and time. Today the whole payment is flipped to `refunded` (0041). The new design replaces that for new refunds and keeps old rows readable.
- Close day subtracts refunds on the day they are made, not the day of the payment.
- Voiding an invoice needs a reason of 3 or more characters.

Checks:
- Rs 2,000 paid, refund Rs 500, then Rs 1,500: both allowed. A third refund of Rs 1 is refused.
- A refund made today on last week's payment lowers today's close-day total.
- A void without a reason is refused.

## R3. Check-in of an expired or frozen member (D07)

User: reception.

- The check-in screen shows "Expired on <date>" or "Frozen until <date>" in words, not only in colour.
- Reception can still check the member in after confirming. The check-in is marked as an override and logged.

Checks:
- An expired member's check-in needs a second tap and is stored as an override.
- The activity log shows who allowed it.

## R4. Member renewal request reaches staff (M04)

User: member in the app; staff on the web.

- "Renew" in the member app creates a request that appears in the desk's follow-ups with the member, plan and date.
- Staff mark it done when the renewal is recorded. The member sees "Request sent" and then "Renewed".

Checks:
- A request from gym A's member appears only in gym A's follow-ups.
- A second tap within 24 hours does not create a second request.

## R5. Reschedule or cancel a class (T05)

User: trainer or manager.

- Moving a class keeps its bookings. Each booked member gets a notice with the old and new time.
- Cancelling a class cancels its bookings and tells each member.
- Capacity still holds: a move to a smaller room never leaves more bookings than seats; the move is refused instead.

Checks:
- Rescheduling a full class keeps every booking.
- A move that would overbook is refused with a reason.

## R6. Member pays dues online (M05)

User: member.

- The member sees the amount due and a Pay button when the gym has Razorpay set up.
- A payment shows "pending" until the Razorpay webhook confirms it. Only then does the balance drop.
- Without Razorpay, the button is hidden and the member sees the desk phone number instead.

Checks:
- A webhook replay with the same event id records the payment once (already covered by `gateway_record_payment`).
- A failed payment never lowers the balance.

## Out of scope here

QR or biometric check-in, WhatsApp Business API, nutrition and run tracking, and support cases.
They wait for the owner interviews in `PRODUCT_STRATEGY.md`, roadmap step 3.
