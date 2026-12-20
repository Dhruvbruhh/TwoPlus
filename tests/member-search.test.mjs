import assert from "node:assert/strict";
import test from "node:test";

const { memberMatches } = await import("../src/lib/member-search.ts");
const { receiptMessage } = await import("../src/lib/whatsapp.ts");
const asha = { name: "Asha Rao", phone: "+91 98765 43210", email: "asha@gym.test" };

test("members are found by name, email or phone digits in any spacing", () => {
  for (const q of ["", "  ", "asha", "RAO", "asha@gym", "9876543210", "98765 43210", "43210", "+919876"]) {
    assert.equal(memberMatches(asha, q), true, q);
  }
});

test("non-matches stay out, including text that only contains a matching digit", () => {
  for (const q of ["kabir", "11111", "room 9", "+", "-"]) {
    assert.equal(memberMatches({ ...asha, phone: "9876543210" }, q), false, q);
  }
});

test("a receipt names the member, gym, amount, method and date", () => {
  assert.equal(
    receiptMessage("Asha Rao", "Iron House", { amount: "₹1,500", method: "UPI", date: "15 Dec 2026" }),
    "Hi Asha, Iron House has received ₹1,500 by UPI on 15 Dec 2026. Thank you.",
  );
});

const { planEnd } = await import("../src/lib/types.ts");

test("a plan ends start + duration days, across month and year ends", () => {
  assert.equal(planEnd("2026-12-20", 30), "2027-01-19");
  assert.equal(planEnd("2026-01-31", 30), "2026-03-02");
  assert.equal(planEnd("2028-02-01", 365), "2029-01-31");
});
