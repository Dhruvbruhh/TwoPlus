import { test } from "node:test";
import assert from "node:assert/strict";
import { lastTimeSets, weekStrip } from "../src/lib/format.ts";

test("last time: takes the newest earlier session that has the exercise, in set order", () => {
  const rows = [
    { session_id: "s2", exercise_id: "e2", exercise_name: "Row", set_number: 1 },
    { session_id: "s3", exercise_id: "e1", exercise_name: "Bench", set_number: 4, reps: 8 },
    { session_id: "s3", exercise_id: "e1", exercise_name: "Bench", set_number: 2, reps: 10 },
    { session_id: "s5", exercise_id: "e1", exercise_name: "Bench", set_number: 1, reps: 12 },
  ];
  const got = lastTimeSets(rows, { id: "e1", exercise_name: "Bench" });
  assert.deepEqual(got.map((r) => [r.session_id, r.set_number]), [["s3", 2], ["s3", 4]]);
  assert.deepEqual(lastTimeSets(rows, { id: "e9", exercise_name: "Squat" }), []);
});

test("last time: rows without an exercise id match by name", () => {
  const rows = [{ session_id: "s1", exercise_id: null, exercise_name: "Plank", set_number: 1 }];
  assert.equal(lastTimeSets(rows, { id: "e7", exercise_name: "Plank" }).length, 1);
});

test("week strip: Monday first, today and future marked, trained and visited days kept apart", () => {
  // 2026-11-25 is a Wednesday.
  const week = weekStrip("2026-11-25", ["2026-11-23"], ["2026-11-24", "2026-11-23"]);
  assert.equal(week[0].day, "2026-11-23");
  assert.equal(week[6].day, "2026-11-29");
  assert.equal(week.map((d) => d.letter).join(""), "MTWTFSS");
  assert.equal(week[2].isToday, true);
  assert.equal(week[3].isFuture, true);
  assert.equal(week[0].trained, true);
  assert.equal(week[1].trained, false);
  assert.equal(week[1].visited, true);
});

test("week strip: a Sunday stays in the week that started the Monday before", () => {
  const week = weekStrip("2026-11-29", [], []);
  assert.equal(week[0].day, "2026-11-23");
  assert.equal(week[6].isToday, true);
});

test("minor: under 18 on the day, 18th birthday counts as adult, unknown is not a minor", async () => {
  const { isMinor } = await import("../src/lib/format.ts");
  assert.equal(isMinor("2010-06-01", "2026-11-26"), true);
  assert.equal(isMinor("2008-11-26", "2026-11-26"), false);
  assert.equal(isMinor("2008-11-27", "2026-11-26"), true);
  assert.equal(isMinor(null, "2026-11-26"), false);
  assert.equal(isMinor("not a date", "2026-11-26"), false);
});
