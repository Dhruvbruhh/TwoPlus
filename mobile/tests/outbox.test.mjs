import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  OUTBOX_CAP,
  drain,
  isNetworkError,
  withPendingBooking,
  withPendingMeasurement,
  withPendingSet,
} from "../src/lib/outbox.ts";
import { formatMoney, invoiceBalance, nextSetNumber } from "../src/lib/format.ts";

const set = (n, reps = 10) => ({ sessionId: "s", exerciseId: null, exerciseName: "Bench", setNumber: n, reps, weightKg: 40 });
const measure = (day, weightKg) => ({ measuredOn: day, weightKg, heightCm: 175 });
const booking = { classId: "c1", className: "Spin", startsAt: "2026-12-02T18:00:00Z" };

test("outbox: re-queuing a set keeps one intent with the latest values, in place", () => {
  const list = withPendingSet(withPendingSet(withPendingSet([], set(1, 8)), set(2)), set(1, 12));
  assert.equal(list.length, 2);
  // The edit updates the first intent instead of moving it behind set 2.
  assert.deepEqual(
    list.map((p) => [p.setNumber, p.reps]),
    [
      [1, 12],
      [2, 10],
    ],
  );
});

test("outbox: the cap spans every kind and refuses instead of dropping", () => {
  let list = [];
  for (let i = 1; i <= OUTBOX_CAP; i++) list = withPendingSet(list, set(i));
  assert.throws(() => withPendingMeasurement(list, measure("2026-12-02", 70)), /full/);
  assert.throws(() => withPendingBooking(list, booking, "class-book"), /full/);
  // Re-queueing an intent already in a full queue still works.
  assert.equal(withPendingSet(list, set(1, 6)).length, OUTBOX_CAP);
});

test("outbox: drain stops at the first failure and keeps order", async () => {
  const sent = [];
  const list = [withPendingSet([], set(1))[0], withPendingSet([], set(2))[0], withPendingSet([], set(3))[0]];
  const r = await drain(list, async (p) => {
    if (p.setNumber === 2) throw new Error("Network request failed");
    sent.push(p.setNumber);
  });
  assert.deepEqual(sent, [1]);
  assert.deepEqual(r.sent.map((p) => p.setNumber), [1]);
  assert.deepEqual(r.left.map((p) => p.setNumber), [2, 3]);
  assert.ok(isNetworkError(r.error));
  assert.ok(!isNetworkError("new row violates row-level security policy"));
});

test("outbox: a measurement is keyed by its day, so a second edit replaces it", () => {
  const list = withPendingMeasurement(withPendingMeasurement([], measure("2026-12-02", 70)), measure("2026-12-02", 71));
  assert.equal(list.length, 1);
  assert.equal(list[0].weightKg, 71);
  assert.equal(list[0].key, "measure:2026-12-02");
  // Offline across midnight keeps the day the member took the reading.
  assert.equal(withPendingMeasurement(list, measure("2026-12-03", 71)).length, 2);
});

test("outbox: bookings are keyed per class and never promise a seat", () => {
  const list = withPendingBooking([], booking, "class-book");
  assert.equal(list[0].key, "class-book:c1");
  assert.match(list[0].label, /requested/i);
  assert.doesNotMatch(list[0].label, /confirmed|booked/i);
  const cancel = withPendingBooking(list, booking, "class-cancel");
  assert.deepEqual(cancel.map((p) => p.key), ["class-book:c1", "class-cancel:c1"]);
});

test("replay cannot double-book: book_class returns the existing row", () => {
  // Replay calls the RPC again after a lost response; the guard is in SQL, so
  // assert it is still there rather than trusting the client.
  const rpc = readFileSync(new URL("../../supabase/migrations/0013_member_class_booking.sql", import.meta.url), "utf8");
  assert.match(rpc, /if v_booking is not null then\s*return v_booking;/);
  assert.match(rpc, /on conflict \(class_id, member_id\) do update/);
  // A repeated cancel finds no 'booked' row and is treated as done by replay.
  assert.match(rpc, /where b\.class_id = p_class_id\s*and b\.status = 'booked'/);
  const dataSrc = readFileSync(new URL("../src/lib/data.ts", import.meta.url), "utf8");
  assert.match(dataSrc, /if \(!\/No booking to cancel\/i\.test/);
});

test("stale reads: a cached copy says which date and time it is from", () => {
  const useAsyncSrc = readFileSync(new URL("../src/lib/useAsync.ts", import.meta.url), "utf8");
  assert.match(useAsyncSrc, /Showing your saved copy as of \$\{savedAt\(cached\.at\)\}/);
});

test("sets: numbering is session-wide, never per exercise", () => {
  assert.equal(nextSetNumber([]), 1);
  assert.equal(nextSetNumber([{ set_number: 1 }, { set_number: 3 }]), 4);
});

test("money: exact minor units, ₹3,000 fixture balance", () => {
  assert.equal(formatMoney(300000), "₹3,000");
  assert.equal(formatMoney(100050), "₹1,000.50");
  const inv = { total_minor: 300000, status: "issued", payments: [
    { amount_minor: 100000, status: "paid" },
    { amount_minor: 50000, status: "pending" },
  ] };
  assert.equal(invoiceBalance(inv), 200000);
  assert.equal(invoiceBalance({ ...inv, status: "void" }), 0);
});
