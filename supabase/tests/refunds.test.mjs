/**
 * Refunds (0041): a confirmed payment becomes refunded once, with a reason and an
 * activity entry; pending payments, other roles and other gyms are refused; the
 * invoice balance and the day's totals follow from the status.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";

let db;
const U = {};
const G = {};

const call = async (who, sql, params) => (await as(db, who, (tx) => tx.query(sql, params))).rows[0];
const refund = (who, id, reason = "Member moved city") =>
  call(who, "select * from public.refund_payment($1, $2)", [id, reason]);
const pay = async (amount, status, invoice = null) =>
  (await admin(db, "insert into payments (organization_id, member_id, invoice_id, amount_minor, method, status, paid_on) values ($1,$2,$3,$4,'upi',$5,public.gym_today($1)) returning id",
    [G.A, G.m, invoice, amount, status])).rows[0].id;
const balance = async (invoice) =>
  Number((await admin(db, "select i.total_minor - coalesce(sum(p.amount_minor) filter (where p.status = 'paid'), 0) b from invoices i left join payments p on p.invoice_id = i.id where i.id = $1 group by i.id", [invoice])).rows[0].b);

before(async () => {
  db = await freshDb();
  for (const n of ["ownerA", "recepA", "financeA", "ownerB"]) U[n] = await user(db, `${n.toLowerCase()}@example.test`);
  G.A = (await call(U.ownerA, "select public.create_organization(p_name => 'Gym A') id")).id;
  G.B = (await call(U.ownerB, "select public.create_organization(p_name => 'Gym B') id")).id;
  for (const [u, role] of [["recepA", "receptionist"], ["financeA", "finance"]]) {
    await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,$3)", [G.A, U[u].id, role]);
  }
  G.m = (await admin(db, "insert into members (organization_id, first_name, phone, member_code) values ($1,'Asha','9000000001','M-0001') returning id", [G.A])).rows[0].id;
  G.inv = (await admin(db, "insert into invoices (organization_id, member_id, invoice_number, total_minor, status) values ($1,$2,'INV-1',300000,'issued') returning id", [G.A, G.m])).rows[0].id;
});

test("finance refunds a confirmed ₹1,000: balance goes back to ₹3,000, retry changes nothing", async () => {
  const id = await pay(100000, "paid", G.inv);
  assert.equal(await balance(G.inv), 200000);
  const r = await refund(U.financeA, id);
  assert.equal(r.status, "refunded");
  assert.equal(await balance(G.inv), 300000);
  const again = await refund(U.financeA, id);
  assert.equal(again.status, "refunded");
  const log = await admin(db, "select count(*)::int n from activity_log where action = 'payment.refunded' and detail->>'payment_id' = $1", [id]);
  assert.equal(log.rows[0].n, 1);
});

test("the day's totals count the refund apart from collected money", async () => {
  const s = (await call(U.ownerA, "select public.day_close_summary($1) s", [G.A])).s;
  assert.equal(Number(s.live.refunded_minor), 100000);
  assert.equal(Number(s.live.upi_minor), 0);
});

test("pending payments, a missing reason, reception and another gym are refused", async () => {
  const pending = await pay(50000, "pending");
  await assert.rejects(refund(U.ownerA, pending), /Only a confirmed payment/);
  const paid = await pay(50000, "paid");
  await assert.rejects(refund(U.ownerA, paid, "  "), /reason/);
  await assert.rejects(refund(U.recepA, paid), /permission/);
  await assert.rejects(refund(U.ownerB, paid), /permission/);
  await assert.rejects(refund(null, paid), /permission|denied/);
  const row = await admin(db, "select status from payments where id = $1", [paid]);
  assert.equal(row.rows[0].status, "paid");
});
