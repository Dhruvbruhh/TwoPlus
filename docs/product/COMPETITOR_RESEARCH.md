# TwoPlus competitive research notes

Access date: 2026-12-18. Source file: `competitor-products.csv` (same folder).

## Counts

- Rows: 100 (one row per brand, no duplicates)
- Per category: gym_system 38, member_app 25, booking_payment_retention 16, adjacent_saas 21
- Confidence: high 55, medium 37, low 8
- India-market rows: 24 (Okfit, YDL, GymForce, FitnessForce, Easy Gym Software, MyGymDesk, GymCRM, FitFaat, GymSmart, Torzil Fit, GymGo, VFitnessClub, Cult.fit, FITTR, HealthifyMe, Razorpay, Cashfree, Instamojo, Interakt, Zoho Books, Vyapar, myBillBook, Petpooja, OkCredit, Dukaan, Paytm for Business, BharatPe; Wati and Freshdesk are listed as India plus another country)

Method limits:
- Pages were read as text through a fetch tool. Layout, visual craft, mobile rendering, accessibility and load speed were NOT observed.
- Most rows rest on one page, usually the home or pricing page. App rows rest on US or India App Store listings.
- Figures such as customer counts, revenue lift, uptime and ratings are vendor claims. They are marked that way in the CSV.

## Skipped as inaccessible or without an observable flow

| Product | Reason |
|---|---|
| Gymdesk | gymdesk.com and /features returned HTTP 403 |
| WellnessLiving | Home page returned HTTP 403 |
| ClassPass | classpass.com and /partners returned HTTP 403 |
| ClubReady | Redirected to clubready.club, which returned HTTP 403 |
| Virtuagym | Home page showed no step flow. Help center did not load (CSS error). /pricing returned 404 |
| ABC Fitness | Home page lists features only, with no step flow |
| Daxko | Home page shows no step flow |
| Gymcatch | Home page shows no step flow |
| Xplor Gym | DNS not found |
| Fitli (fitli.in) | DNS not found |
| VIOFIT (viofit.in) | DNS not found |
| GymShakti | Domain is a parked page |
| Gyms24 | Domain redirects to a for-sale page |
| SmartGym (smartgym.in) | Redirects to a domain lander |
| GymBook (gymbook.in) | TLS certificate mismatch |
| Khatabook | Page returned no readable content |
| PhonePe for Business | Page read showed navigation only, with no flow or fees |
| Toast POS | HTTP 403 |
| Canva | HTTP 403 |
| TallyPrime | HTTP 403 |
| Practo | /ray returned 403. /providers flow was too thin to count |
| Duolingo | Page returned no readable content |
| Basecamp, Airtable | Pages read showed no concrete workflow |
| SugarWOD | Page read showed no step flow |
| Zoho Bookings | Flow was read, but the row was dropped so Zoho counts once (Zoho Books kept) |

Partial access, where the row is still counted from another official page: Hevy, Fitbod and HealthifyMe sites returned 403 (App Store listings used). Wodify home returned 403 (help article used). Glofox support returned 403 (pricing page used). Square's fitness page returned 404 (Appointments pricing used). Google Play listings were unreadable for every app tried.

---

**These rankings reflect this evidence set only, not the market.** Each score uses only what the cited page showed. Criteria not checked are marked UNKNOWN and score 0. "Score" is the weighted total out of 100 with UNKNOWN as 0. "Norm" is the score divided by coverage, which is the score within the criteria actually checked. Only rows with high or medium confidence are eligible.

## (a) Websites: top 10

Criteria (weight): buyer clarity (BC, 20), demonstration of actual product (DP, 20), trial/demo path (TD, 15), relevance and trust (RT, 15), mobile usability and accessibility (MA, 15), performance (PF, 10), visual craft (VC, 5).
MA, PF and VC are UNKNOWN for every site because pages were read as text only. Coverage is 70% for all rows.

