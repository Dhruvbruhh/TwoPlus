# TwoPlus vs the top 10 gym operating systems

Drafted by OpenCode (deepseek-v4.1-flash-free), then checked and corrected by Claude against the code.

Evidence: `D:/TwoPlus/_work/research/products.csv` and `NOTES.md` (accessed 2026-12-18), section "(c) Gym operating systems: top 10". TwoPlus column: `D:/TwoPlus/TwoPlus-repo/docs/product/MARKET_GAPS.md`.

Rules for reading this table:
- A cell holds only what the cited pages said. UNKNOWN means the page read did not show it, not that the vendor lacks it.
- Vendor claims are not repeated as fact. Prices are as published on the page read.
- "Not shown" and "UNKNOWN" are the same thing here.

| Product | India pricing | UPI / Razorpay | WhatsApp reminders | Member app | Class booking | Close day / cash reconcile | Try without signup | Refunds | Multi-branch |
|---|---|---|---|---|---|---|---|---|---|
| GymSmart | Yearly + GST: Core INR 9999, Advance INR 24999, Enterprise INR 39999 | UPI link in reminder, settles to gym bank account; Razorpay UNKNOWN | Yes | UNKNOWN | UNKNOWN | UNKNOWN | No self-serve trial; demo only | UNKNOWN | UNKNOWN |
| GymForce | Quote only; amounts not published | Razorpay link, pays by UPI, card or netbanking | Yes | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN (AI connector cannot refund) | UNKNOWN |
| MyGymDesk | Starter 699/mo, Growth 1499/mo, Pro 2499/mo, Enterprise 39999/yr, +GST | UNKNOWN | Yes | UNKNOWN | UNKNOWN | UNKNOWN | 7-day, no card | UNKNOWN | UNKNOWN |
| Wellyx | Not India; USD by member count: 79, 119, 189, 219 | UNKNOWN | UNKNOWN (reminders, channel not stated) | Branded app USD 39/mo extra | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |
| GymGo | Flat monthly; amount not published | UPI link in one-tap WhatsApp message | Yes | Browser install, not on Play Store | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |
| Your Digital Lift | From Rs 699/mo (FAQ); tiers not published | UNKNOWN (payment reminders only) | Yes | Yes, member shows personal QR | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |
| GymCRM | 299/mo, 829/3mo, 1495/6mo, 2990/12mo, +GST | No online payment for members | Yes | App, but no online pay | UNKNOWN | UNKNOWN | 7-day trial | UNKNOWN | UNKNOWN |
| Mindbody | Not published | UNKNOWN | UNKNOWN | Staff app shown; member app UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |
| Easy Gym Software | Not published; confirm with team | UNKNOWN | Yes (welcome invite to book a tour) | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |
| Okfit | Lite 500, Basic 1000, Essential 2000, Growth 3000 per month | Online payments limited to some countries | UNKNOWN | Staff and member apps on one plan | UNKNOWN | UNKNOWN | 7-day trial | UNKNOWN | UNKNOWN |
| **TwoPlus** | Not set yet | Partial: UPI recorded by desk; online pay built on the web member page, needs Razorpay keys | Partial: drafts the desk sends; no Business API | Built: Expo member app (`mobile/`), not yet on Play Store | Built: class booking with last-seat lock and waitlist (FLOW_MAP M08) | Built: counted cash vs recorded, variance kept | Built: public `/demo` sample gym | Built: whole-payment refund with reason; partial refunds are a gap | Partial: branches exist, but staff see every branch of their gym |

## Takeaways

- **Close day is the clearest gap.** None of the 38 gym rows in the evidence set describes end-of-day cash reconciliation, and none of these 10 does. TwoPlus has it built (`MARKET_GAPS.md`). This is the one claim here with no competitor answer at all.
- **WhatsApp and UPI are table stakes in India, not a differentiator.** 8 of 11 India gym rows mention WhatsApp (`MARKET_GAPS.md`). GymSmart, GymForce and GymGo already pair a WhatsApp reminder with a UPI or Razorpay link that settles to the gym account. TwoPlus is behind them: it drafts messages and records UPI, but online pay needs Razorpay keys and Business API sends are not started.
- **Trying before signing up is where TwoPlus is genuinely ahead.** Of these 10, only MyGymDesk, GymCRM and Okfit state a no-card trial, and GymSmart is demo-only. A working public `/demo` with no signup is rare in this set.
- **Published India pricing is inconsistent, so price is not a clean comparison.** Three of the ten publish INR tiers (GymSmart, MyGymDesk, GymCRM), Okfit publishes monthly INR, YDL publishes one "from" figure, and GymForce, GymGo and Easy Gym Software hide the amount. Any pricing page TwoPlus ships will be read against a market where half the rivals show nothing.
- **Nine of the ten columns are mostly UNKNOWN, and that limits the claim.** Member app, class booking, refunds and multi-branch are unshown for nearly every row, so this table cannot prove TwoPlus wins those. Multi-branch is UNKNOWN for all 10 rivals, and TwoPlus itself is only partial there, so the comparison says nothing about chains. Only close day, try-before-signup and the India WhatsApp/UPI pair rest on real evidence.

Evidence limits: pages were read as text only, mostly one page per vendor. Absence here means absence from that page, not absence from the product.
