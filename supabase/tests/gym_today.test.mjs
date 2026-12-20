/**
 * "Today" follows the gym's timezone, not the server's.
 *
 * The clock cannot be mocked, so the server runs at UTC-12 and the gym at
 * UTC+14: the gym is then always at least one calendar day ahead.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";

let db, owner, org, plan, member, gymDay;
const behind = (fn) => as(db, owner, async (tx) => {
  await tx.exec("set local timezone = 'Etc/GMT+12'");
  return fn(tx);
});
const one = async (tx, sql, params) => (await tx.query(sql, params)).rows[0];

before(async () => {
  db = await freshDb();
  owner = await user(db, "owner@dates.test");
  org = (await as(db, owner, (tx) => one(tx,
    "select create_organization(p_name => 'Early Gym', p_timezone => 'Pacific/Kiritimati') id"))).id;
  plan = (await one(db, "insert into membership_plans (organization_id, name, duration_days, price_minor) values ($1,'Monthly',30,100000) returning id", [org])).id;
  gymDay = (await one(db, "select (now() at time zone 'Pacific/Kiritimati')::date::text d")).d;
});

test("the server's date really is behind the gym's", async () => {
  const { d } = await behind((tx) => one(tx, "select current_date::text d"));
  assert.ok(d < gymDay);
});

test("a member can join on the gym's today, and not on its tomorrow", async () => {
  member = await behind((tx) => one(tx,
    "select id, joined_on::text from create_member(p_organization_id => $1, p_first_name => 'Asha', p_phone => '9000000001', p_joined_on => $2)", [org, gymDay]));
  assert.equal(member.joined_on, gymDay);
  await assert.rejects(behind((tx) => tx.query(
    "select create_member(p_organization_id => $1, p_first_name => 'Late', p_phone => '9000000002', p_joined_on => $2::date + 1)", [org, gymDay])));
});

test("omitted dates become the gym's today", async () => {
  const joined = await behind((tx) => one(tx,
    "select joined_on::text d from create_member(p_organization_id => $1, p_first_name => 'Ravi', p_phone => '9000000003')", [org]));
  const paid = await behind((tx) => one(tx,
    "select paid_on::text d from record_payment(p_organization_id => $1, p_member_id => $2, p_amount_minor => 100, p_method => 'cash', p_status => 'paid')", [org, member.id]));
  const started = await behind((tx) => one(tx,
    "select start_date::text d from assign_membership(p_organization_id => $1, p_member_id => $2, p_plan_id => $3)", [org, member.id, plan]));
  const issued = await behind((tx) => one(tx,
    "select issued_on::text d from create_invoice(p_organization_id => $1, p_member_id => $2, p_total_minor => 100)", [org, member.id]));
  assert.deepEqual([joined.d, paid.d, started.d, issued.d], Array(4).fill(gymDay));
});

test("a measurement may be one day ahead of the server, not two", async () => {
  const add = (days) => as(db, owner, (tx) => tx.query(
    "insert into fitness_measurements (organization_id, member_id, measured_on, weight_kg) values ($1,$2,current_date + $3::int,70)", [org, member.id, days]));
  await add(1);
  await assert.rejects(add(2), { code: "23514" });
});

test("no gym-facing function still asks the server for today", async () => {
  const { rows } = await admin(db, `select proname from pg_proc where pronamespace = 'public'::regnamespace
    and prosrc ilike '%current_date%' and proname not like 'admin\\_%' order by 1`);
  // member_is_minor: a few hours either side of an 18th birthday does not matter.
  assert.deepEqual(rows.map((r) => r.proname), ["member_is_minor"]);
});
