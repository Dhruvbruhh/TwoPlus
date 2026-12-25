import assert from "node:assert/strict";
import test from "node:test";

process.env.TZ = "Asia/Kolkata";
const { dayKey } = await import("../src/lib/types.ts");

test("02:00 in India is already the new day", () => {
  const twoAm = new Date("2026-12-14T20:30:00Z");
  assert.equal(twoAm.toISOString().slice(0, 10), "2026-12-14"); // what the app used to save
  assert.equal(dayKey(twoAm), "2026-12-15");
});
