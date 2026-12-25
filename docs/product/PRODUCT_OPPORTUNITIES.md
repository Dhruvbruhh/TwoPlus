# Product opportunities

Prioritised list for the evidence-based redesign (2026-12-20). Sources:
`COMPETITOR_RESEARCH.md`, `MARKET_GAPS.md`, `QA_REPORT.md` and browser audits of
the demo. Value and effort are 1 to 5 judgements, not measurements. Nothing is
added only because a competitor has it.

| Improvement | User problem | Evidence | Value | Effort | Priority | Status |
|---|---|---|---|---|---|---|
| One Needs-attention row per member | Same member listed 2 to 3 times; desk acts twice | Demo audit: duplicate rows for expired plus dues | 5 | 2 | P0 | Shipped (`9690298`) |
| Check-in not blocked by yesterday's open visit | Desk refused to check a member in | QA walk, DB index `attendance_open_checkin_idx` | 5 | 2 | P0 | Shipped (`b2b7c2b`), migration 0042 not on live DB |
| Add member without email, expiry from plan | Walk-ins have no email; expiry counted by hand | QA walk | 4 | 1 | P0 | Shipped (`f3eaabd`) |
| Long lists stay fast and visible | Attendance rendered 780 rows; bottom rows invisible for about 27 s | Browser: 8,784 DOM nodes, stagger 35 ms x 780 | 4 | 1 | P0 | Shipped (`2ece555`): 100 rows plus Show all |
| Screen readers read figures once | Stats read as "0 1 2 ... 9" | Page text of the Enquiries funnel | 3 | 1 | P1 | Shipped (`2ece555`) |
| Solid, legible CRM surfaces | Glass and photo backdrop cut contrast | Stage 1 contrast check, 15.8:1 to 17.9:1 after | 4 | 2 | P1 | Shipped (`3e3c681`) |
| Plain monthly terms on the site | Rivals' top public complaints are charges and lock-in | Trustpilot and Sitejabber rows in research (d) | 4 | 1 | P1 | Open: needs a pricing decision by the owner |
| QR check-in from member app | Desk queue at peak | Two Indian rivals advertise it | 3 | 3 | P2 | Not started. Site must not claim it |
| WhatsApp API sends | Desk presses send per reminder | 8 of 11 India rows mention WhatsApp | 3 | 3 | P2 | Not started: needs a paid provider and owner approval |
| Online payments live | Members cannot pay in app | Razorpay code exists, no live round trip | 5 | 2 | P1 | Blocked on owner: keys and webhook |

Not chosen: AI coach, marketplace, biometric hardware, branded app builds. No
evidence that independent Indian gyms lose money without them.