| # | Product | BC | DP | TD | RT | MA | PF | VC | Score /100 | Coverage | Norm |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | MyGymDesk | 5 | 4 | 5 | 4 | UNKNOWN | UNKNOWN | UNKNOWN | 63 | 70% | 90 |
| 2 | Beyond the Whiteboard | 5 | 4 | 5 | 4 | UNKNOWN | UNKNOWN | UNKNOWN | 63 | 70% | 90 |
| 3 | GymCRM | 5 | 4 | 5 | 3 | UNKNOWN | UNKNOWN | UNKNOWN | 60 | 70% | 86 |
| 4 | CoachRx | 5 | 4 | 5 | 3 | UNKNOWN | UNKNOWN | UNKNOWN | 60 | 70% | 86 |
| 5 | Kahunas | 5 | 4 | 5 | 3 | UNKNOWN | UNKNOWN | UNKNOWN | 60 | 70% | 86 |
| 6 | Okfit | 5 | 3 | 5 | 4 | UNKNOWN | UNKNOWN | UNKNOWN | 59 | 70% | 84 |
| 7 | Kicksite | 5 | 4 | 4 | 3 | UNKNOWN | UNKNOWN | UNKNOWN | 57 | 70% | 81 |
| 8 | GymSmart | 5 | 4 | 3 | 4 | UNKNOWN | UNKNOWN | UNKNOWN | 57 | 70% | 81 |
| 9 | Spark Membership | 4 | 4 | 5 | 3 | UNKNOWN | UNKNOWN | UNKNOWN | 56 | 70% | 80 |
| 10 | Square Appointments | 5 | 3 | 5 | 3 | UNKNOWN | UNKNOWN | UNKNOWN | 56 | 70% | 80 |

Close behind: PushPress 56, Jobber 54, Wellyx 54, Shopify 53, Clubright 53, GymGo 53.

### What to learn from each top-10 website

1. **MyGymDesk**
   - Learn: a three-step setup story (plans, staff, members import) beside INR prices and a no-card trial.
   - Fits TwoPlus: pricing and signup pages.
   - Reject: the internet-only dependency, which TwoPlus can beat with offline desk entry.
2. **Beyond the Whiteboard**
   - Learn: separate individual and gym prices, with trial length stated per tier.
   - Fits TwoPlus: pricing page for gym and member tiers.
   - Reject: AI-logging framing that depends on hardware such as Apple Watch and a TV.
3. **GymCRM**
   - Learn: the whole product fits one sentence, with prices from 1 to 12 months in INR.
   - Fits TwoPlus: landing hero and duration-based pricing.
   - Reject: no online payment for members.
4. **CoachRx**
   - Learn: "send us your spreadsheets" migration, written as the third step of signup.
   - Fits TwoPlus: switching page for gyms using registers or Excel.
   - Reject: per-active-client pricing, which is hard for desk-heavy gyms.
5. **Kahunas**
   - Learn: an installable web app needs no app-store step, plus per-seat pricing with a worked example.
   - Fits TwoPlus: member app distribution and the pricing explainer.
   - Reject: "coming soon" store apps shown on the main page.
6. **Okfit**
   - Learn: INR and USD price ladders side by side, a recorded demo and a 7-day no-card trial.
   - Fits TwoPlus: pricing page and the demo-video slot.
   - Reject: biometric access locked to higher tiers.
7. **Kicksite**
   - Learn: price set by active-member bands, with all features in every tier.
   - Fits TwoPlus: pricing model for small gyms.
   - Reject: trial gated behind a demo form.
8. **GymSmart**
   - Learn: a concrete renewal story (WhatsApp, UPI link, money to gym bank, GST invoice) next to yearly INR prices.
   - Fits TwoPlus: renewals feature page.
   - Reject: a demo-only path with no self-serve trial.
9. **Spark Membership**
   - Learn: one price, a 30-day self-serve trial and the option to skip sales.
   - Fits TwoPlus: trial call to action.
   - Reject: a single high USD price point, which does not suit Indian independent gyms.
