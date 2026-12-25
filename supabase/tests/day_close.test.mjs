/**
 * End-of-day close (0039): totals by method from the gym-local date, pending and
 * refunds kept apart from collected money, a saved snapshot that later payments
 * do not rewrite, retry safety and role boundaries.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";

let db;
const U = {};
const G = {};

const call = async (who, sql, params) => (await as(db, who, (tx) => tx.query(sql, params))).rows[0];
const summary = (who, org, date = null) =>
  call(who, "select public.day_close_summary($1, $2) s", [org, date]).then((r) => r.s);
const close = (who, org, date, counted, note = null) =>
  call(who, "select * from public.close_day($1, $2, $3, $4)", [org, date, counted, note]);
const pay = (amount, method, status) =>
  admin(db, "insert into payments (organization_id, member_id, amount_minor, method, status, paid_on) values ($1,$2,$3,$4,$5,public.gym_today($1))",
    [G.A, G.m, amount, method, status]);

before(async () => {
  db = await freshDb();
  for (const n of ["ownerA", "recepA", "financeA", "ownerB"]) U[n] = await user(db, `${n.toLowerCase()}@example.test`);
  G.A = (await call(U.ownerA, "select public.create_organization(p_name => 'Gym A') id")).id;
  G.B = (await call(U.ownerB, "select public.create_organization(p_name => 'Gym B') id")).id;
  for (const [u, role] of [["recepA", "receptionist"], ["financeA", "finance"]]) {
    await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,$3)", [G.A, U[u].id, role]);
  }
  G.m = (await admin(db, "insert into members (organization_id, first_name, phone, member_code) values ($1,'Asha','9000000001','M-0001') returning id", [G.A])).rows[0].id;
  G.today = (await admin(db, "select public.gym_today($1)::text d", [G.A])).rows[0].d;

  await pay(100000, "cash", "paid");      // ₹1,000 cash
  await pay(50000, "upi", "paid");        // ₹500 UPI confirmed
  await pay(50000, "upi", "pending");     // ₹500 UPI not yet confirmed
  await pay(20000, "card", "refunded");   // ₹200 refunded
  await admin(db, "insert into expenses (organization_id, category, amount_minor, expense_date) values ($1,'Cleaning',30000,public.gym_today($1))", [G.A]);
});

test("summary splits collected money by method and keeps pending, refunds and expenses apart", async () => {
  const s = await summary(U.ownerA, G.A);
  assert.equal(s.business_date, G.today);
  assert.equal(s.close, null);
  assert.deepEqual(
    [s.live.cash_minor, s.live.upi_minor, s.live.card_minor, s.live.pending_minor, s.live.refunded_minor, s.live.expenses_minor, s.live.payment_count],
    [100000, 50000, 0, 50000, 20000, 30000, 2],
  );
});

test("closing stores the counted cash and its variance; a retry returns the same close", async () => {
  const first = await close(U.financeA, G.A, G.today, 90000, "₹100 short, change given");
  assert.equal(Number(first.cash_variance_minor), -10000);
  assert.equal(Number(first.cash_minor), 100000);
  const again = await close(U.ownerA, G.A, G.today, 123);
  assert.equal(again.id, first.id);
  assert.equal(Number(again.counted_cash_minor), 90000);
  const n = await admin(db, "select count(*)::int n from day_closes where organization_id = $1", [G.A]);
  assert.equal(n.rows[0].n, 1);
});

test("a payment after the close changes live totals, not the saved close", async () => {
  await pay(70000, "cash", "paid");
  const s = await summary(U.ownerA, G.A, G.today);
  assert.equal(s.live.cash_minor, 170000);
  assert.equal(Number(s.close.cash_minor), 100000);
});

test("reception, another gym and future dates are refused", async () => {
  await assert.rejects(summary(U.recepA, G.A), /owner, a manager or finance/);
  await assert.rejects(close(U.recepA, G.A, G.today, 0), /owner, a manager or finance/);
  await assert.rejects(summary(U.ownerB, G.A), /owner, a manager or finance/);
  await assert.rejects(close(U.ownerA, G.A, "2999-01-01", 0), /not started/);
  await assert.rejects(close(U.ownerA, G.A, "2026-01-01", -1), /cash you counted/);
  const leak = await as(db, U.ownerB, (tx) => tx.query("select * from day_closes"));
  assert.equal(leak.rows.length, 0);
  await assert.rejects(as(db, U.ownerA, (tx) => tx.query("insert into day_closes (organization_id, business_date, counted_cash_minor, cash_variance_minor) values ($1, '2026-01-02', 0, 0)", [G.A])));
});
