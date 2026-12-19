/**
 * The member's calendar day must be device-local, not UTC.
 *
 * Regression: every day-keyed log used `toISOString().slice(0, 10)`, the UTC
 * date. For the gym's IST timezone (UTC+5:30) anything logged between 00:00
 * and 05:30 local filed under the previous day: the water ring reset at 5:30
 * AM and late meals landed in yesterday's diary. Run with:
 * npx tsx --test tests/*.test.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import { dayKey } from "../src/lib/format";
import { progressionFrom } from "../src/lib/progression";

test("dayKey: uses local calendar fields, not UTC", () => {
  // 2026-11-16 01:20 IST == 2026-11-15 19:50 UTC. The old code said the 15th.
  const istEarlyMorning = new Date("2026-11-16T01:20:00+05:30");
  assert.equal(dayKey(istEarlyMorning), "2026-11-16");
});

test("dayKey: matches toISOString for pure UTC-midnight dates", () => {
  const utcNoon = new Date("2026-11-16T12:00:00Z");
  assert.equal(dayKey(utcNoon), utcNoon.toISOString().slice(0, 10));
});

test("dayKey: zero-pads month and day", () => {
  assert.equal(dayKey(new Date(2026, 0, 4, 9, 0, 0)), "2026-01-04");
});

test("progression: a future day under UTC keying still earns nothing", () => {
  const p = progressionFrom({
    completedSessionDays: ["2026-11-16"],
    visitDays: [],
    today: "2026-11-16",
  });
  assert.equal(p.xp, 50); // XP_SESSION
});

test("daysLeft: counts local calendar days to the plan end date", async () => {
  const { daysLeft } = await import("../src/lib/format");
  // 19:00 local on Dec 17; plan ends Dec 27: ten days, at any hour of the day.
  assert.equal(daysLeft("2026-12-27", new Date(2026, 11, 17, 19, 0)), 10);
  assert.equal(daysLeft("2026-12-27", new Date(2026, 11, 17, 0, 5)), 10);
  // The last day is day zero, not "expired".
  assert.equal(daysLeft("2026-12-17", new Date(2026, 11, 17, 23, 0)), 0);
  assert.equal(daysLeft("2026-12-16", new Date(2026, 11, 17, 9, 0)), -1);
  assert.equal(daysLeft(null), null);
});

test("dayLabel names today and tomorrow in local days, else a date", async () => {
  const { dayLabel } = await import("../src/lib/format.ts");
  const now = new Date(2026, 11, 19, 22, 30);
  assert.equal(dayLabel(new Date(2026, 11, 19, 6, 0).toISOString(), now), "Today");
  assert.equal(dayLabel(new Date(2026, 11, 20, 0, 15).toISOString(), now), "Tomorrow");
  assert.notEqual(dayLabel(new Date(2026, 11, 21, 7, 0).toISOString(), now), "Tomorrow");
  assert.equal(dayLabel(null, now), "—");
});
