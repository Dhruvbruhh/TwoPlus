import test from "node:test";
import assert from "node:assert/strict";
import { GOALS, goalById } from "../src/lib/goal-presets.ts";
import {
  SAFETY_RULES,
  ageBandFromAge,
  applySafety,
  assessSafety,
} from "../src/lib/safety-rules.ts";

const catalog = new Set(
  GOALS.flatMap((goal) => goal.plan.exercises.map((exercise) => exercise.exercise_name)),
);

test("every goal preset has a valid workout and diet template", () => {
  assert.equal(GOALS.length, 9);
  assert.equal(new Set(GOALS.map((goal) => goal.id)).size, GOALS.length);

  for (const goal of GOALS) {
    assert.ok(goal.label, `${goal.id}: label`);
    assert.ok(goal.blurb, `${goal.id}: blurb`);
    assert.ok(goalById(goal.id), `${goal.id}: lookup`);
    assert.equal(goal.plan.daysPerWeek >= 1 && goal.plan.daysPerWeek <= 7, true, `${goal.id}: days`);
    assert.ok(goal.plan.split.trim(), `${goal.id}: split`);
    assert.ok(goal.plan.exercises.length >= 5, `${goal.id}: exercises`);

    for (const exercise of goal.plan.exercises) {
      assert.ok(exercise.day_label.trim(), `${goal.id}: day label`);
      assert.ok(catalog.has(exercise.exercise_name), `${goal.id}: named exercise`);
      assert.ok(Number.isInteger(exercise.sets) && exercise.sets > 0, `${goal.id}: sets`);
      assert.ok(String(exercise.reps).trim(), `${goal.id}: reps`);
      assert.ok(exercise.rest_seconds >= 0, `${goal.id}: rest`);
    }

    assert.ok(goal.diet.calorieApproach.trim(), `${goal.id}: calorie approach`);
    assert.ok(goal.diet.proteinPerKg.trim(), `${goal.id}: protein target`);
    assert.ok(goal.diet.sampleDay.length >= 3, `${goal.id}: sample day`);

    for (const meal of goal.diet.sampleDay) {
      assert.ok(meal.name.trim(), `${goal.id}: meal name`);
      assert.ok(meal.timing.trim(), `${goal.id}: meal timing`);
      assert.ok(meal.veg.length >= 2 && meal.veg.length % 2 === 0, `${goal.id}: veg pairs`);
      assert.ok(meal.nonVeg.length >= 2 && meal.nonVeg.length % 2 === 0, `${goal.id}: non-veg pairs`);
    }
  }
});

test("every safety rule swaps exist in the preset exercise catalogue", () => {
  for (const rule of SAFETY_RULES) {
    assert.ok(rule.mustDo.length > 0, `${rule.band ?? rule.flag}: must-do notes`);
    const swapFrom = new Set(rule.swaps.map((swap) => swap.from));
    for (const name of rule.avoid) {
      assert.ok(catalog.has(name), `${rule.band ?? rule.flag}: avoid ${name} is a preset exercise`);
      assert.ok(swapFrom.has(name), `${rule.band ?? rule.flag}: ${name} has a safer swap`);
    }
    for (const swap of rule.swaps) {
      assert.ok(catalog.has(swap.from), `${rule.band ?? rule.flag}: swap from ${swap.from}`);
      assert.ok(catalog.has(swap.to), `${rule.band ?? rule.flag}: swap to ${swap.to}`);
      assert.ok(swap.reason.trim(), `${rule.band ?? rule.flag}: swap reason`);
    }
  }
});

test("age bands come from the date of birth, with 65+ last", () => {
  assert.equal(ageBandFromAge(17), "teen");
  assert.equal(ageBandFromAge(18), "adult");
  assert.equal(ageBandFromAge(49), "adult");
  assert.equal(ageBandFromAge(50), "50-64");
  assert.equal(ageBandFromAge(64), "50-64");
  assert.equal(ageBandFromAge(65), "65+");
  assert.equal(ageBandFromAge(null), null);
});

test("a 65+ member with osteoporosis gets a plan with no avoided exercise", () => {
  const assessment = assessSafety(70, ["osteoporosis"]);
  assert.equal(assessment.band, "65+");
  assert.equal(assessment.doctorClearance, true);
  assert.ok(assessment.avoid.length > 0);

  for (const goal of GOALS) {
    const { exercises } = applySafety(goal.plan.exercises, 70, ["osteoporosis"]);
    for (const exercise of exercises) {
      assert.equal(
        assessment.avoid.includes(exercise.exercise_name),
        false,
        `${goal.id}: ${exercise.exercise_name} is still in the plan`,
      );
    }
  }

  // The fat loss preset contains box jumps and sprints, so the filter must
  // report real swaps rather than silently passing the plan through.
  const fatLoss = applySafety(GOALS[0].plan.exercises, 70, ["osteoporosis"]);
  assert.ok(fatLoss.changes.length > 0);
  assert.ok(fatLoss.changes.every((change) => change.to));
  assert.ok(
    fatLoss.changes.some((change) => change.from === "Box jump" && change.to === "Step-up"),
  );
});

test("no flags and an adult age leave the plan unchanged", () => {
  const { exercises, changes } = applySafety(GOALS[0].plan.exercises, 30, []);
  assert.equal(changes.length, 0);
  assert.deepEqual(
    exercises.map((exercise) => exercise.exercise_name),
    GOALS[0].plan.exercises.map((exercise) => exercise.exercise_name),
  );
});

test("doctor clearance is recommended for the named flags and 65+", () => {
  assert.equal(assessSafety(30, []).doctorClearance, false);
  assert.equal(assessSafety(30, ["heart_condition"]).doctorClearance, true);
  assert.equal(assessSafety(30, ["pregnancy"]).doctorClearance, true);
  assert.equal(assessSafety(30, ["recent_surgery"]).doctorClearance, true);
  assert.equal(assessSafety(66, []).doctorClearance, true);
});
