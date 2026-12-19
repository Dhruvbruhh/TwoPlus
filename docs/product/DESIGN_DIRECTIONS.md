# Design directions

The v2 brief asks for three directions, a comparison and one choice. All three start from what exists: one token set in `src/index.css` with dark and light modes. Each workspace already stores its own mode (`src/lib/theme.tsx`, default `dark`). Token values are in `DESIGN_SYSTEM.md`.

The users decide the order of priority. Reception works in a bright lobby on a shared desktop or a mid-range Android phone. The owner checks money at night on a phone. The member uses the Expo app. These directions cover the staff web app only; the member app keeps its own theme (`mobile/src/lib/theme.ts`).

## A. Dark glass, refined (keep)

What it is: today's look. A dark backdrop photo with blurred glass cards and white as the only accent (`--blur-card: 18px`, `--card: rgba(255,255,255,0.075)`). Body text is 13px.

Changes: raise body text to 14px and table cells to 13.5px. Keep everything else.

- Good: it is premium and distinct; nothing to rebuild; screenshots and the sales kit already use it.
- Bad: 13px text and 8% glass on a photo are hard to read in a bright lobby. Blur costs frame rate on low-end Android browsers. Status colours sit on a moving background, so their contrast changes from card to card.

## B. Desk ledger (light, solid, larger type)

What it is: the light mode as the default for new workspaces. Cards become solid (`--card-solid`) under 767px. Body text is 14px and money figures 15px, using tabular numbers. Status always uses a word plus a colour, never colour alone. Dark glass stays one click away in Settings.

- Good: it reads in daylight and on cheap screens. It matches paper registers and Tally-style tools, which desk staff already know. Blur is removed where phones struggle. Most of it is token changes, not new screens.
- Bad: it looks less distinct in a sales demo. Light-mode screenshots need retaking. Existing workspaces keep dark unless the owner switches.

## C. Phone counter (task-first mobile)

What it is: under 767px, each desk job (check-in, take payment, close day) becomes a full-screen step. It has a large number pad for amounts and one primary button at the bottom.

- Good: one-handed use at the counter, fewer wrong taps on money, and it matches how UPI apps take amounts.
- Bad: it means new screens for three jobs plus new tests. It duplicates flows that work today, which goes against "do not rebuild working screens without a reason". It is unproven until the usability test shows the current dialogs fail on a phone.

## Decision table

Scores are 1 (poor) to 5 (good). They are judgements from the code and the brief, not measurements. The pilot (`USABILITY_SCRIPT.md`) is the measurement.

| Criterion | Weight | A. Dark glass | B. Desk ledger | C. Phone counter |
|-----------|--------|---------------|----------------|------------------|
| Reads in a bright lobby | 3 | 2 | 5 | 4 |
| Works on low-end Android | 3 | 2 | 4 | 4 |
| Money entry errors | 3 | 3 | 3 | 5 |
| Build cost (5 = cheapest) | 2 | 5 | 4 | 1 |
| Risk to working flows (5 = lowest) | 2 | 5 | 5 | 2 |
| Sales demo appeal | 1 | 5 | 3 | 4 |
| **Weighted total (of 70)** | | **46** | **57** | **49** |

## Choice: B, Desk ledger

B wins on the two things the desk does all day: reading and typing amounts on cheap screens. It is mostly token changes, so it puts no working flow at risk. C's money keypad is the best single idea. It waits for evidence: if task 2 or task 5 of the usability script fails on a phone, build C's keypad for those two jobs only.

Build steps for B:

1. `DEFAULT_THEME` to `{ mode: "light" }` for new workspaces only. An existing workspace keeps its stored mode.
2. `body` 13px to 14px; `td`, `.btn` and `.input` 12.5px to 13.5px; money figures `font-variant-numeric: tabular-nums`.
3. Under `max-width: 767px`: cards use `--card-solid` and drop `backdrop-filter`.
4. Check every badge has a text label (most already do), and contrast is at least 4.5:1 in light mode.
5. Before and after screenshots at 375px and 1280px of Overview, Members, Payments and Close day, saved under `docs/product/screens/`.

## Built (2026-12-19)

Steps 1, 2, 3 and 5 are done; screenshots are in `screens/` with an index in `screens/README.md`.
- Step 1 needed almost nothing: `organizations.theme_mode` already defaults to `light` (0003). Only the pre-load default in `src/lib/theme.tsx` changed, so the sign-in pages now match.
- Step 4: the badges on the four screens carry text (Paid, Open, Renewal). The colour tokens did not change. A full contrast run (`tests/contrast.spec.ts`) needs a signed-in account and was NOT RUN.

Not decided here: the brand colour. White-only accent stays until the owner picks one.
