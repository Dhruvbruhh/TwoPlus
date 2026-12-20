# TwoPlus Design System (extracted from repo)

Current web tokens after the 2026-12-20 redesign (solid surfaces, radius 6/10/12, no glass) are in `SPEC.md` section d at the repo root; where this file differs, SPEC wins.

Drafted by OpenCode (deepseek-v4.1-flash-free), then spot-checked by Claude against the code (role table against `src/lib/access.ts`; token values against `src/index.css` and `mobile/src/lib/theme.ts`).

Scope: web dashboard (`src/index.css`, `src/components`) and the member mobile app tokens (`mobile/src/lib/theme.ts`). Every value below is copied from the cited file. Where a file does not exist or a value is absent, this document says UNKNOWN.

Note: `mobile/lib` and `mobile/components` do not exist in this repo. The mobile theme and formatting live in `mobile/src/lib/theme.ts` and `mobile/src/lib/format.ts`.

## 1. Web tokens: fonts, radii, layout (`src/index.css`)

| Token | Value |
|---|---|
| `--font-sans` | `"Inter", "Inter var", system-ui, -apple-system, "Segoe UI", sans-serif` |
| `--font-mono` | `ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Mono", Menlo, Consolas, monospace` |
| `--font-serif` | `"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, "Times New Roman", serif` |
| `--radius-sm` | `10px` |
| `--radius` | `14px` |
| `--radius-lg` | `18px` |
| `--radius-pill` | `999px` |
| `--rail-w` | `64px` |
| `--rail-radius` | `20px` |
| `--rail-top` / `--rail-bottom` / `--rail-left` | `14px` / `14px` / `14px` |
| `--rail-pad` | `10px` |
| `--shell-pad-left` | `96px` |
| `--topbar-h` | `62px` |
| `--topbar-radius` | `16px` |
| `--label-display` | `none` |
| `--blur-card` | `18px` |
| `--blur-shell` | `34px` |

## 2. Web colour tokens, dark (reference) and light (`src/index.css`)

Dark is the default on `:root`. Light overrides on `html[data-mode="light"]`. The app switches by attribute, not `prefers-color-scheme`.

| Token | Dark (`:root`) | Light |
|---|---|---|
| `--app-bg` | `#0b1012` | `#eef0f0` |
| `--topbar-bg` | `rgba(20, 22, 24, 0.66)` | `rgba(255, 255, 255, 0.66)` |
| `--text` | `#f2f5f5` | `#101214` |
| `--text-2` | `#b9c3c7` | `#4a5257` |
| `--text-3` | `#8e9ca1` | `#626a6f` |
| `--hairline` | `rgba(255, 255, 255, 0.1)` | `rgba(0, 0, 0, 0.1)` |
| `--hairline-2` | `rgba(255, 255, 255, 0.18)` | `rgba(0, 0, 0, 0.16)` |
| `--card` | `rgba(255, 255, 255, 0.075)` | `rgba(255, 255, 255, 0.68)` |
| `--card-solid` | `#151c20` | `#ffffff` |
| `--card-hover` | `rgba(255, 255, 255, 0.11)` | `rgba(255, 255, 255, 0.82)` |
| `--card-shadow` | `0 18px 44px rgba(0, 0, 0, 0.34)` | `0 16px 38px rgba(0, 0, 0, 0.14)` |
| `--inset-hi` | `inset 0 1px 0 rgba(255, 255, 255, 0.16)` | `inset 0 1px 0 rgba(255, 255, 255, 0.85)` |
| `--field` | `rgba(255, 255, 255, 0.08)` | `rgba(255, 255, 255, 0.72)` |
| `--field-hover` | `rgba(255, 255, 255, 0.13)` | `rgba(255, 255, 255, 0.92)` |
| `--focus` | `#0e7a6c` | `#1a1a1a` |
| `--lime` | `#ffffff` | `#14181a` |
| `--lavender` | `#ffffff` | `#14181a` |
| `--on-accent` | `#0b0f11` | `#ffffff` |
| `--ok` | `#6fcf9b` | `#0f7b4d` |
| `--warn` | `#e0b169` | `#8a5a00` |
| `--err` | `#f09284` | `#b42318` |
| `--rail-bg` | `rgba(20, 22, 24, 0.72)` | `rgba(255, 255, 255, 0.62)` |
| `--shell-bg` | `rgba(255, 255, 255, 0.05)` | `rgba(255, 255, 255, 0.24)` |

Other `:root` values (`src/index.css`): `--ws-photo: url("/backdrop.jpg")`, `--hero-band: #101214`, `--hero-image` linear-gradient 105deg with `rgba(10,10,11,0.9) 10%`, `rgba(16,16,17,0.7) 46%`, `rgba(16,16,17,0.2) 80%` over the photo, `--ws-tint` gradient at 170deg, and `--ws-bg: var(--ws-tint), var(--ws-photo)`.

