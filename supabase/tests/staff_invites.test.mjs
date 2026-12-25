/**
 * Staff invites: who can send one, who can use one, and what stops it.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";

let db, org, orgB;
const U = {};
const q = async (who, sql, params) => (await as(db, who, (tx) => tx.query(sql, params))).rows;
const raw = async (sql, params) => (await admin(db, sql, params)).rows;
const newStaff = async (name, o = org) =>
  (await raw("insert into staff (organization_id, name, phone) values ($1,$2,'9') returning id", [o, name]))[0].id;
const invite = async (who, staff, email, role = "trainer", o = org) =>
  (await q(who, "select create_staff_invite($1,$2,$3,$4) id", [o, staff, email, role]))[0].id;
const accept = (who, id) => q(who, "select accept_staff_invite($1)", [id]);
const revoke = (who, id) => q(who, "select revoke_staff_invite($1)", [id]);
const mine = (who) => q(who, "select * from my_staff_invites()");
const roleOf = async (who) => (await raw("select organization_id, role from organization_members where user_id = $1", [who.id]));
let n = 0;
const person = () => user(db, `person${++n}@invite.test`);

before(async () => {
  db = await freshDb();
  for (const k of ["owner", "manager", "trainer", "recep", "ownerB"]) U[k] = await user(db, `${k.toLowerCase()}@invite.test`);
  org = (await q(U.owner, "select create_organization(p_name => 'Gym A') id"))[0].id;
  orgB = (await q(U.ownerB, "select create_organization(p_name => 'Gym B') id"))[0].id;
  for (const [k, role] of [["manager", "manager"], ["trainer", "trainer"], ["recep", "receptionist"]]) {
    await raw("insert into organization_members (organization_id, user_id, role) values ($1,$2,$3)", [org, U[k].id, role]);
  }
});

test("an invited coach joins with the invited role and their staff record", async () => {
  const coach = await person();
  const staff = await newStaff("Coach");
  const id = await invite(U.owner, staff, ` ${coach.email.toUpperCase()} `);
  const [seen] = await mine(coach);
  assert.equal(seen.gym_name, "Gym A");
  assert.equal(seen.role, "trainer");
  await accept(coach, id);
  assert.deepEqual(await roleOf(coach), [{ organization_id: org, role: "trainer" }]);
  assert.equal((await raw("select user_id from staff where id = $1", [staff]))[0].user_id, coach.id);
  assert.deepEqual(await mine(coach), []);
  await assert.rejects(accept(coach, id), /no longer valid/); // used
});

test("the wrong, unconfirmed or signed-out person cannot use an invite", async () => {
  const [coach, stranger] = [await person(), await person()];
  const id = await invite(U.owner, await newStaff("C2"), coach.email);
  assert.deepEqual(await mine(stranger), []);
  await assert.rejects(accept(stranger, id), /no longer valid/);
  await assert.rejects(accept(null, id), { code: "42501" });
  await raw("update auth.users set email_confirmed_at = null where id = $1", [coach.id]);
  assert.deepEqual(await mine(coach), []);
  await assert.rejects(accept(coach, id), /confirm your email/i);
  assert.deepEqual([...(await roleOf(coach)), ...(await roleOf(stranger))], []);
});

test("expired, revoked and replaced invites fail", async () => {
  const [a, b, c] = [await person(), await person(), await person()];
  const expired = await invite(U.owner, await newStaff("C3"), a.email);
  await raw("update staff_invites set expires_at = now() - interval '1 second' where id = $1", [expired]);
  await assert.rejects(accept(a, expired), /no longer valid/);

  const revoked = await invite(U.owner, await newStaff("C4"), b.email);
  await revoke(U.manager, revoked);
  await assert.rejects(accept(b, revoked), /no longer valid/);

  const staff = await newStaff("C5");
  const old = await invite(U.owner, staff, b.email);
  const fresh = await invite(U.owner, staff, c.email, "finance");
  await assert.rejects(accept(b, old), /no longer valid/);
  await accept(c, fresh);
  assert.equal((await roleOf(c))[0].role, "finance");
});

test("nobody can invite upward, sideways into another gym, or without the role", async () => {
  const staff = await newStaff("C6");
  for (const who of [U.trainer, U.recep, U.ownerB]) {
    await assert.rejects(invite(who, staff, "x@invite.test"), { code: "42501" });
  }
  await assert.rejects(invite(null, staff, "x@invite.test"), { code: "42501" });
  await assert.rejects(invite(U.manager, staff, "x@invite.test", "manager"), { code: "42501" });
  await assert.rejects(invite(U.owner, staff, "x@invite.test", "owner"), { code: "22023" });
  // Gym B's owner pointing at Gym A's staff record.
  await assert.rejects(invite(U.ownerB, staff, "x@invite.test", "trainer", orgB), { code: "22023" });
  await assert.rejects(q(U.owner,
    "insert into staff_invites (organization_id, staff_id, email, role) values ($1,$2,'x@invite.test','manager')", [org, staff]), { code: "42501" });
});

test("a manager cannot cancel or replace the owner's manager invite", async () => {
  const staff = await newStaff("C7");
  const id = await invite(U.owner, staff, "boss@invite.test", "manager");
  await assert.rejects(revoke(U.manager, id), { code: "42501" });
  await assert.rejects(invite(U.manager, staff, "boss@invite.test", "trainer"), { code: "42501" });
  await assert.rejects(revoke(U.ownerB, id), { code: "42501" });
});

test("only owners and managers of that gym can list invites", async () => {
  const count = async (who) => (await q(who, "select id from staff_invites")).length;
  assert.ok(await count(U.owner) > 0);
  assert.ok(await count(U.manager) > 0);
  for (const who of [U.trainer, U.recep, U.ownerB]) assert.equal(await count(who), 0);
});

test("someone who already runs a gym is refused, and keeps it", async () => {
  const id = await invite(U.owner, await newStaff("C8"), U.ownerB.email);
  await assert.rejects(accept(U.ownerB, id), /already belongs/);
  assert.deepEqual(await roleOf(U.ownerB), [{ organization_id: orgB, role: "owner" }]);
});

test("removing access frees the staff record and cancels that person's invites", async () => {
  const [mgr, coach] = [await person(), await person()];
  const staff = await newStaff("M");
  await accept(mgr, await invite(U.owner, staff, mgr.email, "manager"));
  const pending = await invite(mgr, await newStaff("C9"), coach.email);
  assert.equal((await q(U.manager, "delete from organization_members where user_id = $1 returning role", [mgr.id])).length, 0);
  assert.equal((await q(U.owner, "delete from organization_members where user_id = $1 returning role", [mgr.id])).length, 1);
  assert.equal((await raw("select user_id from staff where id = $1", [staff]))[0].user_id, null);
  await assert.rejects(accept(coach, pending), /no longer valid/);
  assert.equal((await q(mgr, "select id from members")).length, 0);
  await accept(mgr, await invite(U.owner, staff, mgr.email, "trainer")); // can be re-invited
});

test("a gym with invites can still be deleted", async () => {
  await raw("delete from organizations where id = $1", [org]);
  assert.equal((await raw("select id from staff_invites where organization_id = $1", [org])).length, 0);
});
