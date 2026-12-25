# Market gaps and opportunities

Evidence: 100 products researched on 2026-12-18 (38 gym systems, 25 member and
coaching apps, 16 booking and payment tools, 21 adjacent SaaS; 24 India-market
rows). Each row rests on official pages that were opened, mostly the home or
pricing page, read as text. The evidence is in `competitor-products.csv` and
`COMPETITOR_RESEARCH.md` (same folder); this page is the summary.

**What this evidence can and cannot show.** "Not shown" below means the pages
read did not describe it. A vendor may still have it behind a login or on a help
page. So every gap here is a **hypothesis** until a gym owner confirms the pain
or a deeper read of help docs confirms the absence. Nothing below is a market
ranking.

## How often 38 gym-system pages describe each capability

| Capability | Gym rows describing it (of 38) | India gym rows (of 11) | TwoPlus today |
|---|---|---|---|
| End-of-day close or cash reconciliation | 0 | 0 | Built: Close day (0039), counted cash vs recorded, variance kept |
| Try the product without signing up | 1 | 0 | Built: `/demo` sample gym in the browser |
| Pending vs confirmed payments kept apart | 2 | 1 | Built: pending does not change the balance |
| Refunds | 1 | 1 | Built: whole-payment refund with reason (0041) |
| Self-serve trial with no card | 7 | 3 | Built: free signup |
| Roster import or migration help | 14 | 3 | Built: CSV import with preview and rejected-row export |
| WhatsApp reminders | 10 | 8 | Partial: WhatsApp drafts the desk sends; no Business API |
| UPI | 7 | 3 | Partial: UPI recorded by the desk; online pay needs Razorpay keys |
| GST invoices | 5 | 5 | Built: GST on invoices |
| QR or biometric check-in | 5 | 5 | Missing: desk search check-in only |
| Waitlist for full classes | 2 | 0 | Built: class waitlist |

## Opportunity matrix

Scores 1 to 5. Priority = customer value + differentiation + feasibility, read
with judgement, not a formula.

| Opportunity | Customer problem | Competitors addressing it (pages read) | Our proposed solution | Complexity | Priority | Status |
|---|---|---|---|---|---|---|
| Trustworthy money at closing time | Owner cannot tell if the drawer matches what reception recorded | None of 38 | Close day with variance, pending kept apart, refunds with reason, all retry-safe | Built | 1 | Hypothesis: validate with 3 owners in the pilot |
| See it work before talking to sales | Indian gym sites mostly offer a demo call, not a working product | 1 of 38 | Public `/demo` sample gym plus a demo request routed to an operator inbox | Built | 1 | Verified absence on pages read |
| Leave the register or Excel in one sitting | Switching cost: re-typing hundreds of members | 14 of 38 mention import; 1 (CoachRx) makes it a signup step | CSV import with preview, duplicate skip, rejected-row download | Built; add a "send us your sheet" step on the site | 2 | Built |
| Renewal list with a one-tap message | Owners chase renewals by memory | GymGo, GymSmart (confirmed on their pages) | Renewals list with WhatsApp draft and pay link | Built | 2 | Parity, not a differentiator |
| QR check-in from the member app | Desk queue at peak hours | YDL, Easy Gym Software | Member shows a code, desk scans | Medium (camera on web, code rotation) | 3 | Not started |
| WhatsApp Business API sends | Desk must press send for each reminder | 8 of 11 India rows mention WhatsApp | Provider integration behind a setting | Medium, paid provider, needs owner approval | 3 | Not started: needs a provider and spend |
| Partial refunds and membership upgrade or cancel | Money corrections and plan changes | GymForce mentions refunds | Refunds table subtracted by every total; upgrade and cancel RPCs | Medium | 2 | Gap in TwoPlus |

## Our strongest advantages (supported by tests, not claims)

1. Money correctness: integer paise, pending vs confirmed, retry-safe writes, day close. DB tests: A04, day_close, refunds.
2. Tenant isolation proven by tests with two gyms (isolation suite, A13).
3. A working public demo and a real lead path into an operator inbox.

## Not to build because a competitor has it

Biometric hardware integration, an AI coach and a marketplace appear on rival
pages, but nothing in this evidence shows Indian independent gyms losing money
without them. They stay out until a pilot gym asks.
