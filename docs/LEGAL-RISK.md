# Legal risk and compliance: member app, website, CRM

Written 26 November 2026. **Not legal advice.** This is an engineering read of the
laws and cases that touch what TwoPlus actually does, checked against the code.
Take it to an Indian lawyer (data protection plus consumer law) before launch;
items marked **Lawyer** need one.

## What TwoPlus handles

From the schema (`supabase/migrations`) and the apps:

- **Identity:** name, phone, email, date of birth, gender, address, emergency contacts.
- **Health and body:** weight, height, body fat, chest, waist, hips, arms and thigh
  measurements, progress photos, workout logs, diet plans.
- **Behaviour:** attendance check-ins, class bookings, GPS runs (kept on the phone),
  meals and water (kept on the phone).
- **Money:** membership prices, payments, invoices (recorded only; no gateway is connected).
- **Staff side:** private trainer notes about members, staff records, sales enquiries (leads).

Where it lives: Supabase Postgres in **eu-west-1 (Ireland)**, the website on
Netlify/Vercel, Google sign-in. There are no analytics or ad SDKs; the AI meal
scanner is switched off (`mobile/src/lib/ai.ts`).

**Who is who under Indian law:** each **gym** is the *Data Fiduciary* for its
members. **TwoPlus** is the gym's *Data Processor* for member data, and a Data
Fiduciary in its own right for gym-owner accounts and website visitors.

## The laws that apply, and when

| Law | In force | What it means here |
|---|---|---|
| **DPDP Act 2023 + DPDP Rules 2025** (notified 13 Nov 2025) | Board now; consent managers 13 Nov 2026; **most duties 13 May 2027** | Notice and consent, children, security, breach reporting, rights, erasure, processor contracts. Penalties up to ₹250 crore (security), ₹200 crore (breach notice, children), ₹50 crore (other) |
| **IT Act s.43A + SPDI Rules 2011** | **Now**, until DPDP replaces them | Body measurements and photos are "physical and physiological condition", i.e. sensitive data: written consent, a privacy policy, a grievance officer, "reasonable security practices" |
| **CERT-In Directions 2022** | Now | Report cyber incidents to CERT-In within 6 hours; keep logs for 180 days |
| **Consumer Protection Act 2019 + Dark Patterns Guidelines 2023** | Now | No subscription traps, hidden cancellation or silent auto-renewal. E-commerce Rules (amended Sept 2026) add a grievance officer, yearly dark-pattern self-audit and a displayed certificate for online sellers |
| **RBI e-mandate framework 2026** | Now, if you add auto-debit | Card/UPI recurring payments need AFA at setup and a pre-debit alert at least 24 hours ahead; easy withdrawal |
| **TRAI TCCCPR 2018 (DLT)** | Now, if you send SMS | Register as principal entity, headers and templates; consent for promotional SMS. WhatsApp sits outside DLT but its own opt-in policy applies |
| **Google Play / App Store policy** | Now | Privacy link in store **and inside the app**, account deletion (in-app plus a web link for Play), Data safety, Health apps declaration, target API 36 (we target 36), Apple 4.8 login rule |

Sources: DPDP Rules G.S.R. 846(E) and the PIB release of 14 Nov 2025; MeitY
commencement dates as restated by the Delhi IT department, 8 July 2026; CCPA
Dark Patterns Guidelines, 30 Nov 2023; Consumer Protection (E-Commerce)
Amendment Rules 2026 (PIB, 10 Sept 2026); RBI Digital Payments E-mandate
Framework 2026; TRAI "Advice to senders"; Apple App Review Guidelines 4.8 and
5.1.1(v); Play Console Help 14151465 and 13634885.

## Cases to learn from

Real enforcement and lawsuits against apps like this one. Most are US cases:
Indian data-protection enforcement only starts with the Board, so these show
where regulators and plaintiffs aim first.

| Case | What happened | Lesson for TwoPlus |
|---|---|---|
| **Frasco v. Flo Health** (N.D. Cal., 2021–2025) | Period-tracking app's analytics SDKs (Meta, Google, Flurry) received in-app health events. Settlements total $59.5M; a jury found Meta liable in Aug 2025 | Never add an analytics or ad SDK to screens with health data. Keep the "no tracking SDK" promise true in every build |
| **FTC v. Flo Health** (2021) | Shared health data after promising privacy | Every sentence in the privacy page must stay true; check it on each release |
| **FTC v. GoodRx** (2023, $1.5M) | Health data sent to Facebook/Google for ads; first Health Breach Notification Rule case | Sharing without consent counts as a "breach" even without a hack |
| **FTC v. BetterHelp** (2023, $7.8M) | Emails and health questionnaire answers used for ad targeting | No retargeting with member emails or phones, ever |
| **FTC v. LA Fitness** (filed Aug 2025, amended Dec 2025) | Gym chain made cancelling near impossible: in person with one manager, or certified mail | If gyms take recurring payments through TwoPlus, cancelling must be as easy as joining. India's "subscription trap" rule says the same |
| **LG München I, 3 O 17493/20** (Jan 2022)* | German court awarded damages because a website loaded Google Fonts and sent visitor IPs to Google | Self-host the website's fonts; `index.html` loads them from Google today |
| **Strava global heatmap** (2018)* | Public activity maps revealed military bases | Runs stay on the phone today; if routes ever sync or share, default to private |
| **MyFitnessPal breach** (2018)* | Around 150M accounts exposed | Have a breach plan before you need one (see below) |

\* From well-known public reporting, not re-checked in this pass. Confirm before
quoting externally.

## Risk list: what to do

Priority: **P1** before real members use it at scale · **P2** before 13 May 2027
or before the store launch · **P3** when the feature arrives.

### P1

