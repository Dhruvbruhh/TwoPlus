/**
 * Gym chat (0043): who can read and post where, and that nobody can post as
 * someone else or into another gym. Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";

let db;
const U = {};
const G = {};
const C = {};
const call = async (who, sql, params) => (await as(db, who, (tx) => tx.query(sql, params))).rows;
const post = (who, channel, body, extra = {}) =>
  as(db, who, (tx) =>
    tx.query(
      "insert into chat_messages (channel_id, organization_id, body, author_user_id, author_name) values ($1,$2,$3,$4,$5) returning *",
      [channel, extra.org ?? G.A, body, extra.author ?? who.id, extra.name ?? "x"],
    ),
  ).then((r) => r.rows[0]);
const fails = (p, re) => assert.rejects(p, re);

before(async () => {
  db = await freshDb();
  for (const n of ["ownerA", "trainerA", "memberA", "memberB", "ownerB", "stranger"]) U[n] = await user(db, `${n.toLowerCase()}@example.test`);
  G.A = (await call(U.ownerA, "select public.create_organization(p_name => 'Gym A') id"))[0].id;
  G.B = (await call(U.ownerB, "select public.create_organization(p_name => 'Gym B') id"))[0].id;
  await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,'trainer')", [G.A, U.trainerA.id]);
  await admin(db, "insert into members (organization_id, first_name, last_name, phone, member_code, user_id) values ($1,'Asha','Rao','9000000001','A-1',$2)", [G.A, U.memberA.id]);
  await admin(db, "insert into members (organization_id, first_name, phone, member_code, user_id) values ($1,'Bina','9000000002','B-1',$2)", [G.B, U.memberB.id]);
  await call(U.ownerA, "select public.ensure_chat_channels($1)", [G.A]);
  await call(U.ownerA, "select public.ensure_chat_channels($1)", [G.A]);
  for (const r of (await admin(db, "select id, name from chat_channels where organization_id = $1", [G.A])).rows) C[r.name] = r.id;
});

test("default channels are created once", () => {
  assert.deepEqual(Object.keys(C).sort(), ["announcements", "general", "staff"]);
});

test("a member sees #general and #announcements, not #staff", async () => {
  const names = (await call(U.memberA, "select name from chat_channels order by name")).map((r) => r.name);
  assert.deepEqual(names, ["announcements", "general"]);
});

test("staff see all three channels; another gym and strangers see none", async () => {
  assert.equal((await call(U.trainerA, "select name from chat_channels")).length, 3);
  assert.equal((await call(U.memberB, "select name from chat_channels where organization_id = $1", [G.A])).length, 0);
  assert.equal((await call(U.stranger, "select name from chat_channels")).length, 0);
});

test("the server stamps the real author and gym, whatever the client sends", async () => {
  const m = await post(U.memberA, C.general, "  Anyone for squats at 7?  ", { author: U.ownerA.id, name: "Owner", org: G.B });
  assert.equal(m.author_user_id, U.memberA.id);
  assert.equal(m.author_name, "Asha Rao");
  assert.equal(m.organization_id, G.A);
  assert.equal(m.author_is_staff, false);
  assert.equal(m.body, "Anyone for squats at 7?");
});

test("only staff post in #announcements", async () => {
  await fails(post(U.memberA, C.announcements, "Gym closed tomorrow"), /row-level security/);
  const m = await post(U.trainerA, C.announcements, "Gym closed tomorrow");
  assert.equal(m.author_is_staff, true);
});

test("a member cannot read or post in #staff, or in another gym", async () => {
  await post(U.ownerA, C.staff, "Payroll on Friday");
  assert.equal((await call(U.memberA, "select * from chat_messages where channel_id = $1", [C.staff])).length, 0);
  await fails(post(U.memberA, C.staff, "hi"), /row-level security/);
  await fails(post(U.memberB, C.general, "hi"), /row-level security/);
});

test("messages cannot be edited; removal is the author's or the owner's", async () => {
  const m = await post(U.memberA, C.general, "typo");
  const edited = await call(U.memberA, "update chat_messages set body = 'changed' where id = $1 returning id", [m.id]);
  assert.equal(edited.length, 0);
  await fails(call(U.trainerA, "select public.delete_chat_message($1)", [m.id]), /Only the author/);
  await call(U.ownerA, "select public.delete_chat_message($1)", [m.id]);
  const [row] = (await admin(db, "select body, deleted_at from chat_messages where id = $1", [m.id])).rows;
  assert.equal(row.body, "[removed]");
  assert.ok(row.deleted_at);
});

test("only the owner or a manager creates channels", async () => {
  await fails(call(U.trainerA, "insert into chat_channels (organization_id, name) values ($1, 'crossfit-6am')", [G.A]), /row-level security/);
  await call(U.ownerA, "insert into chat_channels (organization_id, name) values ($1, 'crossfit-6am')", [G.A]);
  assert.ok((await call(U.memberA, "select 1 from chat_channels where name = 'crossfit-6am'")).length);
});
