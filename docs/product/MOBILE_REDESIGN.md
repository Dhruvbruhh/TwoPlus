# Member app redesign

Owner's brief, 2026-12-19: rebuild the member app UI and UX so that members and gym owners love it.
This page covers the research, palette, structure and rules. The data, offline and sync code in `mobile/src/lib` stays as it is, with its 90 tests.

## What was wrong (the app as it stood at `c7c713a`)

- **Everything looked the same.** Grey glass on a dark photo, white text, and one white accent. Today's workout, dues and a water tracker all had the same visual weight, so nothing told the member where to look first.
- **Home did nine jobs.** It stacked workout, week, membership, a figures band, level, missions, water, a run link and the next class, in that order, on one long scroll.
- **Classes were hidden.** Booking a class sat in the fourth pane of Train, behind a sideways segmented control. The diet plan was in the fifth pane, apart from Nutrition.
- **The bar was icons only.** The dock had five icons and no labels, so "Community" and "Profile" had to be guessed.
- **It was hard to read in a gym.** Light text on translucent glass over a photo loses contrast in daylight and on cheap screens.

## What the strongest member apps do (from `COMPETITOR_RESEARCH.md`, section (b))

| Pattern | Seen in | Use in TwoPlus |
|---------|---------|----------------|
| Last time's weight and reps shown on every set; rest timer starts by itself | Hevy, Strong, StrengthLog | Already in `workout.tsx` (`lastTimeSets`). Keep it and give it more room |
| Works offline and syncs later | Hevy | Already built (outbox). Show the "waiting to sync" state plainly |
| The coach publishes the week; the member presses one button to start | Ladder | Today's main card: one Start button |
| Book a gym class or visit from the app | Cult.fit | Classes gets its own tab |
| Member shows a code at the desk | Your Digital Lift | Not built (needs a check-in endpoint); listed under Later |
| Log a meal from a photo | HealthifyMe | Already built (`scan.tsx`). One tap from Today and Food |
| Clear cancel and data paths | Sweat | Export and delete stay one tap away in You |

Limit: these apps' pages were read as text, not used hands-on, so their visual design is UNKNOWN (see `COMPETITOR_RESEARCH.md`). The palette below is chosen on its own merits and checked for contrast. It does not copy any app.

## Palette: "Chalk and Volt"

Light, warm and solid. Ink is the colour for actions. Volt is a highlight that only ever sits on ink, or behind ink text. Volt is never used as text on a light background.

| Token | Hex | Use | Contrast |
|-------|-----|-----|----------|
| canvas | `#F4F2EE` | Screen background, warm chalk | |
| surface | `#FFFFFF` | Cards | |
| sunken | `#EAE7E1` | Wells, tracks, inactive chips | |
| ink | `#15171A` | Text, primary buttons, hero cards | 16.1 on canvas |
| textMuted | `#545A61` | Secondary text | 6.2 on canvas |
| textFaint | `#646A71` | Captions | 4.9 on canvas |
| volt | `#C8F135` | Highlights on ink: progress, the selected tab, the streak | 13.8 against ink |
| success | `#187245` | Paid, done | 5.3 on canvas |
| warning | `#975600` | Dues, ending soon | 5.2 on canvas |
| danger | `#BF3328` | Errors, delete | 5.1 on canvas |
| info / protein | `#2B57C9` | Info, protein | 5.7 on canvas |
| carbs | `#9C4C0C` | Carbs | 5.4 on canvas |
| fat | `#B0306A` | Fat | 5.4 on canvas |

Contrast was computed with the WCAG formula. Every text colour is at least 4.5:1 on the canvas and on cards.

## Structure

The bar has five labelled tabs. Coach and Tools are pushed screens, not tabs.

| Tab | Job | Content |
|-----|-----|---------|
| **Today** | "What do I do now?" | An ink hero card with today's workout, one Start button, and the week ring and streak. Then a membership card with days left, dues and Pay. Then the next class with Book. Then quick actions: water, log meal, run, coach. Then level and today's missions in one compact card. |
| **Train** | Training record | Plan, History and Muscles. A Coach button in the header. Import is in History. |
| **Classes** | Booking | Upcoming classes with Book, Cancel and Waitlist, and the offline-request states. Then gym notices, and the gym's address and phone. |
| **Food** | Eating | Today's calories and macros, meals, scan or add a meal, and the coach's diet plan (moved here from Train). |
| **You** | Own record | An ink member pass (gym, name, plan, member code). Then membership, payments, visits, measurements and photos, training setup, tools, export, delete and sign out. |

