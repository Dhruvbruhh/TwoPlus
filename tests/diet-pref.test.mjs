import test from "node:test";
import assert from "node:assert/strict";
import { DIET_PREFS, GOALS, VEGAN_FORBIDDEN, mealFor } from "../src/lib/goal-presets.ts";

const MEAT_FISH = /chicken|fish|mutton|prawn|meat|tuna|salmon|keema/i;
const foods = (items) => items.filter((_, i) => i % 2 === 0);

test("every preset meal has all four diet variants", () => {
  assert.deepEqual(DIET_PREFS.map((p) => p.id), ["veg", "nonveg", "egg", "vegan"]);
  for (const goal of GOALS) {
    for (const meal of goal.diet.sampleDay) {
      for (const pref of DIET_PREFS) {
        const items = mealFor(meal, pref.id);
        assert.ok(items.length >= 2 && items.length % 2 === 0, `${goal.id}/${meal.name}/${pref.id}`);
      }
    }
  }
});

test("vegan meals have no dairy, egg, meat, fish or honey", () => {
  for (const goal of GOALS) {
    for (const meal of goal.diet.sampleDay) {
      for (const food of foods(mealFor(meal, "vegan"))) {
        assert.ok(!VEGAN_FORBIDDEN.test(food), `${goal.id}/${meal.name}: ${food}`);
      }
    }
  }
});

test("eggetarian and veg meals have no meat or fish; veg has no egg", () => {
  for (const goal of GOALS) {
    for (const meal of goal.diet.sampleDay) {
      for (const food of foods(mealFor(meal, "egg"))) {
        assert.ok(!MEAT_FISH.test(food), `${goal.id}/${meal.name}: ${food}`);
      }
      for (const food of foods(mealFor(meal, "veg"))) {
        assert.ok(!MEAT_FISH.test(food) && !/\begg/i.test(food), `${goal.id}/${meal.name}: ${food}`);
      }
    }
  }
});
