// Workout CSV import parsing (Strong / Hevy / FitNotes shapes).
import test from "node:test";
import assert from "node:assert/strict";
import { parseWorkoutCsv, parseCsvRows } from "../src/lib/import-csv.ts";

test("parseCsvRows: quotes, escaped quotes, blank lines", () => {
  const rows = parseCsvRows('a,b\n"x,y","he said ""hi"""\n\nz,w', ",");
  assert.deepEqual(rows, [["a", "b"], ["x,y", 'he said "hi"'], ["z", "w"]]);
});

test("Strong export maps and detects format", () => {
  const csv =
    'Date,Workout Name,Exercise Name,Set Order,Weight,Reps\n' +
    '2024-01-15 18:30:00,Push,Bench Press,1,60,5\n' +
    '2024-01-15 18:30:00,Push,Bench Press,2,60,5\n';
  const p = parseWorkoutCsv(csv);
  assert.equal(p.format, "Strong");
  assert.equal(p.sets.length, 2);
  assert.deepEqual(p.sets[0], { date: "2024-01-15", exercise: "Bench Press", reps: 5, weightKg: 60 });
});

test("Hevy export detected by exercise_title", () => {
  const csv =
    'title,start_time,exercise_title,set_index,weight_kg,reps\n' +
    'Legs,2024-02-01 07:00:00,Squat,0,100,5\n';
  const p = parseWorkoutCsv(csv);
  assert.equal(p.format, "Hevy");
  assert.equal(p.sets[0].exercise, "Squat");
  assert.equal(p.sets[0].weightKg, 100);
});

test("FitNotes with pounds converts to kg", () => {
  const csv =
    'Date,Exercise,Category,Weight,Weight Unit,Reps\n' +
    '2024-03-10,Deadlift,Back,100,lbs,5\n';
  const p = parseWorkoutCsv(csv);
  assert.equal(p.format, "FitNotes");
  assert.equal(p.sets[0].weightKg, 45.36); // 100 lb -> kg, 2dp
});

test("semicolon delimiter and dd/mm/yyyy date", () => {
  const csv = 'Date;Exercise Name;Reps;Weight\n15/01/2024;Row;8;40\n';
  const p = parseWorkoutCsv(csv);
  assert.equal(p.sets[0].date, "2024-01-15");
  assert.equal(p.sets[0].exercise, "Row");
});

test("rows without a usable set are skipped", () => {
  const csv = 'Date,Exercise Name,Reps,Weight\n2024-01-01,Plank,,\n2024-01-01,Curl,10,20\n';
  const p = parseWorkoutCsv(csv);
  assert.equal(p.sets.length, 1);
  assert.equal(p.skipped, 1);
});

test("a file with no date/exercise columns is rejected", () => {
  assert.throws(() => parseWorkoutCsv("foo,bar\n1,2\n"), /date and exercise/);
});