## Rules

- Each screen has one filled primary action. On Today it is Start workout.
- Each screen that loads data handles loading, error and empty states. Empty never shows while the first load is still running.
- Tap targets are at least 44pt. Numbers use tabular figures.
- Status is always a word, never only a colour.
- Cards are solid white with a soft shadow, with no borders stacked on top. There is no glass and no photo backdrop.
- Text scales with the phone's setting, capped per role, as before.

## What was built

- Theme rewritten to Chalk and Volt (`mobile/src/lib/theme.ts`). Old token names kept, so screens that were not rewritten still pick up the new colours.
- UI kit (`mobile/src/components/ui.tsx`): solid cards, an ink primary button, a volt button for ink cards, a sunken segmented control with a white sliding pill that fills the row, and an ink hero band.
- A new labelled tab bar (`TabBar.tsx`) replaces the icon-only glass dock (`GlassDock.tsx` was deleted).
- Today, Classes (new; it replaces Community) and You were rebuilt. Train lost classes and diet, which moved to Classes and Food.
- Booking logic was moved verbatim from Train into `useClassBooking`. Its offline outbox and waitlist behaviour is unchanged. It is shared by Classes and the Today next-class card through `ClassCard`.
- Workout: the rest timer is an ink bar with a volt fill.
- Fixes found during the pass:
  - the 90-second rest chip read "1.5:30" and now reads "1:30";
  - the weight trend scaled bars from zero, so every bar looked the same, and called the highest weight "best". It now scales to the value range and captions the current weight.

## How it was checked

- `npx tsc --noEmit` in `mobile/` is clean.
- `npm test` in `mobile/` passes 91 of 91 tests. The source-scan tests were updated for the new file names and the Today markers.
- `oxlint` reports warnings only and no errors.
- The Expo web build was checked at 375x812 with the sample membership. Today, Train, Classes, Food, You, Coach, Tools, Workout, Scan, Run and Login were opened. No screen scrolls sideways. Booking a class in the demo flips the card to Booked with Cancel booking.
- NOT checked: a real Android or iOS device, haptics, the dark status bar on a device, VoiceOver or TalkBack, or large font sizes.

## Themes: Solid and Glass, light and dark

Requested after the first rebuild. The member picks under You > Appearance:
- **Look:** Solid or Glass.
- **Mode:** Light, Dark or Match phone.

The choice is saved on the device and applied before the first screen draws, so there is no flash on launch.

| Theme | Surfaces |
|-------|----------|
| Solid light | The Chalk and Volt palette above. |
| Solid dark | Near-black canvas `#0E1012`, charcoal cards `#181B1F`, light text. Status hues are lifted so they read on dark. |
| Glass light | Frosted white panes (62% white, bright 1px edge, inner highlight) over a fixed field of three soft blobs (volt, sky, pink). The tab bar becomes a floating frosted pill. |
| Glass dark | Smoked panes over a dim volt, blue and magenta field. |

How it works:
- All tokens live in one mutable object.
- Module-level styles are wrapped in `themed()`, which rebuilds them on the first read after a change.
- A change remounts the screen stack once and returns to the same route.
- Web gets a real backdrop blur. Native uses the translucent fill over the fixed field.
- Shortcut: native has no per-card blur, because a BlurView per card costs frames in long lists.

Contrast in all four themes is checked by `tests/theme-contrast.test.mjs`. Glass panes are composited over the brightest blob. Every text colour, the status colours, muted text on the hero card and button labels must clear 4.5:1.

On the resource library: its component kits (React Bits, shadcn/ui, Magic UI, Aceternity and the others) are web React and Tailwind. They cannot run in this React Native app. Its design advice was applied instead:
- skeletons and loading, empty and error states;
- confirmation on destructive actions;
- tap feedback;
- tabular numbers and touch targets of at least 44pt;
- one obvious next action per screen.

The same library lists glass and nested cards as an "AI-slop tell". That is why glass is an option and Solid stays the default.

Checked in the Expo web build at 375x812: all four themes; switching live from You; the choice surviving a reload; Today, Train, Classes, Food and You in dark; no sideways overflow. NOT checked on a real phone, including how the glass looks without native blur.

