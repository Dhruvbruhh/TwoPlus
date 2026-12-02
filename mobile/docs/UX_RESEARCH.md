# TwoPlus Member: UX research and gap list

Scope: the Expo member app in `mobile/`. Method: read the shipped screens, then
compared their flows against public flows of Strong, Hevy, Fitbod, Nike Training
Club, Whoop, Apple Fitness+ and Ladder (Mobbin / Appllama / Page Flows captures,
app store screenshots, and the apps themselves). Skills used: `ui-ux-pro-max`
(product + UX + react-native guidance), `design-taste-frontend` (direction),
`design-system` (token layers), `ui-styling` (component states), `impeccable`
(critique pass), plus `.agents/skills/` `micro-interaction`, `60fps-animation`
and `accessibility`.

## 1. The core loop every one of these apps runs

```
onboarding (goal -> level -> days/week -> units)
      |
      v
today plan  --Start-->  live workout  --log set-->  rest timer
      ^                      |                          |
      |                      v                          |
    streak  <-- finish summary (volume, PRs, duration) <-
      |
      v
 progress (history, PRs per lift, trend line)
```

The loop is deliberately short: from opening the app to the first logged set is
one tap (Strong resumes the last workout, Hevy opens the next routine, Apple
Fitness+ starts the recommended session). Everything else on the home screen
exists to support that one tap.

Notable variations:

- **Strong / Hevy**: exercise list first, then a per-exercise set table with the
  previous session's numbers greyed in the input. Rest timer is a persistent bar
  that survives navigation between exercises.
- **Fitbod**: generates the day's session from equipment and history, so the
  Start button is the only decision on screen.
- **Whoop**: no logger at all. The home screen is one recovery number plus a
  single recommendation; everything else is a scroll away.
- **Apple Fitness+ / Nike Training Club**: guided sessions with a big elapsed
  timer, a progress arc, and a "next up" preview, so the phone can be glanced at
  mid-set from arm's length.
- **Ladder**: the day's programme is a checklist of blocks; completion is
  celebrated per block, not only at the end.

## 2. What makes these feel premium

| Pattern | How it shows up | Why it reads premium |
|---|---|---|
| One primary action per screen | One filled capsule per view | No decision paralysis; the eye has a destination |
| Big tap targets, thumb zone | 52-64pt rows, primary CTA in the bottom third | Usable with sweaty hands, one-handed |
| Haptics on set completion | Light impact on log, success notification on rest end | Confirms the tap without looking at the screen |
| Live rest timer | Countdown that stays visible and survives scroll | The phone becomes a gym tool, not a form |
| PR celebration | Brief, earned, once per record | Reward tied to real data, never a fake badge |
| Skeleton loaders | Grey blocks shaped like the content | Perceived speed; no layout jump |
| Empty states that teach | One sentence + the action that fills them | New members are never stranded |
| Dark-first, one accent | Near-black ground, a single bright action colour | Focus; the accent means "do this" |
| Numbers are typographic | tabular figures, tight display sizes | Data reads as designed, not as default body text |
| Motion is short and causal | 140-220ms, transform/opacity only | Feels responsive rather than animated |

Anti-patterns the same apps avoid: shimmer on every element, confetti on
non-events, more than one accent hue, stat grids with no action, modal stacks
that trap the back gesture, and celebration without a way to dismiss it.

## 3. Gap list, screen by screen

Status: **Good** = meets the pattern, **Thin** = present but weak, **Missing**.

### Home (`app/(tabs)/index.tsx`)
- Good: greeting, today's plan card with the single Start button, week strip,
  streak, membership line, XP/level, water. Workout is already the focal point.
- Thin: the week strip is dots, not progress. There is no weekly goal, so the
  member cannot tell whether three workouts is on plan or behind.
- Thin: no onboarding, so "days a week" and "goal" are unknown to the app.
- Missing: a single "at a glance" hero combining streak + weekly progress.

### Workout logger (`app/workout.tsx`)
- Good: sets persist per set, offline outbox, "last time" line, tap-to-correct,
  rest timer with haptic, close confirmation.
- Thin: logging a set needs the exercise opened, then two fields, then a button.
  The strongest apps prefill from last time (this does) and advance the set
  counter with one tap on a prefilled row.
- Thin: the rest timer is a small inline block above Finish; it does not stay
  visible while scrolling a long exercise list.
- Missing: PR detection and celebration.
- Missing: a finish summary. Finishing pops straight back to Home with no volume,
  no duration, no records.
- Missing: swipe to complete a set.

### Progress (`app/(tabs)/train.tsx`, `app/exercise.tsx`)
- Good: history list, per-exercise PRs (heaviest, best 1RM, best set volume),
  muscle map, run log.
- Thin: no chart. `react-native-svg` is installed and unused for progress.
- Thin: PRs are only reachable from inside a workout or a session row.

### Train / Coach / Community / Nutrition / Profile / Tools
- Good: one accent, real data, retry cards, caches, consent and privacy gates.
- Thin: nutrition renders nothing at all while loading (blank screen, no
  skeleton). Tools has no loading state.
- Thin: the muscle map is shaded in a purple that is not in the token set.
- Thin: press feedback on cards is an instant style swap; no spring.

## 4. What this build changes

1. **Onboarding** (goal, experience, days/week, units), local, member-scoped.
2. **Home today**: streak + weekly ring against the member's own days/week goal,
   with the workout card still the one filled button.
3. **Workout**: prefilled set rows that log in one tap, rest bar with haptic on
   completion plus Restart/Skip, PR detection with haptic + badge,
   swipe-to-complete, and a finish summary (volume, sets, duration, PRs) before
   returning home.
4. **Progress**: volume-per-session chart and a PR board on Train > History.
5. **Polish**: skeletons shaped like content on nutrition/tools, retry on tools,
   token-correct muscle map, press spring on cards and buttons, list enter
   animation, all gated on Reduce motion.

## 5. Rules this build holds itself to

- Tokens only from `src/lib/theme.ts`; no new colours.
- One filled primary action per screen.
- 44pt minimum targets; every icon-only control has a label.
- Motion 140-340ms, transform/opacity only, `useReducedMotion` honoured.
- No invented data: every number comes from the member's own records.
- No new dependencies.
