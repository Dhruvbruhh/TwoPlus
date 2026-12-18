# TwoPlus product strategy

Working draft, 2026-12-18. Drafted by OpenCode (deepseek-v4.1-flash-free), reviewed against the sources by Claude. Sources: `MARKET_GAPS.md`, `FLOW_MAP.md`,
`ACCEPTANCE_MATRIX.md`, `research/NOTES.md`. Status words below are copied from
FLOW_MAP, not upgraded. "Built, not re-run" is reported as such.

## Vision

An independent Indian gym should be able to run its money, its members and its
training from one honest system that a receptionist can learn in a morning.
TwoPlus is that system: correct at closing time, usable on a desk phone, and
good enough that the owner stops keeping a second book in Excel.

## Positioning

One line: the gym system whose first promise is that the day's cash and the
record agree, for gyms of one to three locations run by an owner and a desk.

Who it is not for: chains and franchise groups that need multi-branch
consolidation, hardware access control or a sales-led rollout; studios whose
business is class packs and memberships sold through a marketplace; and anyone
shopping for an AI coach, a biometric door or a member marketplace.

## Personas

**Owner.** Job: know by tonight whether the gym made what reception says it
made, and which memberships are about to lapse. Pain: money lives in a drawer,
a register and a WhatsApp thread, and the only reconciliation happens when
something feels wrong. Success measure: close day ends with counted cash equal
to recorded cash, or a variance the owner can explain, and the renewal list is
the owner's to-do list rather than memory.

**Receptionist.** Job: check a member in, take a payment, add a new joiner, in
seconds, with a queue at the desk. Pain: switching cost of re-typing a roster,
and being blamed for a shortfall they did not cause. Success measure: a member
found and checked in without leaving the search box, a payment recorded once
and visible as pending until it is confirmed, and no step that needs the owner.

**Trainer.** Job: put a programme and a diet in front of a member and see
whether they followed it. Pain: plans written in a notebook or a chat, then
replaced with no record of which version the member is on. Success measure: the
assigned plan appears on the member's phone and logged sets come back.

**Member.** Job: know when the plan expires, what to do in today's session, and
what was logged last time. Pain: dues and visits are things they must ask the
desk about. Success measure: the member can see the plan state, book or cancel
a class, and log a workout with no signal and no lost sets.

## Jobs to be done

1. Take a payment and close the day with the drawer matching the record.
   Journeys D12, D14.
2. Turn an enquiry into a member and not lose the follow-up. D08, D05.
3. Move a roster off a register or Excel without retyping it. D03.
4. Renew a member before expiry, with a message the member can act on. D10, M04.
5. Correct money after the fact without corrupting totals. D13.
6. Hand a trainer's programme to the member's phone and get the logs back. T02, M10.
7. Fill the last seat in a class without selling it twice. M08, M09.
8. See the product working before speaking to anyone. S01, S04.

## Value proposition

For an independent gym owner who cannot currently prove that the day's cash
matches the day's record: TwoPlus keeps pending and confirmed payments apart,
keeps refunds whole and reasoned, and closes the day with a counted-cash
variance instead of a guess. The same system carries members, renewals,
classes, training plans and a member app, so the owner is not buying a
bookkeeping tool plus a spreadsheet plus a chat thread. The claim is narrow on
purpose: money correctness first, then the desk work around it.

## Feature priority

Status is exactly FLOW_MAP's. Bucket is a strategy call, not a status.