10. **Square Appointments**
    - Learn: a plan table that shows card fees per tier side by side.
    - Fits TwoPlus: plan comparison table, showing fees on UPI and cash.
    - Reject: free tier funded by card-processing volume.

## (b) App experiences: top 10

Criteria (weight): first useful action (FU, 15), repeated-task speed (RS, 20), clarity and recovery (CR, 15), navigation (NV, 10), offline and continuity (OC, 10), trust and privacy (TP, 10), accessibility (AX, 10), visual consistency (VS, 10).
AX and VS are UNKNOWN for all apps because no app was used hands-on.

| # | Product | FU | RS | CR | NV | OC | TP | AX | VS | Score /100 | Coverage | Norm |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Hevy | 4 | 5 | 3 | UNKNOWN | 5 | 3 | UNKNOWN | UNKNOWN | 57 | 70% | 81 |
| 2 | Fitbod | 5 | 4 | 3 | 2 | UNKNOWN | 2 | UNKNOWN | UNKNOWN | 48 | 70% | 69 |
| 3 | GymGo (owner app) | 4 | 5 | 4 | UNKNOWN | UNKNOWN | 2 | UNKNOWN | UNKNOWN | 48 | 60% | 80 |
| 4 | Strong | 4 | 5 | 3 | UNKNOWN | UNKNOWN | 3 | UNKNOWN | UNKNOWN | 47 | 60% | 78 |
| 5 | Ladder | 5 | 5 | 4 | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | 47 | 50% | 94 |
| 6 | StrengthLog | 4 | 4 | 4 | UNKNOWN | 3 | UNKNOWN | UNKNOWN | UNKNOWN | 46 | 60% | 77 |
| 7 | Your Digital Lift (QR check-in) | 4 | 5 | 3 | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | 41 | 50% | 82 |
| 8 | Beyond the Whiteboard | 4 | 5 | 3 | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | 41 | 50% | 82 |
| 9 | HealthifyMe | 5 | 4 | 2 | UNKNOWN | UNKNOWN | 1 | UNKNOWN | UNKNOWN | 39 | 60% | 65 |
| 10 | Kahunas | 4 | 3 | 4 | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | 36 | 50% | 72 |

Notes on evidence:
- Hevy's offline score comes from its App Store listing ("works offline and syncs").
- Fitbod's navigation score reflects a reviewer saying navigation is locked during a workout.
- HealthifyMe's trust score reflects its privacy label, which lists identifiers used for cross-app tracking.
- Coverage is low across this list. Do not read it as a usability study.

## (c) Gym operating systems: top 10

Criteria (weight): front-desk efficiency (FD, 20), member and renewal lifecycle (ML, 20), financial clarity (FC, 20), lead conversion (LC, 10), trainer/member handoff (TH, 10), India fit (IF, 10), support and onboarding (SO, 10).

| # | Product | FD | ML | FC | LC | TH | IF | SO | Score /100 | Coverage | Norm |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | GymSmart | 2 | 5 | 5 | UNKNOWN | UNKNOWN | 5 | 3 | 64 | 80% | 80 |
| 2 | GymForce | 3 | 5 | 5 | UNKNOWN | UNKNOWN | 5 | UNKNOWN | 62 | 70% | 89 |
| 3 | MyGymDesk | 3 | 4 | 4 | UNKNOWN | UNKNOWN | 5 | 4 | 62 | 80% | 78 |
| 4 | Wellyx | 4 | 5 | 3 | UNKNOWN | UNKNOWN | 2 | 3 | 58 | 80% | 73 |
| 5 | GymGo | UNKNOWN | 5 | 4 | UNKNOWN | 3 | 5 | 2 | 56 | 70% | 80 |
| 6 | Your Digital Lift | 5 | 4 | UNKNOWN | UNKNOWN | UNKNOWN | 5 | 3 | 52 | 60% | 87 |
| 7 | GymCRM | UNKNOWN | 4 | 3 | UNKNOWN | UNKNOWN | 5 | 4 | 46 | 60% | 77 |
| 8 | Mindbody | 5 | UNKNOWN | 3 | UNKNOWN | UNKNOWN | 1 | 4 | 42 | 70% | 60 |
| 9 | Easy Gym Software | 4 | UNKNOWN | UNKNOWN | 5 | UNKNOWN | 5 | 2 | 40 | 50% | 80 |
| 10 | Okfit | 3 | UNKNOWN | UNKNOWN | UNKNOWN | 3 | 5 | 5 | 38 | 50% | 76 |

