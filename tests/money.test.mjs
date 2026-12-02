import test from "node:test";
import assert from "node:assert/strict";
import { formatMoney, invoiceBalance } from "../mobile/src/lib/format.ts";

test("money: the Rs3,000 fixture reconciles to Rs2,000", () => {
  const invoice = {
    total_minor: 300000,
    status: "issued",
    payments: [
      { amount_minor: 100000, status: "paid" },
      { amount_minor: 50000, status: "pending" },
    ],
  };
  assert.equal(formatMoney(invoice.total_minor), "₹3,000");
  assert.equal(invoiceBalance(invoice), 200000);
  assert.equal(formatMoney(invoiceBalance(invoice)), "₹2,000");
});

test("money: a pending payment never reduces the balance, a void invoice owes nothing", () => {
  assert.equal(
    invoiceBalance({
      total_minor: 300000,
      status: "issued",
      payments: [{ amount_minor: 50000, status: "pending" }],
    }),
    300000,
  );
  assert.equal(
    invoiceBalance({ total_minor: 300000, status: "void", payments: [] }),
    0,
  );
});
