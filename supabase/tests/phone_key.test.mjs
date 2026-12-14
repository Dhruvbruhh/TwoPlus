/**
 * One phone number typed three ways is one person.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";
import { phoneKey } from "../../src/lib/member-import.ts";

let db, owner, org;
const add = (phone, name = "Asha") => as(db, owner, async (tx) =>
  (await tx.query("select * from create_member(p_organization_id => $1, p_first_name => $2, p_phone => $3)", [org, name, phone])).rows[0]);

before(async () => {
  db = await freshDb();
  owner = await user(db, "owner@phone.test");
  org = (await as(db, owner, (tx) => tx.query("select create_organization(p_name => 'Phone Gym') id"))).rows[0].id;
});

test("the same number typed another way is refused; the stored one is untouched", async () => {
  const first = await add("98765 43210");
  assert.equal(first.phone, "98765 43210");
  for (const p of ["9876543210", "098765 43210", "+91 98765 43210", "91-98765-43210"]) {
    await assert.rejects(add(p), /already exists/, p);
  }
});

test("different and foreign numbers are still accepted", async () => {
  await add("98765 43211", "Ravi");
  await add("+971 50 123 4567", "Omar");
  await add("+1 987 654 3210", "Jane");
});

test("converting an enquiry links the member already registered with that number", async () => {
  const member = await add("90000 12345", "Meera");
  const enq = (await admin(db, "insert into enquiries (organization_id, name, phone) values ($1,'Meera','+91 90000 12345') returning id", [org])).rows[0];
  const got = (await as(db, owner, (tx) => tx.query("select * from convert_enquiry(p_enquiry_id => $1)", [enq.id]))).rows[0];
  assert.equal(got.id, member.id);
});

test("the database and the CSV importer agree", async () => {
  for (const p of ["9876543210", "098765 43210", "+91 98765 43210", "+1 987 654 3210", "022 2345 6789", "12345678901"]) {
    const { k } = (await admin(db, "select phone_key($1) k", [p])).rows[0];
    assert.equal(k, phoneKey(p), p);
  }
});
