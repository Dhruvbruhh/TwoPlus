/**
 * The device-side privacy rules: what an export includes, what a wipe removes.
 * Run with: npx tsx --test tests/*.test.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dataSrc = readFileSync(new URL("../src/lib/data.ts", import.meta.url), "utf8");
const useAsyncSrc = readFileSync(new URL("../src/lib/useAsync.ts", import.meta.url), "utf8");
const authSrc = readFileSync(new URL("../src/lib/auth.tsx", import.meta.url), "utf8");
const profileSrc = readFileSync(new URL("../app/(tabs)/profile.tsx", import.meta.url), "utf8");
const migration = readFileSync(
  new URL("../../supabase/migrations/0016_account_deletion.sql", import.meta.url),
  "utf8",
);

test("export: the raw member row is not dumped, notes stays out", () => {
  assert.match(dataSrc, /profile:\s*\{/);
  assert.doesNotMatch(dataSrc, /^\s*member,\s*$/m);
  assert.match(dataSrc, /Curated, not select/);
});

test("export: every list goes through EXPORT_LIMIT, not the screen caps", () => {
  assert.match(dataSrc, /EXPORT_LIMIT = 100_000/);
  assert.match(dataSrc, /getPayments\(memberId, EXPORT_LIMIT\)/);
  assert.match(dataSrc, /getAttendance\(memberId, EXPORT_LIMIT\)/);
  assert.match(dataSrc, /getMeasurements\(memberId, EXPORT_LIMIT\)/);
  assert.match(dataSrc, /getRecentSessions\(memberId, EXPORT_LIMIT\)/);
});

test("export: sets are embedded per session, no slice cap", () => {
  assert.match(dataSrc, /sessions\.map\(\(s\) => getSets\(s\.id\)/);
  assert.doesNotMatch(dataSrc, /sessions\.slice\(0,\s*50\)/);
});

test("wipe: covers the offline cache prefix and both on-device logs", () => {
  assert.match(useAsyncSrc, /export const CACHE_PREFIX = "twoplus\.cache:"/);
  assert.match(dataSrc, /k\.startsWith\(CACHE_PREFIX\)/);
  assert.match(dataSrc, /"twoplus\.water"/);
  assert.match(dataSrc, /"twoplus\.meals"/);
  assert.match(dataSrc, /multiRemove/);
});

test("wipe: the training setup is per member, so sign-out removes it too", () => {
  // Regression: prefs left behind meant the next account on a shared phone
  // skipped onboarding and inherited the previous member's goal and units.
  const prefsSrc = readFileSync(new URL("../src/lib/prefs.ts", import.meta.url), "utf8");
  assert.match(prefsSrc, /export const PREFS_PREFIX = "twoplus\.prefs:"/);
  assert.match(dataSrc, /k\.startsWith\(PREFS_PREFIX\)/);
  assert.match(prefsSrc, /const key = \(memberId: string\) => `\$\{PREFS_PREFIX\}\$\{memberId\}`/);
});

test("wipe: runs on sign-out and before sign-out on deletion", () => {
  assert.match(authSrc, /await wipeLocalMemberData\(\)/);
  const deleteIdx = profileSrc.indexOf("await deleteMyAccount()");
  const wipeIdx = profileSrc.indexOf("await wipeLocalMemberData()");
  const signOutIdx = profileSrc.indexOf("await signOut()");
  assert.ok(wipeIdx > deleteIdx, "wipe must run after the RPC");
  assert.ok(signOutIdx > wipeIdx, "wipe must run before signOut");
});

test("migration 0016: the anonymised phone value satisfies its own check", () => {
  // The constraint from 0006 applies to every update; '' fails it.
  assert.match(migration, /phone = '0000000000'/);
  assert.doesNotMatch(migration, /phone = ''/);
  assert.match("0000000000".replace(/^.*$/, "x"), /x/);
  assert.ok(/^[0-9+() -]{6,20}$/.test("0000000000"), "placeholder must pass members_phone_shape");
});

test("wipe reaches the offline cache: useAsync stores under CACHE_PREFIX, keys are per member", () => {
  // Regression: keys were stored bare ("home"), so the prefix wipe missed them.
  assert.match(useAsyncSrc, /const storeKey = cacheKey \? CACHE_PREFIX \+ cacheKey : null/);
  assert.doesNotMatch(useAsyncSrc, /cachePut\(cacheKey/);
  for (const screen of ["index", "train", "profile", "classes", "coach", "nutrition"]) {
    const src = readFileSync(new URL(`../app/(tabs)/${screen}.tsx`, import.meta.url), "utf8");
    assert.match(src, /member \? `\w+:\$\{member\.id\}` : undefined/, `${screen} cache key is member-scoped`);
  }
});

test("account switch: a different user wipes the previous member's data, unsent writes are shown first", () => {
  // The demo skips the lookup (it has no previous account); real sign-ins always run it.
  assert.match(authSrc, /const previous = isDemo\(\) \? null : await previousAccount\(uid\)/);
  assert.match(authSrc, /setSwitchConflict\(\{ uid, previousMemberId: previous\.memberId, items: previous\.items \}\)/);
  // "keep" leaves that account's queue alone; "discard" removes every queue.
  assert.match(authSrc, /if \(action === "keep"\) await wipeForAccountSwitch\(conflict\.previousMemberId\)/);
  assert.match(authSrc, /else await wipeLocalMemberData\(\)/);
  assert.match(dataSrc, /export async function wipeForAccountSwitch/);
  assert.match(dataSrc, /k\.startsWith\(OUTBOX_PREFIX\)/);
  const layout = readFileSync(new URL("../app/_layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /if \(switchConflict\) return <SwitchPrompt/);
  assert.match(layout, /\{item\.label\}/);
});

test("android: Screen passes a bare RefreshControl (a wrapper drops the cloned children and blanks every tab)", () => {
  const ui = readFileSync(new URL("../src/components/ui.tsx", import.meta.url), "utf8");
  assert.match(ui, /refreshControl: \(\s*<RefreshControl\b/);
  assert.doesNotMatch(ui, /RefreshIndicator/);
});

test("progress photos: the column is notes (0006); reads alias it, never select a bare note", () => {
  const web = readFileSync(new URL("../../src/lib/member-api.ts", import.meta.url), "utf8");
  for (const src of [dataSrc, web]) {
    assert.doesNotMatch(src, /member_progress_photos"\)\s*\.select\("[^"]*\bnote\b(?!:)/);
  }
  assert.match(web, /notes: input\.note/);
});

test("native feel: primitives carry haptics, bounded font scaling, heading roles; panes share one control", () => {
  const ui = readFileSync(new URL("../src/components/ui.tsx", import.meta.url), "utf8");
  assert.match(ui, /maxFontSizeMultiplier=\{maxScale\[variant\]\}/);
  assert.match(ui, /accessibilityRole=\{headings\.has\(variant\) \? "header" : undefined\}/);
  assert.match(ui, /haptic\.tap\(\)/);
  assert.match(ui, /useReducedMotion\(\)/);
  const train = readFileSync(new URL("../app/(tabs)/train.tsx", import.meta.url), "utf8");
  assert.match(train, /<Segmented items=\{PANES\}/);
  assert.doesNotMatch(train, /PANES\.map/);
  // Profile is a hub: each record opens on its own page (the "me" route) with a back button.
  const profile = readFileSync(new URL("../app/(tabs)/profile.tsx", import.meta.url), "utf8");
  assert.match(profile, /pathname: "\/me"/);
  assert.match(profile, /<BackButton label="You" \/>/);
  const home = readFileSync(new URL("../app/(tabs)/index.tsx", import.meta.url), "utf8");
  const workoutAt = home.indexOf("The ink card: today's workout");
  assert.ok(workoutAt > -1 && workoutAt < home.indexOf("Progress: level"), "workout comes before XP on Today");
  assert.ok(workoutAt < home.indexOf("Membership: quiet"), "workout comes before membership on Today");
});

test("navigation: at most five visible tabs; Coach and Tools are hidden routes with a back button", () => {
  const layout = readFileSync(new URL("../app/(tabs)/_layout.tsx", import.meta.url), "utf8");
  const screens = layout.match(/<Tabs\.Screen[\s\S]*?\/>/g) ?? [];
  // TabBar draws only routes with an icon; Coach and Tools have none.
  // Gym's icon is set only for staff (`staff ? tabIcon(...) : undefined`), so members still see five.
  const staffTab = (s) => /tabBarIcon: (staff \?|staffOnly \? tabIcon|staff && staffOnly)/.test(s);
  const visible = screens.filter((s) => s.includes("tabBarIcon") && !staffTab(s));
  // An owner with no member record sees only the staff tabs: at most five too.
  assert.ok(screens.filter(staffTab).length <= 5, `${screens.filter(staffTab).length} staff tabs`);
  // Staff who are also members get Gym only on top of the member tabs.
  assert.equal(screens.filter((s) => /tabBarIcon: staff \?/.test(s)).length, 1, "only Gym is added for staff members");
  assert.ok(screens.some((s) => /name="gym"[\s\S]*tabBarIcon: staff \?/.test(s)), "Gym tab is staff-only");
  const tabBar = readFileSync(new URL("../src/components/TabBar.tsx", import.meta.url), "utf8");
  assert.match(tabBar, /tabBarIcon/);
  assert.ok(visible.length <= 5, `${visible.length} visible tabs`);
  // href: null made these routes unreachable: opening Coach or Tools landed on Home.
  assert.doesNotMatch(layout, /href: null/);
  for (const screen of ["coach", "tools"]) {
    const src = readFileSync(new URL(`../app/(tabs)/${screen}.tsx`, import.meta.url), "utf8");
    assert.match(src, /<BackButton/);
  }
});

test("unslop: no shouted labels or sparkle icons", () => {
  for (const f of ["(tabs)/index", "(tabs)/train", "(tabs)/tools", "(tabs)/profile", "(tabs)/nutrition", "scan", "login"]) {
    const src = readFileSync(new URL(`../app/${f}.tsx`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /\.toUpperCase\(\)\s*}|>(?!(?:BMR|TDEE|BMI)<)[A-Z]{3,}( [A-Z]{2,})*<|label[:=] ?"[A-Z]{3,}[ A-Z()]*"|sparkles/, f);
  }
});

test("workout and run keep separate daily sessions: the workout passes its assignment", () => {
  const workout = readFileSync(new URL("../app/workout.tsx", import.meta.url), "utf8");
  assert.match(dataSrc, /return \{ assignmentId, plan, exercises \}/);
  assert.match(workout, /assignmentId: active\.assignmentId/);
  assert.match(workout, /plan\.loading \|\| !active\) return/);
});
