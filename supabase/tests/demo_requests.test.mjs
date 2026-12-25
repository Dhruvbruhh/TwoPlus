/**
 * Public demo requests (0038, 0044): anonymous submit, retry safety, validation,
 * rate limit, and an operator inbox only platform admins can read or change.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { freshDb, user, as, admin } from "./harness.mjs";

let db;
const U = {};

const rpc = async (who, fn, args) => {
  const keys = Object.keys(args);
  const sql = `select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as result`;
  return (await as(db, who, (tx) => tx.query(sql, Object.values(args)))).rows[0]?.result;
};
const submit = (id, phone = "98765 43210", extra = {}) =>
  rpc(null, "submit_demo_request", {
    p_client_request_id: id, p_name: "Ravi Kumar", p_gym_name: "Iron Temple Fitness, Indore",
    p_phone: phone, ...extra,
  });

before(async () => {
  db = await freshDb();
  U.owner = await user(db, "owner@example.test");
  U.padmin = await user(db, "padmin@example.test");
  await admin(db, "insert into platform_admins (user_id, role) values ($1, 'super_admin')", [U.padmin.id]);
  await as(db, U.owner, (tx) => tx.query("select public.create_organization(p_name => 'Gym A')"));
});

test("anonymous visitor submits once; a retry returns the same reference and no second row", async () => {
  const id = randomUUID();
  const first = await submit(id, "+91 98765 43210", { p_city: "Indore", p_member_count: "100_300" });
  assert.match(first.reference, /^D-[0-9A-F]{6}$/);
  assert.equal(first.duplicate, false);
  const again = await submit(id, "+91 98765 43210");
  assert.equal(again.reference, first.reference);
  assert.equal(again.duplicate, true);
  const n = await admin(db, "select count(*)::int n, max(phone) phone from demo_requests where client_request_id = $1", [id]);
  assert.equal(n.rows[0].n, 1);
  assert.equal(n.rows[0].phone, "9876543210");
});

test("bad input is refused with a field message", async () => {
  await assert.rejects(submit(randomUUID(), "12345"), /with its country code/);
  await assert.rejects(submit(randomUUID(), "+44 77"), /with its country code/);
  await assert.rejects(submit(randomUUID(), "+91 12345 67890"), /with its country code/);
  // An 11-digit typo must not be trimmed into some other valid number.
  await assert.rejects(submit(randomUUID(), "98765432100"), /with its country code/);
  await assert.rejects(submit(randomUUID(), "919876543"), /with its country code/);
  await assert.rejects(
    rpc(null, "submit_demo_request", { p_client_request_id: randomUUID(), p_name: "R", p_gym_name: "Gym", p_phone: "9876543210" }),
    /Enter your name/,
  );
  await assert.rejects(submit(randomUUID(), "9876543211", { p_member_count: "lots" }));
});

test("a number from another country is kept with its code; the daily limit still counts it", async () => {
  const id = randomUUID();
  await submit(id, "+44 7700 900123");
  const { rows } = await admin(db, "select phone from demo_requests where client_request_id = $1", [id]);
  assert.equal(rows[0].phone, "+447700900123");
  await submit(randomUUID(), "0044 7700 900123");
  await submit(randomUUID(), "+447700900123");
  await assert.rejects(submit(randomUUID(), "+447700900123"), /already have your request/);
});

test("the same phone is limited to three requests a day", async () => {
  for (let i = 0; i < 3; i++) await submit(randomUUID(), "9123456780");
  await assert.rejects(submit(randomUUID(), "9123456780"), /already have your request/);
});

test("nobody but a platform admin can read the inbox, even the table directly", async () => {
  await assert.rejects(as(db, null, (tx) => tx.query("select * from demo_requests")));
  await assert.rejects(as(db, U.owner, (tx) => tx.query("select * from demo_requests")));
  await assert.rejects(rpc(U.owner, "admin_list_demo_requests", {}), /Not authorized/);
  await assert.rejects(rpc(null, "admin_list_demo_requests", {}));
  const inbox = await rpc(U.padmin, "admin_list_demo_requests", { p_status: "new", p_search: "iron" });
  assert.ok(inbox.total >= 4);
  assert.equal(inbox.rows[0].gym_name, "Iron Temple Fitness, Indore");
});

test("operator follow-up persists and is audited; a gym owner cannot change it", async () => {
  const { rows: [{ id }] } = await admin(db, "select id from demo_requests where city = 'Indore'");
  await assert.rejects(rpc(U.owner, "admin_update_demo_request", { p_id: id, p_status: "won" }), /Not authorized/);
  await rpc(U.padmin, "admin_update_demo_request", {
    p_id: id, p_status: "demo_booked", p_next_follow_up_on: "2026-12-20", p_operator_note: "Call after 6 pm",
  });
  const row = (await admin(db, "select status, next_follow_up_on::text d, operator_note from demo_requests where id = $1", [id])).rows[0];
  assert.deepEqual(row, { status: "demo_booked", d: "2026-12-20", operator_note: "Call after 6 pm" });
  const audit = await admin(db, "select actor_user_id, metadata from admin_audit_log where target_id = $1", [id]);
  assert.equal(audit.rows.length, 1);
  assert.equal(audit.rows[0].actor_user_id, U.padmin.id);
  assert.equal(audit.rows[0].metadata.to, "demo_booked");
  await assert.rejects(rpc(U.padmin, "admin_update_demo_request", { p_id: id, p_status: "maybe" }), /Invalid status/);
});
