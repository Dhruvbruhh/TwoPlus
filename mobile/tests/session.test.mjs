/**
 * Training maths behind the logger and the progress views.
 * Run with: npx tsx --test tests/*.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  displayToKg,
  kgToDisplay,
  roundWeight,
  sessionPRs,
  topLifts,
  volumeOf,
  weekProgress,
} from "../src/lib/fitness.ts";

test("volume: reps x weight, bodyweight sets contribute nothing", () => {
  assert.equal(volumeOf([{ reps: 10, weight_kg: 40 }, { reps: 8, weight_kg: 45 }]), 760);
  assert.equal(volumeOf([{ reps: 12, weight_kg: 0 }, { reps: 5, weight_kg: null }]), 0);
  assert.equal(volumeOf([]), 0);
});

test("units: kg is canonical, pounds round-trip within rounding", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.05, `${a} != ${b}`);
  // 100 kg shown in pounds, rounded to a plate-friendly half pound, back to kg.
  const lb = roundWeight(kgToDisplay(100, true), true);
  assert.equal(lb, 220.5);
  near(displayToKg(lb, true), 100);
  // 45.4 kg (100 lb) reads as a round 100 in pounds.
  assert.equal(roundWeight(kgToDisplay(45.359237, true), true), 100);
  near(roundWeight(displayToKg(100, true), false), 45.4);
  // No conversion in the metric branch.
  assert.equal(displayToKg(100, false), 100);
  near(roundWeight(45.44, false), 45.4);
});

test("PRs: a first attempt is not a record", () => {
  const today = [{ exercise_name: "Bench", reps: 5, weight_kg: 80 }];
  assert.deepEqual(sessionPRs(today, []), []);
});

test("PRs: heavier than every earlier set is a weight record", () => {
  const today = [{ exercise_name: "Bench", reps: 5, weight_kg: 80 }];
  const history = [{ exercise_name: "Bench", reps: 5, weight_kg: 75 }];
  const prs = sessionPRs(today, history);
  assert.equal(prs.length, 1);
  assert.equal(prs[0].kind, "weight");
  assert.equal(prs[0].value, 80);
  assert.equal(prs[0].previous, 75);
});

test("PRs: matching an old best is not a record, and 1RM alone can be", () => {
  const history = [{ exercise_name: "Squat", reps: 5, weight_kg: 100 }];
  assert.deepEqual(sessionPRs([{ exercise_name: "Squat", reps: 5, weight_kg: 100 }], history), []);
  // Same weight, more reps: a 1RM record that is not a weight record.
  const prs = sessionPRs([{ exercise_name: "Squat", reps: 8, weight_kg: 100 }], history);
  assert.equal(prs.length, 1);
  assert.equal(prs[0].kind, "oneRm");
});

test("PRs: bodyweight-only sets never produce a weight record", () => {
  const prs = sessionPRs(
    [{ exercise_name: "Push-up", reps: 30, weight_kg: 0 }],
    [{ exercise_name: "Push-up", reps: 20, weight_kg: 0 }],
  );
  assert.deepEqual(prs, []);
});

test("PRs: each exercise is judged on its own history", () => {
  const prs = sessionPRs(
    [
      { exercise_name: "Bench", reps: 5, weight_kg: 80 },
      { exercise_name: "Row", reps: 8, weight_kg: 40 },
    ],
    [
      { exercise_name: "Bench", reps: 5, weight_kg: 70 },
      { exercise_name: "Row", reps: 8, weight_kg: 45 },
    ],
  );
  assert.deepEqual(prs.map((p) => p.exercise), ["Bench"]);
});

test("top lifts: strongest estimated max first, capped", () => {
  const rows = [
    { exercise_name: "Squat", reps: 5, weight_kg: 120 },
    { exercise_name: "Bench", reps: 5, weight_kg: 80 },
    { exercise_name: "Squat", reps: 3, weight_kg: 100 },
    { exercise_name: "Row", reps: 10, weight_kg: 40 },
    { exercise_name: "Push-up", reps: 0, weight_kg: 0 },
  ];
  const top = topLifts(rows, 2);
  assert.deepEqual(top.map((t) => t.exercise), ["Squat", "Bench"]);
  assert.equal(Math.round(top[0].bestOneRm), 140);
});

test("week progress: clamped, floored at one session, never above 1", () => {
  assert.deepEqual(weekProgress(2, 4), { done: 2, goal: 4, progress: 0.5 });
  assert.equal(weekProgress(9, 4).progress, 1);
  assert.equal(weekProgress(1, 0).goal, 1);
  assert.equal(weekProgress(0, 3).progress, 0);
});
