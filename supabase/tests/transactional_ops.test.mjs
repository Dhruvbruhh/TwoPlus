/**
 * 0022 transactional operations: replay safety, atomic rollback and the
 * per-gym invoice counter. Each test proves a write cannot half-succeed or
 * run twice when the client retries.
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { freshDb, user, as, admin } from "./harness.mjs";

let db, owner, recep, org, plan, member;
const rows = async (who, sql, params) => (await as(db, who, (tx) => tx.query(sql, params))).rows;
const rpc = async (who, fn, args) => {
  const keys = Object.keys(args);
  const sql = `select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
  return (await as(db, who, (tx) => tx.query(sql, Object.values(args)))).rows;
};

before(async () => {
  db = await freshDb();
  owner = await user(db, "owner@example.test");
  recep = await user(db, "recep@example.test");
  org = (await rpc(owner, "create_organization", { p_name: "Ops Gym" }))[0].create_organization;
  await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,'receptionist')", [org, recep.id]);
  plan = (await rows(owner,
    "insert into membership_plans (organization_id, name, duration_days, price_minor) values ($1,'Monthly',30,300000) returning *",
    [org]))[0];
  member = (await rpc(recep, "create_member", {
    p_organization_id: org,
    p_first_name: "Asha",
    p_phone: "9000000001",
    p_email: "asha@example.test",
  }))[0];
});

test("renewal: one request writes one end date and one history row", async () => {
  const ms = (await rpc(recep, "assign_membership", {
    p_organization_id: org,
    p_member_id: member.id,
    p_plan_id: plan.id,
    p_start_date: "2026-11-01",
  }))[0];
  const req = randomUUID();
  const args = {
    p_organization_id: org,
    p_membership_id: ms.id,
    p_new_end_date: "2027-01-01",
    p_amount_minor: 300000,
    p_note: "renew",
    p_request_id: req,
  };
  await rpc(recep, "renew_membership", args);
  await rpc(recep, "renew_membership", args); // replay
  const history = await rows(owner, "select new_end_date::text, amount_minor from membership_renewals where membership_id = $1", [ms.id]);
  assert.deepEqual(history, [{ new_end_date: "2027-01-01", amount_minor: 300000 }]);
  const end = (await rows(owner, "select end_date::text e from member_memberships where id = $1", [ms.id]))[0].e;
  assert.equal(end, "2027-01-01");

  // The same operation id with a different result is refused, and the stored
  // renewal is untouched.
  await assert.rejects(
    rpc(recep, "renew_membership", { ...args, p_new_end_date: "2027-02-01" }),
    /different renewal/,
  );
  assert.equal((await rows(owner, "select id from membership_renewals where membership_id = $1", [ms.id])).length, 1);
  assert.equal((await rows(owner, "select end_date::text e from member_memberships where id = $1", [ms.id]))[0].e, "2027-01-01");

  // Invalid terms are rejected before the date or history is written.
  await assert.rejects(
    rpc(recep, "renew_membership", {
      p_organization_id: org,
      p_membership_id: ms.id,
      p_new_end_date: "2020-01-01",
      p_request_id: randomUUID(),
    }),
    /after the current one/,
  );
  assert.equal((await rows(owner, "select end_date::text e from member_memberships where id = $1", [ms.id]))[0].e, "2027-01-01");
  assert.equal((await rows(owner, "select id from membership_renewals where membership_id = $1", [ms.id])).length, 1);
});

test("invoice: replay returns the first number, the counter advances once", async () => {
  const req = randomUUID();
  const args = {
    p_organization_id: org,
    p_member_id: member.id,
    p_total_minor: 300000,
    p_request_id: req,
  };
  const first = (await rpc(recep, "create_invoice", args))[0];
  const again = (await rpc(recep, "create_invoice", args))[0];
  assert.equal(again.id, first.id);
  assert.equal(again.invoice_number, first.invoice_number);
  assert.equal((await rows(owner, "select id from invoices where organization_id = $1", [org])).length, 1);

  await assert.rejects(
    rpc(recep, "create_invoice", { ...args, p_total_minor: 200000 }),
    /different invoice/,
  );

  const second = (await rpc(recep, "create_invoice", {
    p_organization_id: org,
    p_member_id: member.id,
    p_total_minor: 1000,
  }))[0];
  assert.equal(Number(second.invoice_number.slice(-4)), Number(first.invoice_number.slice(-4)) + 1);
  // The counter table is intentionally RLS-protected with no policies; only
  // create_invoice may read it, so assert as the database owner.
  const counter = (await admin(db,
    "select last_number from org_invoice_counters where organization_id = $1 and year = extract(year from current_date)::int",
    [org])).rows[0];
  assert.equal(counter.last_number, Number(first.invoice_number.slice(-4)) + 1);
});

test("conversion: a failed plan assignment rolls the member and enquiry back", async () => {
  const phone = "9444444444";
  const enq = (await rows(recep,
    "insert into enquiries (organization_id, name, phone, source) values ($1,'Dev Rao',$2,'walk_in') returning *",
    [org, phone]))[0];
  await assert.rejects(
    rpc(recep, "convert_enquiry", {
      p_enquiry_id: enq.id,
      p_plan_id: randomUUID(),
      p_request_id: randomUUID(),
    }),
    /plan does not exist/,
  );
  assert.equal((await rows(owner, "select id from members where phone = $1", [phone])).length, 0);
  const afterFailure = (await rows(owner, "select status, converted_member_id, client_request_id from enquiries where id = $1", [enq.id]))[0];
  assert.deepEqual(afterFailure, { status: "new", converted_member_id: null, client_request_id: null });
});

test("conversion: retry returns one member and one linked enquiry", async () => {
  const phone = "9555555555";
  const enq = (await rows(recep,
    "insert into enquiries (organization_id, name, phone) values ($1,'Esha K',$2) returning *",
    [org, phone]))[0];
  const req = randomUUID();
  const args = {
    p_enquiry_id: enq.id,
    p_plan_id: plan.id,
    p_start_date: "2026-11-01",
    p_end_date: "2026-12-15",
    p_request_id: req,
  };
  const one = (await rpc(recep, "convert_enquiry", args))[0];
  const two = (await rpc(recep, "convert_enquiry", args))[0];
  assert.equal(two.id, one.id);
  assert.equal((await rows(owner, "select id from members where phone = $1", [phone])).length, 1);
  const link = (await rows(owner,
    "select status, converted_member_id, client_request_id from enquiries where id = $1",
    [enq.id]))[0];
  assert.deepEqual(link, { status: "converted", converted_member_id: one.id, client_request_id: req });
  assert.equal((await rows(owner,
    "select end_date::text e from member_memberships where member_id = $1",
    [one.id]))[0].e, "2026-12-15");

  // A different enquiry cannot reuse the same operation id.
  const other = (await rows(recep,
    "insert into enquiries (organization_id, name, phone) values ($1,'Other',$2) returning id",
    [org, "9666666666"]))[0];
  await assert.rejects(
    rpc(recep, "convert_enquiry", { p_enquiry_id: other.id, p_request_id: req }),
    /different enquiry/,
  );
});

test("roles: receptionist cannot void an invoice or change an access role", async () => {
  const inv = (await rpc(recep, "create_invoice", {
    p_organization_id: org,
    p_member_id: member.id,
    p_total_minor: 50000,
  }))[0];
  assert.equal((await rows(recep,
    "update invoices set status = 'void' where id = $1 returning id",
    [inv.id])).length, 0);
  assert.equal((await rows(owner,
    "update invoices set status = 'void' where id = $1 returning id",
    [inv.id])).length, 1);

  assert.equal((await rows(recep,
    "update organization_members set role = 'manager' where organization_id = $1 and user_id = $2 returning user_id",
    [org, recep.id])).length, 0);
  assert.equal((await rows(owner,
    "update organization_members set role = 'manager' where organization_id = $1 and user_id = $2 returning user_id",
    [org, recep.id])).length, 1);
});