**Status 26 Nov 2026:**
- Items 1 (code side), 3 (runbook draft) and 4 are built. They are **not live** until
  migration `0019_minor_guardian_consent.sql` is applied to the production
  database and a new app build ships.
- Item 2 and the lawyer parts of item 1 are still open.
- See `docs/BREACH-RUNBOOK.md` for item 3.

1. **Children.** Gyms have members under 18, and the DOB field is optional with no
   parental-consent flow. DPDP s.9 requires verifiable parental consent before
   processing a child's data (up to ₹200 crore).
   - **Build:** make age or DOB required at member creation. Under 18: record the
     parent's name, phone and consent time, and block app sign-in until it's recorded.
   - **Build:** no progress photos for under-18s.
   - **Lawyer:** what counts as "verifiable" for a gym desk.
2. **Processor contract with each gym.** The Terms say the gym is responsible, but
   there is no data processing agreement.
   - **Lawyer + you:** a short DPA covering: process only on the gym's instructions,
     security, telling the gym about a breach without delay, deletion when the gym
     leaves, a list of sub-processors (Supabase, the web host, Google sign-in, email).
3. **Breach plan.** DPDP: tell affected people and the Board without delay, with a
   full report within 72 hours. CERT-In: report within 6 hours.
   - **You:** name who decides.
   - **Build:** a written runbook, plus logs kept for at least a year (DPDP Rules
     require one year; Supabase's default is shorter).
4. **Privacy link inside the app.** Both stores require it, and the app has none today.
   - **Build:** link it from sign-in and Profile.

### P2

**Status 28 Nov 2026:**
- Built, not live until migrations `0020` and `0021` are applied and a new app build ships:
  - item 5: a one-time notice in the app, recorded by `accept_privacy_notice()`, plus a "Withdraw consent" row in Profile that leads to erasure;
  - item 7: the data location and sub-processors on the Privacy page;
  - item 8: the disclaimer in the notice and in the Terms;
  - item 10: the web deletion page at `/delete-account`.
- `0020` also erases the guardian's name and phone when an account is deleted.
- Still open:
  - item 6: needs your entity name and grievance contact;
  - item 9 and the lawyer parts of 8: need a lawyer;
  - the Play account and forms;
  - Sign in with Apple;
  - item 11: fonts.

5. **Notice and consent in the app.** DPDP and SPDI need a plain, standalone notice
   of what is collected and why, accepted at first sign-in, and withdrawable as
   easily as it was given.
   - **Build:** a one-screen notice with consent recorded, and a "withdraw consent" row in Profile.
6. **Grievance officer and identity.** The website shows only hello@twoplus.fit.
   Publish the legal entity name, address and a named grievance or privacy contact;
   DPDP requires answers within 90 days.
   - **You:** the name and entity.
   - **Build:** add them to the Privacy page.
7. **Say where the data lives.** The database is in Ireland; the Privacy page doesn't
   say so. Cross-border transfer is allowed (no country is blacklisted yet), but the
   notice should state it. Also list sub-processors.
   - **Build:** one paragraph.
8. **Health disclaimer.** The app gives workout plans, calorie targets and BMI.
   - **Build:** "General fitness information, not medical advice; check with a
     doctor before starting" on first run and in Terms.
   - **Lawyer:** liability split between TwoPlus and the gym for injuries.
9. **Terms gaps.** No limitation of liability, governing law or courts, or
   termination and data-return clause. **Lawyer.**
10. **Store items.**
    - Play: a web page for deletion requests (today deletion is app-only).
    - Play: an **organization** developer account. Health apps must use one, and it
      also skips the 12-tester rule.
    - Data safety form and Health apps declaration.
    - iOS only: Sign in with Apple or an equivalent alongside Google (guideline 4.8).
11. **Website fonts.** Self-host the Google Fonts (see the Munich case), so the
    "nothing is sent anywhere" line stays true.
    - **Build:** small change.

### P3

12. **Online payments or auto-renewal** (Razorpay/Stripe are in the schema, not
    connected). Before turning them on:
    - RBI e-mandate rules: AFA at setup, 24-hour pre-debit notice.
    - A one-tap cancel shown at signup.
    - No silent trial-to-paid.
    - Dark-pattern self-audit.
13. **SMS/WhatsApp/email campaigns** from the CRM:
    - SMS: DLT registration plus consent for promotional messages.
    - WhatsApp: opt-in that names the gym.
    - Email: an unsubscribe link.
14. **AI meal scanner.** If it's switched on:
    - Disclose that photos go to an AI provider and name it.
    - Get consent first; no training on member photos.
    - Apple requires disclosure of data sent to AI.
15. **Third-party design assets.**
    - The background comes from FeralUI's gradient studio: confirm its licence
      allows use in an app.
    - The VengeanceUI components were rebuilt rather than copied, but check its
      licence if any code is ever pasted in.
    - Inter is under the OFL (fine).
    - The old gym photo is gone from the app; check where it came from if the
      website still uses it.
16. **Business basics.**
    - Register the entity if not done.
    - GST registration once turnover crosses ₹20 lakh (services).
    - A trademark search and filing for "TwoPlus" (class 9 and 42) before spending
      on the brand.
    - **Lawyer.**

## What's already in good shape

- **Row level security:** each gym sees only its own rows, and members see only their own.
- **No analytics, ad or tracking SDKs.** The website still loads Google Fonts; that's item 11.
- **Self-service export and deletion in the member app.** Health data is erased;
  money records are kept with the identity removed. The Privacy page explains
  this honestly.
- **Progress photos:** private bucket, links that expire after 10 minutes.
- **AI scanner off,** and no model key in the app.
- **No card data is stored;** no payment gateway is connected.
- **Android target API 36,** which meets the Aug 2026 Play requirement.
