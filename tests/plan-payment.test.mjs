import assert from "node:assert/strict";
import { test } from "node:test";
import { planPayment } from "../src/lib/payment-methods.ts";

const form = (amount, method) => {
  const data = new FormData();
  data.set("amount", amount);
  if (method !== undefined) data.set("method", method);
  return data;
};

test("a first plan is a due until a method is picked", () => {
  assert.deepEqual(planPayment(form("2500", "")), { amount_minor: 250000, method: "other", status: "pending" });
  assert.deepEqual(planPayment(form("2499.99", "upi")), { amount_minor: 249999, method: "upi", status: "paid" });
});

test("nothing owed records nothing, and bad amounts are refused", () => {
  assert.equal(planPayment(form("0", "cash")), null);
  assert.throws(() => planPayment(form("-5", "cash")), /valid amount/);
  assert.throws(() => planPayment(form("abc", "cash")), /valid amount/);
});
