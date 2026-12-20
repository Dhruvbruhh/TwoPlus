# Pass 5: UI/UX polish checklist

Every route in `mobile/app` was walked against the pass-5 checklist: one clear
primary action, content clear of the floating dock, theme-only spacing/type/
radius, loading skeleton, teaching empty state, error with retry, success
feedback, 44pt targets and labels, large-text and long-name handling, Android
back and keyboard behaviour, and motion gated on Reduce motion.

Legend: **[x]** done in this pass, **[·]** already met on arrival and re-verified.

Shared changes that apply everywhere:

- [x] `src/components/ui.tsx`: compact `Button` is now 44pt tall (was 40); `SectionHeader` action is labelled and has a 44pt target; `T` accepts `accessibilityLiveRegion` so save/error lines are announced.
- [x] `src/lib/theme.ts`: added `type.timer` (run clock), `color.warningLine` (PR badge edge), `color.glassCard` (login pane), `color.brandGoogle` (Google mark only). No new palette hue.
- [x] Scroll content on modal screens now ends with `space.huge` bottom padding so the last row clears the home indicator.

## Login (`app/login.tsx`)

- [x] Error banner announces itself (`accessibilityLiveRegion="polite"`); notice and info already did.
- [x] Email `returnKeyType="next"` moves focus to the password field; password is `go` and submits.
- [x] Password field gets `autoComplete="current-password"` / `textContentType`; email gets `textContentType`.
- [x] Login pane tint and Google mark moved onto theme tokens.
- [·] One filled action (Sign in); Google is glass; forgot/policy links are 44pt; keyboard avoidance and scroll already present; reveal-password button labelled.
- [·] No skeleton needed (no fetch on this screen); empty state not applicable.

## Root gate (`app/_layout.tsx`)

- [·] Font/auth loading uses a centred spinner on canvas; account-switch prompt is a scroll with one primary (Discard) and one secondary (Keep), both labelled by text.
- [·] Android back is consumed by the navigator until a choice is made.

## Tabs shell and legal/onboarding gates (`app/(tabs)/_layout.tsx`)

- [·] Consent, privacy-notice and onboarding gates render inside `Screen` with one filled action each, and all their text is real copy (no lorem).
- [·] Floating dock: 44pt items, hitSlop, screen-reader labels, selected state, and the pressed/selected springs respect Reduce motion.
- [·] `tabBarSpace()` keeps every tab's last row above the dock.

## Home (`app/(tabs)/index.tsx`)

- [x] "Today's workout" pane now uses `surfaceOverlay` / `lineStrong` tokens instead of raw `rgba()` values.
- [x] Load-failure card is announced to screen readers.
- [·] Single filled action is Start workout; water adds are secondary; the run card is a tappable card, not a second primary.
- [·] Skeleton rows during load; teaching empty state when no plan; error card with Try again; pull-to-refresh.
- [·] Long gym name, class name and membership plan truncate with `numberOfLines`; the week strip is one accessible group; card press springs are reduced-motion aware.

## Train (`app/(tabs)/train.tsx`)

- [x] Classes pane now has exactly one filled action: the next class that can actually be booked. Everything else (booked, requested, full) is secondary.
- [x] Diet macros no longer render calories with a `g` suffix ("2000g" → "2000"); units are per macro.
- [x] Plan exercise names cap at two lines instead of squeezing the sets/reps caption.
- [x] Error card is announced to screen readers.
- [·] Skeleton on first load, per-pane teaching empty states, offline booking/cancel queue with honest copy, haptics on book/cancel.
- [·] Segmented pane control scrolls sideways for large text and is a `tablist`.

## Coach (`app/(tabs)/coach.tsx`)

- [x] A cached copy shown after a failed refresh now says so, with Try again, before the member reads the trainer or plans. Previously the stale copy looked fresh.
- [·] Skeleton, no-coach empty state, whole-screen error with retry, call/email target labels, truncation on plan names.

## Community (`app/(tabs)/community.tsx`)

- [x] Notification titles cap at two lines and class names at one, so long gym copy cannot push the date off-row.
- [x] Mark-as-read confirms with a success haptic.
- [·] Skeleton, teaching empty state, error with retry, unread dot, phone button labelled by its number.

