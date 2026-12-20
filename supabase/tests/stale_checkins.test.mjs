/**
 * Stale open visits (0042): a member nobody checked out yesterday can check in
 * today; a visit opened minutes ago still blocks a second check-in; another
 * member's or another gym's open visit is untouched.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";

let db;
const U = {};
const G = {};
const call = async (who, sql, params) => (await as(db, who, (tx) => tx.query(sql, params))).rows[0];
const member = async (org, name, phone) =>
  (await admin(db, "insert into members (organization_id, first_name, phone, member_code) values ($1,$2,$3,$4) returning id", [org, name, phone, `M-${phone.slice(-4)}`])).rows[0].id;
const visit = (org, m, hoursAgo) =>
  admin(db, "insert into attendance (organization_id, member_id, check_in) values ($1,$2, now() - make_interval(hours => $3)) returning id", [org, m, hoursAgo]).then((r) => r.rows[0].id);
const row = (id) => admin(db, "select check_in, check_out from attendance where id = $1", [id]).then((r) => r.rows[0]);
const deskCheckIn = (who, org, m) =>
  as(db, who, (tx) => tx.query("insert into attendance (organization_id, member_id, method) values ($1,$2,'manual') returning id", [org, m])).then((r) => r.rows[0].id);

before(async () => {
  db = await freshDb();
  for (const n of ["ownerA", "recepA", "ownerB"]) U[n] = await user(db, `${n.toLowerCase()}@example.test`);
  G.A = (await call(U.ownerA, "select public.create_organization(p_name => 'Gym A') id")).id;
  G.B = (await call(U.ownerB, "select public.create_organization(p_name => 'Gym B') id")).id;
  await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,'receptionist')", [G.A, U.recepA.id]);
  G.asha = await member(G.A, "Asha", "9000000001");
  G.ravi = await member(G.A, "Ravi", "9000000002");
  G.bina = await member(G.B, "Bina", "9000000003");
});

test("yesterday's open visit is closed at its check-in time and today's check-in goes through", async () => {
  const old = await visit(G.A, G.asha, 20);
  const fresh = await deskCheckIn(U.recepA, G.A, G.asha);
  const o = await row(old);
  assert.equal(o.check_out?.getTime(), o.check_in.getTime());
  assert.equal((await row(fresh)).check_out, null);
});

test("record_attendance also gets through after a stale visit", async () => {
  await visit(G.A, G.ravi, 30);
  const r = await call(U.recepA, "select (public.record_attendance($1, $2, null)).id", [G.A, G.ravi]);
  assert.ok(r.id);
  const open = await admin(db, "select count(*)::int n from attendance where member_id = $1 and check_out is null", [G.ravi]);
  assert.equal(open.rows[0].n, 1);
});

test("a visit opened an hour ago still blocks a second check-in", async () => {
  const m = await member(G.A, "Kiran", "9000000004");
  await visit(G.A, m, 1);
  await assert.rejects(deskCheckIn(U.recepA, G.A, m), /attendance_open_checkin_idx/);
});

test("other members and other gyms are untouched", async () => {
  const other = await visit(G.B, G.bina, 20);
  await deskCheckIn(U.recepA, G.A, (await member(G.A, "Dev", "9000000005")));
  assert.equal((await row(other)).check_out, null);
});
