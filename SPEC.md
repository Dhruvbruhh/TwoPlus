# SPEC: product upgrade (feat/product-upgrade)

Living file. Facts here were checked on 2026-12-20 unless marked UNKNOWN.

## a. Repo audit

Surfaces (details in `docs/ARCHITECTURE.md`):
- **Web CRM + marketing site**: Vite + React 19 + Tailwind v4 (utilities only) in `src/`. Routes in `src/router.tsx` (`/`, `/app/:category/:module`, `/demo`, `/member`, auth pages). Styles: `src/index.css` (5,594 lines, token block at `:root` / `html[data-mode="light"]`), `src/pages/landing.css` (marketing).
- **Member app**: Expo SDK 58 / RN 0.88 in `mobile/` (own package, expo-router). Theme tokens in `mobile/src/lib/theme.ts` + `palettes.ts`.
- **Backend**: Supabase (Postgres + RLS + RPCs, migrations 0001 to 0037). Cloudflare Worker `worker/index.js` serves `dist/client` and `/api/payments/*`.
- **Demo mode**: `/demo?role=owner` swaps `src/lib/data.ts` to `src/lib/demo.ts`; nothing is saved. Used for browser QA so no real account is touched.
- Component libraries already present: Magic UI-style components in `src/components/ui/`, `motion`, three icon sets (lucide, tabler, hugeicons). No new library will be added.

Verification commands (all run from `TwoPlus-repo/` unless noted):

| Check | Command | Baseline 2026-12-20 |
|---|---|---|
| Typecheck (web) | `npx tsc -b` | exit 0 |
| Lint | `npm run lint` (oxlint, whole repo) | exit 0, warnings only |
| Unit tests (web) | `npm run test:unit` | 56 pass, 0 fail |
| Build (web) | `npx vite build` | exit 0 |
| Typecheck (app) | `cd mobile && npx tsc --noEmit` | exit 0 |
| Unit tests (app) | `cd mobile && npm test` | 110 pass, 0 fail |
| Dev server | `npx vite --host 127.0.0.1 --port 5174` (launch config `crm-demo`) | |
| E2E | `npm test` (Playwright) | NOT RUN: needs `SHOT_EMAIL`/`SHOT_PASS` or a saved real session and writes real rows. Out of bounds for this run. |

## b. Competitors (public sources only)

Research by OpenCode, spot-checked by curl. G2 and Capterra returned 403, so reviews come from SoftwareSuggest and Google Play (thin, vendor-friendly samples).

| Competitor | Workflow | Onboarding | Pricing | Strengths | Complaints | Gap |
|---|---|---|---|---|---|---|
| Gymshim (gymshim.com) | Enquiry to membership, QR check-in, renewals, dues alerts | Demo only | UNKNOWN (no public page) | Lead + renewal alerts; member injury cover with IndusInd (verified) | Member app login failures, Play rating 3.2 (play.google.com/store/apps/details?id=com.gymshim); second complaint UNKNOWN | No price, no self-serve trial |
| Wellyx (wellyx.com/pricing) | Memberships, classes, billing, POS, door access | Demo-led, free migration | USD tiers by active members; $119/$189/$219 seen on page, lowest tier unconfirmed | All features in every plan; WhatsApp/SMS automation | Limited integrations; occasional bugs (softwaresuggest.com/wellyx) | USD pricing, no UPI/GST-first story |
| FitnessForce (fitnessforce.com) | Club CRM, classes, invoicing, staff app | Demo-led | Per user per month, ₹2,499 to ₹9,999 (softwaresuggest.com/fitnessforce; not on vendor site) | Deep club features; large Indian chains | Support quality; "works only on the internet", slow Tally sync | Built for big clubs, opaque cost |
| Easy Gym Software (easygymsoftware.com) | Billing with dues, biometric attendance, WhatsApp automation | Demo, free trial listed | Annual plans; exact INR figure unverified | WhatsApp Business API sequences; biometric sync | Onboarding needs guidance; same tab reachable from several places (softwaresuggest.com/easy-gym/reviews) | No real member app |

What this means for TwoPlus: every competitor is demo-gated; TwoPlus already has a no-signup live demo. Complaints cluster on member-app login, confusing navigation and onboarding. Do not compete on feature count.

