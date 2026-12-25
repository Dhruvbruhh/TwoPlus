# Feature matrix: member native vs member web

Scope: the member app (`fit.twoplus.member`, Expo, `mobile/`) against the web
member client (`/member`, `src/pages/Member.tsx` and `src/lib/member-api.ts`).
Both read the same Supabase project under the member's own JWT, so RLS is the
only tenant filter in either client.

Status: **Parity** (both clients, same outcome) · **Native ahead** (native does
more) · **Web only** (native lacks it) · **Native only** (no web equivalent).

| Feature | Native entry point | Web entry point | Data / store | Role | Status | Acceptance test |
|---|---|---|---|---|---|---|
| Sign in | `app/login.tsx` | `/login` | Supabase Auth (password, Google) | member | Parity | Wrong password shows an inline error; success lands on the member home, not staff `/app` |
| Claim gym account | Home gate, `app/(tabs)/index.tsx` | `/member` claim card | RPC `claim_member_account` (0007, hardened in 0011) | member | Parity | Unlinked email shows "gym has not linked this email" with **Check again**; linked email loads the member row |
| Membership + dates | Home card, Profile › Membership | `/member` membership card | `member_memberships` | member | Native ahead | Active plan shows renews date and days left; suspended/archived shows the desk message; no rows shows the empty state |
| Dues (paid / outstanding / no data) | Home card chip, Profile › Payments | payments list only | `invoices` + `payments`, `invoiceBalance()` | member | Native ahead | No invoices = no dues row (not "₹0 due"); outstanding invoice shows the amount due; fully paid shows **Settled** |
| Payment history | Profile › Payments | `/member` payments | `payments`, `invoices` | member | Parity | Verified total is the sum of `status = paid` only; pending entries are labelled, not counted |
| Attendance history | Profile › Visits | `/member` attendance | `attendance` | member | Parity | Streak and visit count come from `check_in`; open visit reads "In gym" |
| Assigned workout plan | Home today card, Train › Plan | `/member` workout plans | `member_workout_assignments` → `workout_plans` → `workout_exercises` | member | Parity | No assignment shows the empty state with the coach prompt; assigned plan lists exercises by day |
| Assigned diet plan | Train › Diet | `/member` diet plans | `member_diet_assignments` → `diet_plans` → `diet_meals` | member | Parity | Targets and meals render from the plan; no plan shows the empty state |
| Log sets, reps, load | `app/workout.tsx` | `/member` WorkoutLogger | `workout_sets` upsert on `(session_id, set_number)` | member | Parity | A set logs once, repeats update in place, and reloading the session shows the same rows |
| Edit a logged set | Workout, tap the set row | web set rows | same upsert | member | Parity | Tapping a logged set fills the inputs; saving rewrites that set number, never appends |
| Finish a workout once | Workout › Finish | web save | `workout_sessions`, `completed_at`, `duration_minutes` | member | Parity | Finishing sets `completed_at` and shows the summary; the day's session is reused, never duplicated |
| Class booking + capacity | Train › Classes | `/member` classes | RPCs `book_class`, `cancel_class_booking`, `class_seats` (0013) | member | Parity | Seat count comes from `class_seats()`, not embedded bookings; a full class refuses; Cancel frees the seat; a booking made offline is labelled **Requested** with "the seat is not held until your gym confirms", and replay calls `book_class` again, which returns the existing row instead of booking twice |
| Measurements | Profile › Body | `/member` measurement form | `fitness_measurements`, unique `(member_id, measured_on)`, upsert | member | Parity | A second check-in the same day edits today's row; body fat and waist are optional and never overwrite a value the member left blank; a check-in made offline keeps the day it was taken, even if it replays after midnight |
| Weight trend | Profile › Body › Trend | none | `fitness_measurements` + `react-native-svg` | member | Native only | Two or more weigh-ins draw bars; one weigh-in renders no chart |
| Progress photos (private) | Profile › Body › Progress photos | `/member` photos | bucket `member-progress`, `member_progress_photos`, 10-minute signed URLs | member | Parity | Camera or library grant uploads; a refused permission explains the alternative; long-press delete removes row and object; under-18s see no photo section |
| Coach insights | Coach | none | `insights.ts` over measurements, sessions, attendance | member | Native only | Fewer than two weigh-ins and under three sessions shows "Not enough data yet", never a fabricated trend |
| Trainer contact | Coach › Call / Email | none | `staff` via `trainer_id` | member | Native only | No trainer shows "No coach assigned"; phone and email open the system handler |
| Nutrition + hydration | Nutrition, Home water | none | AsyncStorage (`twoplus.meals`, `twoplus.water`) | member | Native only | Adding water survives a reload; data is device-local and wiped on sign-out |
| Run tracking | Home run row → `app/run.tsx` | none | `workout_sessions` note, `expo-location` | member | Native only | Permission denial offers **Open settings** and **Try again**; a run under 50 m or 30 s is refused, not saved |
| Announcements | Community | none | `notifications`, `read_at` | member | Native only | Unread count updates on tap; a failed load shows the message with **Try again** |
| Profile | Profile | `/member` header | `members` | member | Native ahead | Identity, code, gym and status render; contact edits are directed to the desk |
| Training preferences | Onboarding, Profile › Training setup | none | AsyncStorage `twoplus.prefs:`, `prefs.ts` | member | Native only | Goal, experience, days and units persist per member; skipping still writes defaults |
| Offline reads | every tab | `cachedRead` | AsyncStorage `twoplus.cache:` | member | Parity | A dropped connection serves the last copy with a visible "showing your saved copy as of 2 Dec, 14:05" line on Home, Train and Profile, never a blank screen or an undated balance |
| Offline writes | Workout, Profile › Body, Train › Classes, Profile pending card | `memberOutbox`, `PendingSync` | AsyncStorage `twoplus.outbox:` | member | Parity | Sets, weight check-ins, class bookings and cancellations queue with one stable key per intent (`set:<session>:<n>`, `measure:<day>`, `class-book:<class>`, `class-cancel:<class>`), replace their own pending copy instead of appending, stop at the first failure, and refuse past 50; the pending card lists every change with its failure reason and a **Try again**; replay goes through the same idempotent server calls, so nothing is logged or booked twice |
| Account switch on a shared phone | Sign-in as a different account | none | `twoplus.lastUser`, `twoplus.lastMember` | member | Native only | A different user signing in wipes the previous member's cache, logs and prefs before their data loads; if the previous account left unsent writes, the app lists them and asks before discarding, or keeps only that account's queue |
| Sign-out wipes private cache | Profile › Sign out | header sign out | `wipeLocalMemberData()` | member | Parity | After sign-out the cache, outbox, prefs, meals and water are gone; signing out with unsent writes names how many will be discarded and asks first; the next account cannot read them |
| Data export | Profile › Export my data | `/member` export | curated JSON, signed photo URLs stripped | member | Parity | The file contains profile, training, measurements and money records and no storage URLs |
| Account deletion | Profile › Delete account | `/member` delete | RPC `delete_my_account` (0016) | member | Parity | Typing DELETE enables the action; success erases the member, clears the device, and leaves payments with the gym |

## Gaps and why

| Gap | Native has | Web has | Decision |
|---|---|---|---|
| Replay after the entitlement changed | A queued booking or cancellation replays and shows the server's refusal (class full, already started, membership lapsed) in the pending card | same | Parity by design. The queue stops at that change and keeps it visible; it is never dropped silently and never retried into a second seat. Retrying after the member fixes the cause sends it again. |
| Delete a workout session | — | `deleteWorkoutSession()` | Web only. Not in the PRD member journeys; deleting training history is a destructive action that needs a product decision, so it is not ported blind. |
| Arms, thighs, chest columns | — | accepted by `saveMyMeasurement`, not rendered | Parity with what the web UI actually shows. Columns stay unread on both clients. |
| Measurement note | — | note field (≤200 chars) | Coach-facing note stays in the CRM; the member form captures weight, body fat and waist only. |
| Staff workspace | — | `/app` | Out of scope: the native app is member-only by identity. |
| Push notifications | — | — | Neither client sends them; announcements are pull-only. Adding push needs infrastructure the PRD forbids adding. |

## Verification commands

- `cd mobile` → `npm run typecheck`, `npm test`, `npx expo export --platform web`
- repo root → `npm run build`, `npm run lint`