Badge status text in light mode has fixed overrides (`src/index.css`): green `#10614a`, amber `#7a4d06`, red `#8d2b1d`.

## 3. Web type scale (`src/index.css`, class rules)

There is no named type-scale token block. Sizes are set per class. Observed values:

| Role | Class and exact value |
|---|---|
| Base body | `body`: `13px`, line-height `1.5`, weight default (`src/index.css`) |
| Page title | `.page-heading h1`: `clamp(24px, 2.2vw, 30px)`, weight `600`, letter-spacing `-0.03em`, line-height `1.1` |
| Page blurb | `.page-heading p`: `12.5px`, max-width `62ch` |
| Eyebrow | `.eyebrow`: `11px`, weight `500`, color `--text-3` |
| Panel heading | `.panel-heading h2`: `15px`, weight `600`, letter-spacing `-0.02em` |
| Stat figure | `.stat > strong`: `26px`, weight `600`, letter-spacing `-0.035em`, tabular-nums (drops to `21px` at `max-width: 820px`) |
| Hero figures | `.board-hero-stats strong`: `clamp(26px, 2.4vw, 32px)`, weight `650`, letter-spacing `-0.03em` (drops to `20px` at `max-width: 480px`) |
| Table header | `th`: `11px`, weight `600` |
| Table cell | `td`: `12.5px` |
| Button | `.btn`: `12.5px`, weight `600`, letter-spacing `-0.01em` |
| Input | `.input`: `12.5px` |
| Badge | `.badge`: `11px`, weight `600`, letter-spacing `0.01em` |
| Muted meta | `.muted`: `11.5px` |
| Topbar context | `.context-text strong`: `12.5px`; `small`: `11px` |

## 4. Web spacing, radii in use (`src/index.css`)

There is no named spacing token scale. Spacing is literal values per rule. Layout values worth reusing:

| Use | Exact value | Source |
|---|---|---|
| App shell padding | `18px 24px 32px var(--shell-pad-left)` | `.app` |
| Main column | gap `18px`, padding `20px 24px 0` | `.main-shell > main` |
| Stats grid | `repeat(auto-fit, minmax(180px, 1fr))`, gap `12px` | `.stats` |
| Stat card | padding `16px`, radius `var(--radius-lg)` | `.stat` |
| Board grid | gap `14px`, columns `1.9fr / 1fr` | `.board` |
| Member grid | `repeat(auto-fill, minmax(min(100%, 232px), 1fr))`, gap `12px` | `.member-grid` |
| Panel | radius `var(--radius-lg)`, border `1px`, blur `var(--blur-card)` | `.panel` |
| Member card | radius `var(--radius)`, gap `6px` in actions | `.member-card`, `.member-card-actions` |
| Button height | `min-height: 40px`, padding `0 15px`, pill radius | `.btn` |
| Input height | `min-height: 38px`, padding `8px 12px`, radius `var(--radius-sm)` | `.input` |
| Icon button | `40px` square, radius `10px` | `.icon-button` |
| Rail button | `44px` square, radius `12px` | `.floating-rail button` |
| Focus ring | `2px solid var(--focus)`, offset `2px`, radius `6px` | `:focus-visible` |
| Motion | `160ms ease` for colour/background transitions; `transform 120ms ease` on `.btn` | `.btn`, `.icon-button`, `.floating-rail button` |

## 5. Web breakpoints (`src/index.css`)

There are no breakpoint custom properties. Media queries use these widths:

| Max width | What changes (examples) |
|---|---|
| `1100px` | `.board` collapses to one column; board table cells hidden |
| `820px` | main padding `16px 14px 0`, gap `14px`; topbar height `56px`; `.stats` two columns; hero stats two by two; heading actions full width |
| `767px` | desktop side rail hidden; `.app` padding `10px 12px calc(84px + env(safe-area-inset-bottom))` for the bottom tab bar |
| `640px` | tables reflow to one card per row; panels allow wrapping |
| `480px` | heading buttons stack full width; member grid one column; buttons, inputs, icon buttons, tabs, card actions get `min-height: 44px` |
| `prefers-reduced-motion: reduce` | defined in several blocks (e.g. lines 3093, 4580, 4945, 5498) |
| `hover: hover` | hover effects scoped to hover-capable pointers (lines 3559, 3666) |

Additional print styles exist at `@media print` (line 2590).

## 6. Touch target rule (44px minimum)