- **Best India fit:** GymSmart and GymGo both score 5 on India fit. GymSmart also ranks first overall. GymGo ranks 5th, but its morning renewals list with a one-tap WhatsApp and UPI message is the flow closest to TwoPlus. It is included on purpose for that reason.
- **Why Indian products rank high:** India fit carries 10 points, and the Indian pages happen to describe renewal and GST flows in detail. International products such as PushPress, Walla, Spark and Gym Insight showed strong lead or onboarding flows but low coverage on the other criteria.
- **Coverage gaps:** Lead conversion and trainer handoff are UNKNOWN for most rows because home pages rarely show those flows. The help-docs pages for each vendor would be the next read.

**Reminder: all three rankings reflect this 100-row evidence set and the single pages read. They are not a market ranking.**

## (d) Global gym systems: price, onboarding and complaints (checked 2026-12-20)

Drafted by OpenCode from public pages, then checked by Claude. "Re-checked" means
the listed prices were fetched again with curl and matched. Other cells rest on
the OpenCode read only. Complaints are public reviews, not tested behaviour.
Nothing here was used as a logged-in product: no flows were tried.

| Product | Price shown publicly | Onboarding | Main public complaints | India fit (pages read) | Re-checked |
|---|---|---|---|---|---|
| Mindbody | From $99/location/mo; FAQ says $79 | Demo-led | Cancellation and auto-renew disputes; complex back office (Sitejabber, Trustpilot) | No UPI or GST invoices seen | Yes |
| Glofox | Quote form only | Demo-led | Duplicate charges, slow refunds, GBP 450 off-boarding fee (Trustpilot 3.3, 402 reviews) | No UPI, GST or WhatsApp seen | No |
| Gymdesk | $75 to $200 by active members, 30-day trial, no card | Self-serve | UNKNOWN (review sites blocked) | USD only | Yes |
| PushPress | Free, Pro $159, Max $229; add-ons $79 to $329 | Self-serve, free migration | UNKNOWN (no reviews on open sites) | USD; WhatsApp only in a $329 add-on | Yes |
| Wodify | No price shown; structured data lists $99 | Demo-led, onboarding fee | Suspensions, slow login (one Trustpilot review) | SMS US/Canada only | No |
| GymMaster | $89 / $129 / $209 by member count | Self-serve | UNKNOWN | USD, AUD, NZD | No |
| TeamUp | $119 to $379 by active customers | Demo | Slow service, clunky navigation, billing after a cancelled trial (Trustpilot 2.6, 68 reviews) | India billed in USD | No |
| Zenoti | No public price | Demo-led | UNKNOWN | INR price UNKNOWN | No |

What this changes for TwoPlus: the recurring public complaints are about
money and lock-in (surprise charges, cancellation, refunds), not missing
features. That supports keeping effort on money correctness and plain monthly
terms, and against chasing marketplace, AI agent or branded-app parity.

UX patterns borrowed from consumer apps (observations of public apps, not
measured): District and Zomato put account, orders and help in one profile hub
with grouped rows, which the member app's You tab now follows (stage 4).
Airbnb and Uber keep one primary action per screen and show trip or booking
status at the top; the CRM's Needs-attention list follows the same idea of one
row per member with one primary action.
