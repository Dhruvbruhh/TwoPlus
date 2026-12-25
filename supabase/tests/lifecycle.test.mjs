/**
 * 0028 membership freeze/resume and class waitlist, at the database layer:
 * two gyms, every relevant role, a member with an active membership and a
 * capacity-1 class. Each test proves the allowed action and its denied twin.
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
const denied = (p) => assert.rejects(p);
const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const kolkataToday = `(now() at time zone 'Asia/Kolkata')::date`;

before(async () => {
  db = await freshDb();
  for (const name of ["ownerA", "recepA", "trainerA", "ownerB", "member1", "member2", "member3"]) {
    U[name] = await user(db, `${name.toLowerCase()}@example.test`);
  }
  G.A = (await rpc(U.ownerA, "create_organization", { p_name: "Gym A" }))[0];
  G.B = (await rpc(U.ownerB, "create_organization", { p_name: "Gym B" }))[0];
  G.A.id ??= G.A.create_organization;
  G.B.id ??= G.B.create_organization;

  for (const [u, role] of [["recepA", "receptionist"], ["trainerA", "trainer"]]) {
    await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,$3)", [G.A.id, U[u].id, role]);
  }

  const reg = (who, org, first, phone, email) =>
    rpc(who, "create_member", { p_organization_id: org, p_first_name: first, p_phone: phone, p_email: email });
  G.m1 = (await reg(U.recepA, G.A.id, "Asha", "9000000001", U.member1.email))[0];
  G.m2 = (await reg(U.recepA, G.A.id, "Bilal", "9000000002", U.member2.email))[0];
  G.m3 = (await reg(U.ownerB, G.B.id, "Chen", "9000000003", U.member3.email))[0];
  for (const m of ["member1", "member2", "member3"]) await rpc(U[m], "claim_member_account", {});

  G.plan = (await rows(U.ownerA,
    "insert into membership_plans (organization_id, name, duration_days, price_minor) values ($1,'Monthly',30,300000) returning *",
    [G.A.id]))[0];
});

const assign = async (member, start) =>
  (await rpc(U.recepA, "assign_membership", {
    p_organization_id: G.A.id,
    p_member_id: member.id,
    p_plan_id: G.plan.id,
    p_start_date: start,
  }))[0];

const fullClass = async (name) =>
  (await rows(U.ownerA,
    "insert into classes (organization_id, name, starts_at, capacity) values ($1,$2, now() + interval '1 day', 1) returning *",
    [G.A.id, name]))[0];

test("receptionist freezes, resume 10 days later extends end_date by 10", async () => {
  const ms = await assign(G.m1, "2026-11-01");
  const freeze = (await rpc(U.recepA, "freeze_membership", { p_membership_id: ms.id, p_reason: "Travel" }))[0];
  assert.equal(freeze.reason, "Travel");

  const today = (await admin(db, `select ${kolkataToday}::text d`)).rows[0].d;
  assert.equal((await rows(U.recepA, "select frozen_on::text d from membership_freezes where id = $1", [freeze.id]))[0].d, today);
  assert.equal((await rows(U.recepA, "select status from member_memberships where id = $1", [ms.id]))[0].status, "frozen");

  await admin(db, `update membership_freezes set frozen_on = ${kolkataToday} - 10 where id = $1`, [freeze.id]);
  const before = (await rows(U.recepA, "select end_date::text e from member_memberships where id = $1", [ms.id]))[0].e;
  const resumed = (await rpc(U.recepA, "resume_membership", { p_membership_id: ms.id }))[0];
  const after = (await rows(U.recepA, "select end_date::text e from member_memberships where id = $1", [ms.id]))[0].e;

  assert.equal(daysBetween(before, after), 10);
  assert.equal(resumed.status, "active");
  assert.equal((await rows(U.recepA, "select resumed_on::text d from membership_freezes where id = $1", [freeze.id]))[0].d, today);
});

test("freezing twice, resuming nothing and freezing a non-active membership are refused", async () => {
  const ms = await assign(G.m1, "2026-12-10");
  await rpc(U.recepA, "freeze_membership", { p_membership_id: ms.id });
  await denied(rpc(U.recepA, "freeze_membership", { p_membership_id: ms.id }));
  await rpc(U.recepA, "resume_membership", { p_membership_id: ms.id });
  await denied(rpc(U.recepA, "resume_membership", { p_membership_id: ms.id }));

  const expired = await assign(G.m2, "2026-12-10");
  await admin(db, "update member_memberships set status = 'expired' where id = $1", [expired.id]);
  await denied(rpc(U.recepA, "freeze_membership", { p_membership_id: expired.id }));
});

test("trainer and the other gym's owner cannot freeze", async () => {
  const ms = await assign(G.m2, "2027-01-01");
  await denied(rpc(U.trainerA, "freeze_membership", { p_membership_id: ms.id }));
  await denied(rpc(U.ownerB, "freeze_membership", { p_membership_id: ms.id }));
  assert.equal((await rows(U.recepA, "select status from member_memberships where id = $1", [ms.id]))[0].status, "active");
});

test("capacity-1 class: refused booking, waitlist, then promotion on cancel", async () => {
  const cls = await fullClass("Spin");
  await rpc(U.member1, "book_class", { p_class_id: cls.id });
  await denied(rpc(U.member2, "book_class", { p_class_id: cls.id }));

  const first = (await rpc(U.member2, "join_class_waitlist", { p_class_id: cls.id }))[0];
  const again = (await rpc(U.member2, "join_class_waitlist", { p_class_id: cls.id }))[0];
  assert.equal(again.id, first.id);

  const seats = async () =>
    (await admin(db, "select count(*)::int n from class_bookings where class_id = $1 and status = 'booked'", [cls.id])).rows[0].n;
  assert.equal(await seats(), 1, "never above capacity");

  await rpc(U.member1, "cancel_class_booking", { p_class_id: cls.id });

  const after = await admin(db, "select member_id, status from class_bookings where class_id = $1", [cls.id]);
  assert.deepEqual(
    after.rows.map((r) => [r.member_id, r.status]).sort(),
    [[G.m1.id, "cancelled"], [G.m2.id, "booked"]].sort(),
  );
  assert.equal((await admin(db, "select count(*)::int n from class_waitlist where class_id = $1", [cls.id])).rows[0].n, 0);
  assert.equal(await seats(), 1, "still within capacity");
  assert.equal((await rows(U.member2, "select booked from class_seats() where class_id = $1", [cls.id]))[0].booked, 1);
});

test("a member of the other gym cannot waitlist; leaving removes the row", async () => {
  const cls = await fullClass("Boxing");
  await rpc(U.member1, "book_class", { p_class_id: cls.id });
  await denied(rpc(U.member3, "join_class_waitlist", { p_class_id: cls.id }));

  const w = (await rpc(U.member2, "join_class_waitlist", { p_class_id: cls.id }))[0];
  assert.ok(w.id);
  assert.equal((await rows(U.member2, "select id from class_waitlist where class_id = $1", [cls.id])).length, 1);

  await rpc(U.member2, "leave_class_waitlist", { p_class_id: cls.id });
  assert.equal((await admin(db, "select count(*)::int n from class_waitlist where class_id = $1", [cls.id])).rows[0].n, 0);
});

const bookedIn = async (cls) =>
  (await admin(db, "select member_id from class_bookings where class_id = $1 and status = 'booked'", [cls.id])).rows.map((r) => r.member_id);
const waitingFor = async (cls) =>
  (await admin(db, "select member_id from class_waitlist where class_id = $1 order by created_at, id", [cls.id])).rows.map((r) => r.member_id);
const staffSet = (who, cls, memberId, status) =>
  rows(who, "update class_bookings set status = $3 where class_id = $1 and member_id = $2 returning id", [cls.id, memberId, status]);

test("0037: a seat cancelled by staff goes to the first in line, sign-in or not", async () => {
  const cls = await fullClass("Yoga");
  const desk = (await rpc(U.recepA, "create_member", { p_organization_id: G.A.id, p_first_name: "Desk", p_phone: "9000000077" }))[0];
  await rpc(U.member1, "book_class", { p_class_id: cls.id });
  const add = () => rpc(U.recepA, "add_to_class_waitlist", { p_class_id: cls.id, p_member_id: desk.id });
  await add();
  await add(); // a double tap keeps one place
  await rpc(U.member2, "join_class_waitlist", { p_class_id: cls.id });
  assert.deepEqual(await waitingFor(cls), [desk.id, G.m2.id]);
  assert.equal((await rpc(U.member2, "my_class_waitlist", {})).find((r) => r.class_id === cls.id).place, 2);

  assert.equal((await staffSet(U.recepA, cls, G.m1.id, "cancelled")).length, 1);
  assert.deepEqual(await bookedIn(cls), [desk.id]);
  assert.deepEqual(await waitingFor(cls), [G.m2.id]);
  assert.equal((await rpc(U.member2, "my_class_waitlist", {})).find((r) => r.class_id === cls.id).place, 1);
});

test("0037: no promotion once the class has started; a booked member leaves the queue", async () => {
  const cls = await fullClass("Pilates");
  await rpc(U.member1, "book_class", { p_class_id: cls.id });
  await rpc(U.member2, "join_class_waitlist", { p_class_id: cls.id });
  await admin(db, "update classes set starts_at = now() - interval '1 minute' where id = $1", [cls.id]);
  await staffSet(U.recepA, cls, G.m1.id, "cancelled");
  assert.deepEqual(await bookedIn(cls), []);
  assert.deepEqual(await waitingFor(cls), [G.m2.id]);
  await rows(U.recepA, "insert into class_bookings (organization_id, class_id, member_id, status) values ($1,$2,$3,'booked') returning id", [G.A.id, cls.id, G.m2.id]);
  assert.deepEqual(await waitingFor(cls), []);
});

test("0037: who can change a queue", async () => {
  const cls = await fullClass("HIIT");
  const add = (who, memberId) => rpc(who, "add_to_class_waitlist", { p_class_id: cls.id, p_member_id: memberId });
  await assert.rejects(add(U.recepA, G.m2.id), /still has seats/);
  await rpc(U.member1, "book_class", { p_class_id: cls.id });
  await assert.rejects(add(U.recepA, G.m1.id), /already has a seat/);
  await assert.rejects(add(U.recepA, G.m3.id), /active member of this gym/);
  for (const who of [U.ownerB, U.member2]) await assert.rejects(add(who, G.m2.id), (e) => e.code === "42501");
  await add(U.trainerA, G.m2.id);

  const remove = (who) => rows(who, "delete from class_waitlist where class_id = $1 returning id", [cls.id]);
  assert.equal((await remove(U.ownerB)).length, 0);
  assert.equal((await remove(U.member1)).length, 0);
  // Nobody can write a better place for themselves, and the helper is private.
  await denied(rows(U.recepA, "insert into class_waitlist (organization_id, class_id, member_id, created_at) values ($1,$2,$3,'2020-01-01') returning id", [G.A.id, cls.id, G.m1.id]));
  await denied(rpc(U.ownerA, "promote_class_waitlist", { p_class_id: cls.id }));
  assert.equal((await remove(U.recepA)).length, 1);
});
