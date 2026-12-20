// Muscle mapping and per-exercise history / PRs.
import test from "node:test";
import assert from "node:assert/strict";
import { exercisesFor, musclesFor, musclesWorked, SUGGESTED } from "../src/lib/muscles.ts";
import { exerciseHistory } from "../src/lib/fitness.ts";

test("musclesFor: common names map to the right group", () => {
  assert.deepEqual(musclesFor("Bench Press"), ["chest"]);
  assert.deepEqual(musclesFor("Barbell Row"), ["back"]);
  assert.deepEqual(musclesFor("Bicep Curl"), ["biceps"]);
  assert.deepEqual(musclesFor("Tricep Pushdown"), ["triceps"]);
  assert.deepEqual(musclesFor("Back Squat"), ["legs"]);
  assert.deepEqual(musclesFor("Calf Raise"), ["calves"]);
  assert.deepEqual(musclesFor("Overhead Press"), ["shoulders"]);
  // Specific phrase beats the generic word it contains.
  assert.deepEqual(musclesFor("Leg Extension"), ["legs"]);
  assert.deepEqual(musclesFor("Overhead Tricep Extension"), ["triceps"]);
  // Compound lift hits several.
  assert.deepEqual(musclesFor("Deadlift"), ["back", "glutes", "legs"]);
  // Unknown names fall through.
  assert.deepEqual(musclesFor("Macarena"), []);
});

test("musclesWorked: sums volume per group, bodyweight counts", () => {
  const v = musclesWorked([
    { exercise_name: "Bench Press", reps: 10, weight_kg: 50 }, // chest 500
    { exercise_name: "Push-up", reps: 20, weight_kg: 0 }, // chest +20 (min 1 per rep -> 20)
    { exercise_name: "Squat", reps: 5, weight_kg: 100 }, // legs 500
  ]);
  const chest = v.find((x) => x.group === "chest");
  const legs = v.find((x) => x.group === "legs");
  assert.equal(chest.volume, 520);
  assert.equal(chest.sets, 2);
  assert.equal(legs.volume, 500);
  // Sorted by volume desc.
  assert.ok(v[0].volume >= v[v.length - 1].volume);
});

test("exerciseHistory: groups by session, PRs are the best seen", () => {
  const all = [
    { session_id: "s2", performed_on: "2026-11-20", exercise_name: "Bench Press", reps: 5, weight_kg: 60, set_number: 1 },
    { session_id: "s2", performed_on: "2026-11-20", exercise_name: "Bench Press", reps: 5, weight_kg: 62.5, set_number: 2 },
    { session_id: "s1", performed_on: "2026-11-13", exercise_name: "bench press", reps: 8, weight_kg: 55, set_number: 1 },
    { session_id: "s1", performed_on: "2026-11-13", exercise_name: "Squat", reps: 5, weight_kg: 100, set_number: 2 },
  ];
  const { days, pr } = exerciseHistory(all, "Bench Press");
  assert.equal(days.length, 2); // two sessions, squat excluded
  assert.equal(days[0].session_id, "s2"); // input order preserved (newest first)
  assert.equal(days[0].sets.length, 2);
  assert.equal(pr.heaviestKg, 62.5);
  assert.equal(pr.bestSetVolume, 8 * 55); // 440 beats 5*62.5=312.5
  assert.ok(pr.bestOneRm > 62.5); // Epley on the 5x62.5 set
});

test("SUGGESTED: every suggestion maps back to its own group", () => {
  for (const [group, names] of Object.entries(SUGGESTED)) {
    for (const n of names) assert.ok(musclesFor(n).includes(group), `${n} -> ${musclesFor(n)} not ${group}`);
  }
});

test("exercisesFor: groups distinct names, most sets first", () => {
  const sets = ["Bench Press", "bench press", "Cable Fly", "Back Squat", "Bench Press"].map((exercise_name) => ({ exercise_name }));
  assert.deepEqual(exercisesFor("chest", sets), [
    { name: "Bench Press", sets: 3 },
    { name: "Cable Fly", sets: 1 },
  ]);
  assert.deepEqual(exercisesFor("calves", sets), []);
});

test("musclesFor: wrist curl is forearms, not biceps", () => {
  assert.deepEqual(musclesFor("Wrist Curl"), ["forearms"]);
  assert.deepEqual(musclesFor("Barbell Curl"), ["biceps"]);
});