## Nutrition (`app/(tabs)/nutrition.tsx`)

- [x] Slot chips and the per-item serving steppers are now 44pt (were 32 and 30).
- [x] Delete-meal icon has a 44pt target.
- [x] The manual-add sheet scrolls and adjusts for the keyboard, so Save cannot sit under the keyboard; backdrop is labelled and dismissible.
- [x] Meal slot label is humanised ("snack" → "Snack"); save, water add and delete confirm with haptics.
- [x] Error card announced to screen readers.
- [·] Calorie ring as the single hero number, skeleton shaped like the card stack, teaching empty state, error with retry, "Scan meal" as the only filled action.

## Profile (`app/(tabs)/profile.tsx`)

- [x] Weight check-in field is labelled for screen readers; save/error lines are announced.
- [x] Photo upload confirms with a success haptic.
- [x] Load-failure card announced.
- [·] Single panes empty-state teaching, skeleton, settings rows 52pt with labels, typed DELETE confirmation, offline write queue with retry, progress photos with long-press delete plus an accessibility action.
- [·] Long name/email/org lines truncate cleanly beside the avatar.

## Tools (`app/(tabs)/tools.tsx`)

- [x] Every sex/activity chip is 44pt (were 36/34).
- [x] Each numeric field exposes its visible label to assistive tech.
- [x] Water quick adds confirm with a light haptic.
- [·] Skeleton on load, error with retry, back affordance to Profile in the header, secondary-only actions (calculators have no competing primary).

## Workout (`app/workout.tsx`)

- [x] Finish summary scrolls inside a capped sheet, so a long PR list or large text cannot clip Done; it is marked `accessibilityViewIsModal` and Escape dismisses it.
- [x] Record badge edge is the `warningLine` token; its exit animation is skipped under Reduce motion (entry already was).
- [x] Rest-time chips are 44pt tall.
- [·] Log-set row is 56pt and swipeable, set rows 44pt, close button labelled, Android back confirms, keyboard avoidance, haptic on log/rest/PR, skeleton and error with retry, teaching empty state.

## Exercise history (`app/exercise.tsx`)

- [x] Close control is now a 44pt labelled button (was a bare 24px icon).
- [x] A failed load shows the error and Try again instead of falsely claiming "No history yet".
- [x] Scroll content clears the home indicator.
- [·] Skeleton, teaching empty state, long exercise name capped at two lines, records/volume/history blocks from real sets.

## Run (`app/run.tsx`)

- [x] Clock and distance now come from `type.timer` / `type.h1` and `font.bold` instead of literal sizes and the `"Inter_700Bold"` string.
- [x] Share and Back controls are 44pt and labelled.
- [x] A failed save now says the run is still in memory and how to retry.
- [·] One filled action (Start → Finish), location-denied state offers Settings and Try again, Android back asks before discarding, saved screen has a single Done plus a quiet Share.

## Scan (`app/scan.tsx`)

- [x] Meal-slot chips and the remove-item control are 44pt.
- [x] Saving a meal is wrapped: success confirms with haptic and leaves; failure keeps the draft and explains.
- [x] Manual-entry scroll adjusts for the keyboard, including iOS content insets.
- [·] Open camera is the only filled action; library and manual entry are secondary/ghost; permission and analysis failures are stated plainly with manual entry as the path forward; closing resets the draft.

## Import (`app/import.tsx`)

- [x] Close control is a 44pt labelled button (was a bare icon).
- [x] A read/import failure offers Try again; success confirms with a haptic and the result card.
- [x] Scroll content clears the home indicator.
- [·] Choose-file is the single filled action in each state; skipped-row and duplicate-day counts are explained in plain words.

## Verification

Run from `mobile/`:

| Check | Result |
|---|---|
| `npm run typecheck` | pass, 0 errors |
| `npm test` | pass, 84 tests, 0 failures |
| `npx expo export --platform web` | pass, 18 web bundles + index.html |

Not done: no device/simulator visual pass, so layout on a real phone and the
native keyboard/back behaviour were not observed in this run; only the code
paths and the web bundle were checked.
