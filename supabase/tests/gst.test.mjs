/**
 * GST invoicing, database layer: a tax-inclusive total is split into
 * taxable + CGST/SGST or IGST, and the guards around it hold. Run:
 * npm run test:db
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

const invoice = async (who, orgId, memberId, totalMinor) =>
  (await rpc(who, "create_invoice", { p_organization_id: orgId, p_member_id: memberId, p_total_minor: totalMinor }))[0];

const gst = (who, inv, rate, extra = {}) =>
  rpc(who, "apply_invoice_gst", { p_invoice_id: inv.id, p_tax_rate_bp: rate, ...extra });

before(async () => {
  db = await freshDb();
  for (const name of ["ownerA", "trainerA", "ownerB", "memberA", "memberB"]) {
    U[name] = await user(db, `${name.toLowerCase()}@example.test`);
  }
  G.A = (await rpc(U.ownerA, "create_organization", { p_name: "Gym A" }))[0];
  G.B = (await rpc(U.ownerB, "create_organization", { p_name: "Gym B" }))[0];
  G.A.id ??= G.A.create_organization;
  G.B.id ??= G.B.create_organization;
  await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,'trainer')", [G.A.id, U.trainerA.id]);
  await admin(db, "update organizations set gstin = $2, state_code = $3 where id = $1", [G.A.id, "27AAPFU0939F1ZV", "27"]);

  G.mA = (await rpc(U.ownerA, "create_member", { p_organization_id: G.A.id, p_first_name: "Asha", p_phone: "9000000001", p_email: U.memberA.email }))[0];
  G.mB = (await rpc(U.ownerB, "create_member", { p_organization_id: G.B.id, p_first_name: "Chen", p_phone: "9000000002", p_email: U.memberB.email }))[0];
});

test("GST 1: 18% intra-state splits 1180.00 into 1000.00 + 90.00 + 90.00, total unchanged", async () => {
  const inv = await invoice(U.ownerA, G.A.id, G.mA.id, 118000);
  const r = (await gst(U.ownerA, inv, 1800))[0];
  assert.equal(r.taxable_minor, 100000);
  assert.equal(r.cgst_minor, 9000);
  assert.equal(r.sgst_minor, 9000);
  assert.equal(r.igst_minor, 0);
  assert.equal(r.total_minor, 118000);
});

test("GST 2: 18% inter-state charges the whole tax as IGST", async () => {
  const inv = await invoice(U.ownerA, G.A.id, G.mA.id, 118000);
  const r = (await gst(U.ownerA, inv, 1800, { p_place_of_supply: "29" }))[0];
  assert.equal(r.igst_minor, 18000);
  assert.equal(r.cgst_minor, 0);
  assert.equal(r.sgst_minor, 0);
  assert.equal(r.taxable_minor, 100000);
});

test("GST 3: an odd total still adds up to the paisa", async () => {
  const inv = await invoice(U.ownerA, G.A.id, G.mA.id, 99999);
  const r = (await gst(U.ownerA, inv, 1800))[0];
  assert.equal(r.taxable_minor + r.cgst_minor + r.sgst_minor, 99999);
  assert.equal(r.igst_minor, 0);
});

test("GST 4: no GSTIN means no GST; a zero rate is still allowed", async () => {
  const inv = await invoice(U.ownerB, G.B.id, G.mB.id, 118000);
  await denied(gst(U.ownerB, inv, 1800));
  const r = (await gst(U.ownerB, inv, 0))[0];
  assert.equal(r.tax_rate_bp, 0);
  assert.equal(r.taxable_minor, 118000);
  assert.equal(r.cgst_minor + r.sgst_minor + r.igst_minor, 0);
});

test("GST 5: a rate outside the GST slabs is refused", async () => {
  const inv = await invoice(U.ownerA, G.A.id, G.mA.id, 118000);
  await denied(gst(U.ownerA, inv, 1300));
});

test("GST 6: trainer and another gym's owner cannot apply GST", async () => {
  const inv = await invoice(U.ownerA, G.A.id, G.mA.id, 118000);
  await assert.rejects(gst(U.trainerA, inv, 1800), (e) => e.code === "42501" || /permission/i.test(e.message));
  await assert.rejects(gst(U.ownerB, inv, 1800), (e) => e.code === "42501" || /permission/i.test(e.message));
});

test("GST 7: a malformed GSTIN is rejected by the table constraint", async () => {
  await denied(admin(db, "update organizations set gstin = 'BADGSTIN' where id = $1", [G.A.id]));
  assert.equal((await rows(U.ownerA, "select gstin from organizations where id = $1", [G.A.id]))[0].gstin, "27AAPFU0939F1ZV");
});

test("GST 8: only the owner can set the gym's GSTIN", async () => {
  const set = (who, gstin) =>
    rows(who, "update organizations set gstin = $2, state_code = $3, legal_name = 'Gym B Pvt Ltd' where id = $1 returning id", [G.B.id, gstin, gstin.slice(0, 2)]);
  const manager = await user(db, "managerb@example.test");
  await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,'manager')", [G.B.id, manager.id]);
  assert.equal((await set(manager, "27AAPFU0939F1ZV")).length, 0);
  assert.equal((await set(U.ownerA, "27AAPFU0939F1ZV")).length, 0);
  assert.equal((await set(U.ownerB, "27AAPFU0939F1ZV")).length, 1);
});

test("GST 9: the screen's call (5%, the gym's own state) gives CGST and SGST; a receptionist cannot make it", async () => {
  const desk = await user(db, "deska@example.test");
  await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,'receptionist')", [G.A.id, desk.id]);
  const inv = await invoice(desk, G.A.id, G.mA.id, 105000);
  const args = { p_place_of_supply: "27", p_customer_gstin: null, p_sac_code: "999723" };
  await assert.rejects(gst(desk, inv, 500, args), (e) => e.code === "42501");
  const r = (await gst(U.ownerA, inv, 500, args))[0];
  assert.deepEqual(
    [r.taxable_minor, r.cgst_minor, r.sgst_minor, r.igst_minor, r.place_of_supply, r.sac_code],
    [100000, 2500, 2500, 0, "27", "999723"],
  );
});