| Feature | FLOW_MAP | Status | Bucket |
|---|---|---|---|
| Demo request to operator inbox | S01, S03 | Built | MVP now |
| Public demo sample gym, no signup | S04 | Built | MVP now |
| Signup and onboarding | D01 | Built, not re-run | MVP now |
| Staff invites | D02 | Built | MVP now |
| CSV roster import with rejected-row export | D03 | Built | MVP now |
| Member search | D04 | Built, not re-run | MVP now |
| Add member with optional plan | D05 | Built, not re-run | MVP now |
| Desk check-in | D06 | Built | MVP now |
| Enquiry, follow-up, convert | D08 | Built | MVP now |
| Membership plans | D09 | Built, not re-run | MVP now |
| Renew membership, replay safe | D10 | Built | MVP now |
| Record payment, pending vs confirmed | D12 | Built | MVP now |
| Close day, expenses, reports | D14 | Built | MVP now |
| Assign workout plan | T02 | Built | MVP now |
| Member claims account | M01 | Built | MVP now |
| Workout logging and offline outbox | M10, M12 | Built | MVP now |
| Book a class seat, last-seat row lock | M08 | Built | MVP now |
| Cancel a class booking | M09 | Built | MVP now |
| Member export and delete | M20 | Built | MVP now |
| Check in an expired or frozen member | D07 | Partial | Next |
| Freeze and resume | D11 | Partial | Next |
| Upgrade or cancel a membership | D11 | Missing | Next |
| Whole-payment refund and invoice void | D13 | Partial | Next |
| Replace an active programme | T03 | Partial | Next |
| Class reschedule and cancel-class | T05 | Partial | Next |
| Member sees dues and pays online | M05 | Partial | Next |
| Member renewal request with a recipient | M04 | Partial | Next |
| Rest timer survives backgrounding | M11 | Partial | Next |
| Progress photo | M15 | Partial | Next |
| Nutrition and run tracking | M16, M18 | Partial | Later |
| Platform plan and subscription admin | O02 | Partial | Later |
| Support case flow | O04 | Missing | Later |
| QR or biometric check-in from the member app | none in FLOW_MAP | Missing | Later |
| WhatsApp Business API sends | none in FLOW_MAP | Missing | Later |
| Biometric hardware integration | none in FLOW_MAP | Missing | Not building |
| AI coach | none in FLOW_MAP | Missing | Not building |
| Member marketplace | none in FLOW_MAP | Missing | Not building |

Features MARKET_GAPS names without a FLOW_MAP journey (GST on invoices, the
day-close variance test, self-serve free signup) are not scored in this table.
GST appears in MARKET_GAPS as built; this document does not restate that as a
verified journey.

## Differentiation

MARKET_GAPS reports that none of the 38 gym-system pages read describe an
end-of-day close or cash reconciliation, and one of 38 offers a try-before-
signup product. TwoPlus has both, and its money claims rest on tests rather than
copy: integer paise, pending kept out of the balance, retry-safe writes, day
close with variance, two-gym isolation (MARKET_GAPS; ACCEPTANCE_MATRIX A04,
A13). Import is parity, not differentiation: 14 of 38 already mention it.

Hypothesis caveat, kept from MARKET_GAPS: "not shown" means the pages read did
not describe it, and a vendor may have it behind a login or a help page. Every
gap above is a hypothesis until a gym owner confirms the pain or deeper help
docs confirm the absence. Nothing here is a market ranking, and the 100-row
evidence set is one page per brand, read as text.

## Roadmap, next three steps

1. Close the money holes the flow map already names: upgrade and cancel have no
   server path (D11), refunds are whole-payment only and void has no reason
   (D13). Both are the same promise as close day, so they are next.
2. Put the built-but-not-re-run desk and member paths in front of one pilot gym
   on staging: import a real roster (D03), take a payment, close a day, and run
   signup and invites (D01, D02). ACCEPTANCE_MATRIX records that nothing has
   been run on staging or a device.
3. Confirm the hypothesis with three owners, as MARKET_GAPS proposes, before
   building QR check-in or WhatsApp Business API sends. Record which of the two
   they ask for and what they would pay for it.

## Monetization

Recommendation framed as an assumption, for the owner to decide: charge the gym
a flat subscription per location rather than per active member, so the desk is
not punished for growing its roster, and keep the member app inside that price.
Reason from the evidence: per-active-client pricing is the thing NOTES marks as
hard for desk-heavy gyms (CoachRx), and member-band pricing (Kicksite) is the
alternative worth comparing. No price point is proposed here, because no input
file supports one. Open questions for the owner: whether GST invoicing is a paid
tier or included, whether online member payments carry a convenience fee, and
whether the free signup stays free forever or becomes a time-limited trial.