- Mobile tokens set the floor: `export const HIT = 44;` with the comment "Minimum tap target. 44pt is the iOS floor and comfortable on Android." (`mobile/src/lib/theme.ts`).
- Web enforces 44px on small screens: at `@media (max-width: 480px)`, `.btn`, `.input`, `.icon-button`, `.tabs button`, `.member-card-action`, `.member-card-icon` get `min-height: 44px` (`src/index.css`).
- Rail buttons are `44px` by `44px` (`src/index.css`).
- Desktop-only sizes below 44px exist before that query (`src/index.css`): `.btn` `40px`, `.input` `38px`, `.icon-button` `40px` square, `.row-more` `36px`, `.member-card-action` and `.member-card-icon` `36px`, `.platform-admin-link` `min-height: 36px`, `.selection-bar .btn` `32px`, `.table-footer .btn` `36px`. Rule for new work: interactive controls must reach `44px` on touch and at `max-width: 480px`; prefer `44px` as the default minimum.
- Mobile docs state "Tap targets: minimum `HIT` (44)" (`mobile/docs/DESIGN_SYSTEM.md`).

## 7. Copy rules

- Call to action is "Request a demo", never "Book a demo". In the repo the phrase appears only as "Request a demo" (`src/pages/Marketing.tsx` nav, `src/pages/marketing-demo-request.tsx` submit button, sending state "Sending…"). Grep found zero occurrences of "Book a demo" in `src` and `mobile/src`.
- The demo entry link reads "Try the live demo", followed by "The demo is a sample gym in your browser. No sign-up needed." (`src/pages/Marketing.tsx`).
- Money is shown in rupees with Indian digit grouping. Web: `formatMoney` uses `Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: major % 1 === 0 ? 0 : 2 })`, fallback `` `₹${major.toLocaleString("en-IN")}` `` (`src/lib/types.ts`). Mobile: `formatMoney` maps INR to `₹`, uses `Intl.NumberFormat("en-IN")` with zero decimals for whole amounts and exactly two for paise, and returns `sign + symbol + major` e.g. `₹1,23,456` (`mobile/src/lib/format.ts`).
- Dates and times use the `en-IN` locale across the dashboard (e.g. `src/App.tsx`, `src/components/DayClose.tsx`, `src/components/CoachHome.tsx`).
- Other copy tone is not specified in these files. UNKNOWN.

## 8. Components (`src/components`)

| File | One-line use |
|---|---|
| `kit.tsx` | Shared dashboard primitives: `Button` (defaults `type="button"`), `Input`, `Select`, `Title`, `Badge`, `Avatar`, `Stats`. |
| `HoldButton.tsx` | Hold-to-confirm action (default `holdMs = 650`) so destructive submits cannot happen by reflex; keyboard still submits at once. |
| `ErrorBoundary.tsx` | Catches render errors, shows the failure, and offers reload or return to login; exposes `recentErrors()`. |
| `MobileTabBar.tsx` | Fixed bottom tab bar below 768px replacing the desktop rail; role-based tabs plus a "More" sheet. |
| `MemberCard.tsx` | Member card with flip face, goal badge, actions and menu; `MemberCardSkeleton` keeps the 4:5 box while loading. |
| `SummaryBoard.tsx` | Overview board: hero stats band, chart card, goal list and table. |
| `ClassWaitlist.tsx` | Class waitlist view for a session. |
| `CoachHome.tsx` | Coach home view. |
| `DayClose.tsx` | Day close summary for front desk. |
| `FrontDesk.tsx` | Front desk pieces: `MemberPicker`, `HereNow`, `MethodPicker`. |
| `Gst.tsx` | GST fields and billing: `PlanGstFields`, `GstSettings`, `InvoiceBill`. |
| `Leads.tsx` | Enquiry lead history and `LeadFunnel`. |
| `Payroll.tsx` | Payroll view. |

### `src/components/ui`

| File | One-line use |
|---|---|
| `android.tsx` | `Android` image wrapper. |
| `animated-number.tsx` | Animated number display (used by `kit.tsx`). |
| `animated-tooltip.tsx` | `AnimatedTooltip` hover tooltip. |
| `BellToggle.tsx` / `BellToggle.css` | Reminders bell toggle with unread count and panel. |
| `FlipCard.tsx` | Fixed 300x400 flip card, overridden to 4:5 in the member grid. |
| `floating-dock.tsx` | `FloatingDock` navigation dock. |
| `glass-dock.tsx` | `GlassDock` glass navigation dock. |
| `gooey-search.tsx` | `GooeySearch` search control. |
| `interactive-book.tsx` | `InteractiveBook` page-flip experience. |
| `PeekRating.tsx` | `PeekRating` rating widget. |
| `RubberSegment.tsx` | `RubberSegment` segmented control with sliding highlight. |
| `share-sheet.tsx` | `ShareSheet` share dialog. |
| `SlideCommit.tsx` | `SlideCommit` slide-to-confirm control. |
| `social-flip-button.tsx` | `SocialFlipButton` flip social button. |
| `spotlight-navbar.tsx` | `SpotlightNavbar` header navigation. |
| `wave-grid-background.tsx` | `WaveGridBackground` animated background. |