Consumer-app primitives borrowed (District, per the user's reference video): a profile hub where every row opens its own page, current value shown on the row, a bottom sheet for appearance, grouped lists with small headings, version at the foot.

## c. Opportunities (max 10, ranked)

| # | Improvement | User problem | Verified evidence | Impact | Effort | Stage |
|---|---|---|---|---|---|---|
| 1 | Solid, high-contrast CRM surfaces (drop photo backdrop + frosted cards, square-ish controls) | Text over a blurred gym photo is hard to read at a busy desk | Demo Overview at 375px: grey "Overview" heading on frosted white; 38 `backdrop-filter` rules in `src/index.css` | High | M | 1 |
| 2 | One Needs-attention row per member | Same member listed twice (dues and renewal), desk acts twice | Demo Overview lists Kabir Nair under DUES and RENEWAL | High | S | 2 |
| 3 | Scannable member directory | Names cut off under tag chips; 8 members per screen | Demo Members: "Sneha Kapo", "Aditya Kulka" truncated | High | M | 3 |
| 4 | Member app account hub with pages, not inline panes | Settings mixed with records; destructive actions inline | Old profile had 4 panes + 7-row list; District reference | Med | S (built) | 4 |
| 5 | Member app type: no monospace UI labels | Mono captions read as code, not as a gym app | `mono` caption variant across tabs | Med | S | 5 |
| 6 | Marketing site free of banned defaults | Italic accent words, pill buttons, mono labels, purple gradients read as template | `landing.css` `.lp-serif`, pill radii, Midnight bloom palette | Med | M | 6 |

## d. Design system

> **Changed 2026-12-23, by the owner's request:** the gym-photo backdrop, ink (black/white) primary colour, framed page and floating rail are back in the CRM, and sign-in uses the same look. Teal is gone. Still banned: frosted glass, pills, uppercase labels, entrance animations, tagline copy. Current token values are in `src/index.css` ("Workspace look"); the colour and radius values below are the older ones.

Direction: **front-desk instrument**. Plain, solid, fast to scan; colour only for state and the one primary action.

Colour tokens (CRM, `src/index.css`):

| Token | Light | Dark |
|---|---|---|
| `--app-bg` | `#EDF0F2` | `#0E1214` |
| `--card` (surface) | `#FFFFFF` | `#161B1E` |
| `--card-hover` / raised | `#F6F8F9` | `#1D2427` |
| `--field` | `#FFFFFF` | `#12171A` |
| `--hairline` / `--hairline-2` | `#DDE2E5` / `#C9D0D4` | `#2A3236` / `#37414A` |
| `--text` / `--text-2` / `--text-3` | `#14181B` / `#465056` / `#5F696F` | `#F2F5F5` / `#B9C3C7` / `#8E9CA1` |
| `--lime` (primary action fill) | `#0B6E62` | `#3CC4AE` |
| `--on-accent` | `#FFFFFF` | `#06201C` |
| `--focus` | `#0B6E62` | `#3CC4AE` |
| `--ok` / `--warn` / `--err` | `#0F7B4D` / `#8A5A00` / `#B42318` | `#6FCF9B` / `#E0B169` / `#F09284` |

Type: Inter only (already loaded). Scale 12 / 13 / 14 / 16 / 20 / 24 / 30 px; weights 400, 500, 600. Labels sentence case, never `text-transform: uppercase`, never monospace.
Spacing: 4px base (4, 8, 12, 16, 24, 32, 48). Radius: 6px controls, 10px cards and panels, 12px sheets; circles only for avatars. No pill buttons.
Elevation: 1px borders by default; shadow only on menus, dialogs and sheets (`0 8px 24px rgba(0,0,0,.12)`).
Breakpoints: 640 / 900 / 1200 px (CRM already uses 900 for rail to tab bar).
Focus: 2px solid `--focus`, 2px offset, on every interactive element.
Motion: 120ms (hover, press), 180ms (sheets, panels), ease-out; all transitions off under `prefers-reduced-motion: reduce`.
Banned: cream/off-white editorial backgrounds, italic accent words in headlines, 01/02/03 labels, monospace UI labels, pill buttons, purple/indigo neon gradients, frosted-glass cards.

Member app (`mobile/`): keep palettes; captions move from mono to the body sans; buttons use `radius.md` not `radius.pill`. The "Glass" look stays an opt-in user setting, not the default (trade-off below).

## e. Trade-offs

- **No live-account QA.** Browser checks run in demo mode (web) and sample mode (app). The real Supabase paths are unchanged; Playwright E2E is not run (credentials).
- **Glass stays as an opt-in member-app look.** Removing a user-visible setting is a functionality change; default stays solid.
- **Marketing typography lost its italic accent words**, which the user picked earlier, because the brief bans them. Fraunces stays for whole section headlines (upright, one colour); Inter for everything else.
- **Flow-field palettes lost their purple stops** (Ancient Purple #895B8A, #3A2A7A), which the user had chosen from feralui, because the brief bans purple/indigo gradients. Lapis, peach and moon white remain.
- **Browser QA limits.** The in-app browser throttles animation frames, so GSAP and Framer entrances can stall mid-fade in screenshots; checks read final computed styles instead (finishing GSAP tweens from the console for QA only). Expo web on 127.0.0.1 logs one pre-existing CORS error for `https://twoplus.fit/api/payments/config`; native builds are unaffected. It was not fixed here because it needs a Worker CORS change and a deploy.
- **Three icon libraries** stay: consolidating touches dozens of files for no user-visible gain this run.
- **`src/index.css` is one large file.** Stage 1 edits the token block and the glass/pill rules in place instead of splitting the file.
