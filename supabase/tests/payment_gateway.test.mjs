/**
 * 0026 payment gateway: only the service role may prepare an intent or record a
 * verified payment; the webhook path is idempotent and amount-checked.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";

let db;
const U = {};
const G = {};

const rows = async (who, sql, params) => (await as(db, who, (tx) => tx.query(sql, params))).rows;
const rpc = async (who, fn, args) => {
  const keys = Object.keys(args);
  const sql = `select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
  return (await as(db, who, (tx) => tx.query(sql, Object.values(args)))).rows;
};

// The worker holds the service key; in the database that is role service_role.
const serviceRpc = async (fn, args) => {
  const keys = Object.keys(args);
  const sql = `select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
  return (
    await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return tx.query(sql, Object.values(args));
    })
  ).rows;
};
const outcomeOf = (rows) => rows[0].gateway_record_payment;

const newInvoice = async (memberId, totalMinor) =>
  (await rpc(U.recepA, "create_invoice", {
    p_organization_id: G.A.id,
    p_member_id: memberId,
    p_total_minor: totalMinor,
  }))[0];

before(async () => {
  db = await freshDb();
  for (const name of ["ownerA", "recepA", "ownerB", "memberA", "memberB"]) {
    U[name] = await user(db, `${name.toLowerCase()}@example.test`);
  }
  G.A = (await rpc(U.ownerA, "create_organization", { p_name: "Gym A" }))[0];
  G.B = (await rpc(U.ownerB, "create_organization", { p_name: "Gym B" }))[0];
  G.A.id ??= G.A.create_organization;
  G.B.id ??= G.B.create_organization;
  await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,'receptionist')", [G.A.id, U.recepA.id]);

  const reg = (first, phone, email) =>
    rpc(U.recepA, "create_member", {
      p_organization_id: G.A.id,
      p_first_name: first,
      p_phone: phone,
      p_email: email,
    });
  G.mA = (await reg("Asha", "9000000001", U.memberA.email))[0];
  G.mB = (await reg("Bilal", "9000000002", U.memberB.email))[0];
  await rpc(U.memberA, "claim_member_account", {});
  await rpc(U.memberB, "claim_member_account", {});
});

test("(a) an authenticated user cannot prepare an intent or record a payment", async () => {
  const inv = await newInvoice(G.mA.id, 100000);
  await assert.rejects(
    rpc(U.ownerA, "gateway_prepare_order", { p_invoice_id: inv.id, p_user_id: U.ownerA.id, p_provider: "razorpay" }),
  );
  await assert.rejects(
    rpc(U.ownerA, "gateway_record_payment", {
      p_provider: "razorpay",
      p_event_id: "evt_auth",
      p_event_type: "payment.captured",
      p_payload: {},
      p_order_id: "order_auth",
      p_payment_id: "pay_auth",
      p_amount_minor: 100000,
      p_method: "upi",
    }),
  );
});

let intent, invoice;

test("(b) service role prepares an intent worth the invoice total", async () => {
  invoice = await newInvoice(G.mA.id, 300000);
  intent = (await serviceRpc("gateway_prepare_order", {
    p_invoice_id: invoice.id,
    p_user_id: U.recepA.id,
    p_provider: "razorpay",
  }))[0];
  assert.equal(intent.amount_minor, 300000);
  assert.equal(intent.status, "created");
  assert.equal(intent.member_id, G.mA.id);
});

test("(c) an owner from another gym cannot prepare", async () => {
  const inv = await newInvoice(G.mA.id, 1000);
  await assert.rejects(
    serviceRpc("gateway_prepare_order", { p_invoice_id: inv.id, p_user_id: U.ownerB.id, p_provider: "razorpay" }),
  );
});

test("(d) attach then a matching webhook records exactly one paid payment", async () => {
  await serviceRpc("gateway_attach_order", { p_intent_id: intent.id, p_provider_order_id: "order_1" });
  const outcome = outcomeOf(
    await serviceRpc("gateway_record_payment", {
      p_provider: "razorpay",
      p_event_id: "evt_1",
      p_event_type: "payment.captured",
      p_payload: { event: "payment.captured" },
      p_order_id: "order_1",
      p_payment_id: "pay_1",
      p_amount_minor: 300000,
      p_method: "upi",
    }),
  );
  assert.equal(outcome, "recorded");
  const paid = await admin(
    db,
    "select id, amount_minor, method, status, gateway_provider, gateway_payment_id from payments where invoice_id = $1",
    [invoice.id],
  );
  assert.equal(paid.rows.length, 1);
  assert.deepEqual(
    [paid.rows[0].amount_minor, paid.rows[0].method, paid.rows[0].status, paid.rows[0].gateway_provider, paid.rows[0].gateway_payment_id],
    [300000, "upi", "paid", "razorpay", "pay_1"],
  );
});

test("(e) replaying the same event id is a duplicate", async () => {
  const outcome = outcomeOf(
    await serviceRpc("gateway_record_payment", {
      p_provider: "razorpay",
      p_event_id: "evt_1",
      p_event_type: "payment.captured",
      p_payload: { event: "payment.captured" },
      p_order_id: "order_1",
      p_payment_id: "pay_1",
      p_amount_minor: 300000,
      p_method: "upi",
    }),
  );
  assert.equal(outcome, "duplicate");
  const count = await admin(db, "select count(*)::int n from payments where invoice_id = $1", [invoice.id]);
  assert.equal(count.rows[0].n, 1);
});

test("(f) a new event id for an already-paid order is a duplicate", async () => {
  const outcome = outcomeOf(
    await serviceRpc("gateway_record_payment", {
      p_provider: "razorpay",
      p_event_id: "evt_2",
      p_event_type: "payment.captured",
      p_payload: { event: "payment.captured" },
      p_order_id: "order_1",
      p_payment_id: "pay_1",
      p_amount_minor: 300000,
      p_method: "upi",
    }),
  );
  assert.equal(outcome, "duplicate");
  const count = await admin(db, "select count(*)::int n from payments where invoice_id = $1", [invoice.id]);
  assert.equal(count.rows[0].n, 1);
});

test("(g) a wrong amount is rejected and writes nothing", async () => {
  const inv = await newInvoice(G.mA.id, 100000);
  const it = (await serviceRpc("gateway_prepare_order", {
    p_invoice_id: inv.id,
    p_user_id: U.recepA.id,
    p_provider: "razorpay",
  }))[0];
  await serviceRpc("gateway_attach_order", { p_intent_id: it.id, p_provider_order_id: "order_2" });
  const outcome = outcomeOf(
    await serviceRpc("gateway_record_payment", {
      p_provider: "razorpay",
      p_event_id: "evt_3",
      p_event_type: "payment.captured",
      p_payload: {},
      p_order_id: "order_2",
      p_payment_id: "pay_2",
      p_amount_minor: 99999,
      p_method: "card",
    }),
  );
  assert.equal(outcome, "rejected:amount_mismatch");
  const count = await admin(db, "select count(*)::int n from payments where invoice_id = $1", [inv.id]);
  assert.equal(count.rows[0].n, 0);
});

test("(h) an unknown order is rejected", async () => {
  const outcome = outcomeOf(
    await serviceRpc("gateway_record_payment", {
      p_provider: "razorpay",
      p_event_id: "evt_4",
      p_event_type: "payment.captured",
      p_payload: {},
      p_order_id: "order_does_not_exist",
      p_payment_id: "pay_4",
      p_amount_minor: 100,
      p_method: "card",
    }),
  );
  assert.equal(outcome, "rejected:unknown_order");
});

test("(i) the member who owns the invoice can prepare; another member cannot", async () => {
  const inv = await newInvoice(G.mA.id, 50000);
  const intent = (await serviceRpc("gateway_prepare_order", {
    p_invoice_id: inv.id,
    p_user_id: U.memberA.id,
    p_provider: "razorpay",
  }))[0];
  assert.equal(intent.amount_minor, 50000);
  await assert.rejects(
    serviceRpc("gateway_prepare_order", { p_invoice_id: inv.id, p_user_id: U.memberB.id, p_provider: "razorpay" }),
  );
});