### `src/components/onboarding`

| File | One-line use |
|---|---|
| `InitExperience.tsx` | Gym onboarding draft flow. |
| `FlipIdentityCard.tsx` | Flip identity card step. |
| `RubberSegment.tsx` | Onboarding variant of the segmented control. |
| `identity-card.css`, `init.css`, `rubber-segment.css` | Styles for the above. |

## 9. Mobile theme tokens (`mobile/src/lib/theme.ts`)

`mobile/lib` and `mobile/components` do not exist. Tokens are in `mobile/src/lib/theme.ts`. They mirror the CRM dark glass, with white as the only accent. There is no light mode in this file. UNKNOWN for light values.

| Group | Tokens (exact values) |
|---|---|
| Canvas, glass | `canvas #0B1012`, `surface rgba(255,255,255,0.075)`, `surfaceRaised rgba(255,255,255,0.11)`, `surfaceOverlay rgba(255,255,255,0.16)`, `surfaceSolid #151C20`, `scrim rgba(0,0,0,0.52)`, `sheetScrim rgba(0,0,0,0.6)`, `field rgba(255,255,255,0.08)`, `ink #101214` |
| Depth | `highlight inset 0 1px 0 rgba(255,255,255,0.16)`, `depth 0 18px 44px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.16)` |
| Text | `text #F2F5F5`, `textMuted #B9C3C7`, `textFaint #ADB8BC` |
| Accent | `accent #FFFFFF`, `accentBright #FFFFFF`, `accentText #FFFFFF`, `accentSoft rgba(255,255,255,0.14)`, `onAccent #0B0F11` |
| Metric | `mint #6FCF9B`, `peach #F2A76B`, `pink #F08DB2`, `blue #7FB2F0` (each with a 0.16 alpha soft variant) |
| Status | `success #6FCF9B`, `warning #E0B169`, `danger #F09284`, `info #7FB2F0` (each with 0.16 soft variant); `warningLine rgba(224,177,105,0.4)`; `brandGoogle #4285F4` (brand mark only) |
| Lines, glass | `line rgba(255,255,255,0.1)`, `lineStrong rgba(255,255,255,0.18)`, `glass rgba(18,20,23,0.92)`, `glassBorder rgba(255,255,255,0.18)`, `glassCard rgba(18,20,23,0.5)` |

| Scale | Values |
|---|---|
| `space` | `xxs 2`, `xs 4`, `sm 8`, `md 12`, `lg 16`, `xl 20`, `xxl 24`, `xxxl 32`, `huge 40`; `gutter = space.xl` (20) |
| `radius` | `sm 8`, `md 12`, `lg 24`, `xl 20`, `xxl 28`, `pill 999` |
| `motion` | `fast 140`, `base 220`, `slow 340` (ms) |
| `HIT` | `44` |
| `font` | `regular Inter_400Regular`, `medium Inter_500Medium`, `semi Inter_600SemiBold`, `bold Inter_700Bold` (never pair a `fontWeight` with these) |

Mobile `type` ramp (`mobile/src/lib/theme.ts`):

| Variant | Size / line-height / weight / letter-spacing |
|---|---|
| `display` | 46 / 48 / 700 / -1.6 |
| `h1` | 32 / 37 / 700 / -1 |
| `h2` | 23 / 29 / 600 / -0.5 |
| `h3` | 17 / 23 / 600 / -0.2 |
| `body` | 15 / 21 / 400 |
| `bodyStrong` | 15 / 21 / 600 |
| `small` | 13 / 18 / 400 |
| `smallStrong` | 13 / 18 / 600 |
| `caption` | 12 / 16 / 500 / 0 |
| `mono` | 13 / 18 / 600 / 0 |
| `timer` | 76 / 84 / 700 / -2 |

Mobile glass presets (`glass` in `mobile/src/lib/theme.ts`): `pane`, `control`, `bar`, `glow`, `well`. Exact colours and shadows are in the file at lines 153 to 193.

## 10. Drift and unknowns

- `mobile/docs/DESIGN_SYSTEM.md` describes a burgundy accent and an older type ramp (display 40, h1 28, h2 22, caption 11). The current `mobile/src/lib/theme.ts` has white accent and different ramp values. This document follows `theme.ts`.
- Breakpoint tokens for mobile app layout: UNKNOWN in `mobile/src/lib/theme.ts`.
- Spacing token scale for web: none defined in `src/index.css`; values are literal.
- Icon set or logo rules: not covered by this pass.
- No competitor facts are referenced in this document.