## Motion components from the resource library

The library's free kits (Magic UI, React Bits, Aceternity, Sonner and others) are web React and Tailwind, so their code cannot run here. The patterns worth having were rewritten natively in `mobile/src/components/effects.tsx` (Reanimated and SVG, no new packages). Each one steps aside under Reduce motion.

| Pattern (source kit) | Where it is used |
|----------------------|------------------|
| Number Ticker (Magic UI) | Calories ring on Food, days left on the membership, XP on Today. |
| Shimmer Button (Magic UI) | "Start workout" on Today (`Button shine`), only before the day's workout. |
| Skeleton shimmer | Every `Skeleton`: a light band sweeps across instead of the block pulsing. |
| Border Beam (Magic UI) | Member pass on You, only while the membership is active: the "valid" signal at the desk. |
| Toast (Sonner) | Booking, cancelling, waitlist, and water logged on Today and Food. Errors still use dialogs, because they need a decision. |
| Confetti (Magic UI) | Finishing a workout. |
| Animated tab indicator | The volt pill springs between tabs. |
| Blur Fade (Magic UI) | The existing `Reveal`, now on the class list too. |

Left out on purpose:
- 3D cards, spotlight, meteors, aurora text and particles add noise on a phone and cost frames in lists.
- Marquee and globe have no job in a member app.

Checked in the Expo web build at 375x812: the tab pill slides, the screens render, and there are no console errors and no sideways scroll. NOT checked: toast and confetti on screen (both need a real booking or workout, and the pane is signed in to a real account), and anything on a real phone.

## Gym tab for staff

The app is for members. When the signed-in account is also in `organization_members` (owner, manager, trainer, receptionist or finance), a sixth tab, Gym, appears. Members never see it, because the tab's icon is only set for staff (`tests/localdata.test.mjs` checks this).

What each role sees:

| Section | Roles |
|---------|-------|
| Today at the gym: check-ins, in now | All staff |
| Payments collected today | Owner, manager, finance |
| Check in a member (search by name, phone or code; archived members hidden) | Everyone except finance |
| Ending this week (call button) | All staff |
| Your members (assigned via `members.trainer_id`) | Owner, manager, trainer |
| Open the full desk (twoplus.fit) | All staff |

The reads and the check-in insert use the same tables and row-level security as the web desk: `attendance`, `payments`, `member_memberships`, `members`, `staff`. No migration and no new database function. Payment totals add up today's `paid` rows; `day_close_summary` is not used because 0039 is not live.

Checked against the live database with a receptionist account: the tab appears, the numbers load, and search returns members. Check-in was NOT pressed, because it writes a real attendance row. NOT checked: the owner, manager, trainer and finance views, and a phone.

## Palette: petrol, apricot and sand

The member app moved from Chalk and Volt (near-black, lime, grey-white) to a warmer, brighter set. The owner first asked for dark blue, orange and cream. A plain navy and safety-orange version was tried and then refined to the set below. The token names are unchanged, so no screen code changed; only values in `mobile/src/lib/theme.ts` did.

| Token | Solid light | Solid dark |
|-------|-------------|------------|
| canvas | sand `#F5EFE6` | deep petrol `#08171F` |
| surface | warm white `#FFFCF8` | `#0F2330` |
| text, ink, hero | deep petrol blue `#0E2B3A` | cream text `#F4EEE4`, hero `#15303F` |
| volt (bright action, tab pill, streak) | apricot `#FF7A3D`, petrol label (5.7:1) | same |
| success | sea glass `#1F7A6C` | `#5CC7B2` |
| soft tints | apricot `#FFE6D8`, sea `#DCEFEA`, sky `#E0EBF6`, butter `#FFF0D2` | translucent versions |

Why these:
- Petrol has more depth than flat navy, and the hint of teal ties it to the sea-glass green.
- Apricot is warmer and less like a warning sign than safety orange, and petrol text on it still reads at 5.7:1.
- Sand makes the white cards look like paper rather than grey boxes.

Glass light uses apricot, sea-glass and butter glows over sand; glass dark uses dim apricot, teal and blue over `#06121A`. All four themes pass `tests/theme-contrast.test.mjs`. In glass light, faint text is `#4A5B66` and success is `#196C5F`, so both keep 4.5:1 over the brightest glow.
