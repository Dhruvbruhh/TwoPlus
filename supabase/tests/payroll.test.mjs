/**
 * Payroll: salary stays private to owner and finance, entries are generated
 * idempotently, a staff member sees only their own entry, and the status flow
 * is draft -> approved -> paid. Every migration runs on an in-process Postgres.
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
const denied = (p) => assert.rejects(p);

before(async () => {
  db = await freshDb();
  for (const name of ["ownerA", "financeA", "managerA", "recepA", "trainerA", "ownerB", "staffUser"]) {
    U[name] = await user(db, `${name.toLowerCase()}@example.test`);
  }
  G.A = (await rpc(U.ownerA, "create_organization", { p_name: "Gym A" }))[0];
  G.B = (await rpc(U.ownerB, "create_organization", { p_name: "Gym B" }))[0];
  G.A.id ??= G.A.create_organization;
  G.B.id ??= G.B.create_organization;
  for (const [u, role] of [["financeA", "finance"], ["managerA", "manager"], ["recepA", "receptionist"], ["trainerA", "trainer"]]) {
    await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,$3)", [G.A.id, U[u].id, role]);
  }

  // Two active staff, one of them linked to a login, plus an inactive one.
  G.s1 = (await admin(db,
    "insert into staff (organization_id, name, phone, user_id, employment_status) values ($1,'Ravi','9000000101',$2,'active') returning *",
    [G.A.id, U.staffUser.id])).rows[0];
  G.s2 = (await admin(db,
    "insert into staff (organization_id, name, phone, employment_status) values ($1,'Meera','9000000102','active') returning *",
    [G.A.id])).rows[0];
  G.s3 = (await admin(db,
    "insert into staff (organization_id, name, phone, employment_status) values ($1,'Old Timer','9000000103','inactive') returning *",
    [G.A.id])).rows[0];
});

test("payroll: private salary, idempotent generation, own-entry read and status flow", async () => {
  // Owner sets compensation for both active staff and the inactive one.
  await rows(U.ownerA, "insert into staff_compensation (organization_id, staff_id, base_salary_minor, commission_bp) values ($1,$2,2500000,500) returning id", [G.A.id, G.s1.id]);
  await rows(U.ownerA, "insert into staff_compensation (organization_id, staff_id, base_salary_minor) values ($1,$2,1800000) returning id", [G.A.id, G.s2.id]);
  await rows(U.ownerA, "insert into staff_compensation (organization_id, staff_id, base_salary_minor) values ($1,$2,1000000) returning id", [G.A.id, G.s3.id]);

  // Generate: only the two active staff get a draft; a second run inserts 0.
  assert.equal((await rpc(U.ownerA, "generate_payroll", { p_organization_id: G.A.id, p_month: "2026-12-15" }))[0].generate_payroll, 2);
  assert.equal((await rpc(U.ownerA, "generate_payroll", { p_organization_id: G.A.id, p_month: "2026-12-01" }))[0].generate_payroll, 0);

  // Finance reads both entries; salary too.
  assert.equal((await rows(U.financeA, "select id from payroll_entries where organization_id = $1", [G.A.id])).length, 2);
  assert.equal((await rows(U.financeA, "select id from staff_compensation where organization_id = $1", [G.A.id])).length, 3);

  // Manager, receptionist and trainer see no salary and no payroll rows.
  for (const who of [U.managerA, U.recepA, U.trainerA]) {
    assert.equal((await rows(who, "select id from staff_compensation where organization_id = $1", [G.A.id])).length, 0);
    assert.equal((await rows(who, "select id from payroll_entries where organization_id = $1", [G.A.id])).length, 0);
  }

  // A linked staff login reads only its own entry.
  const own = await rows(U.staffUser, "select staff_id from payroll_entries");
  assert.equal(own.length, 1);
  assert.equal(own[0].staff_id, G.s1.id);

  // Another gym sees nothing.
  assert.equal((await rows(U.ownerB, "select id from staff_compensation where organization_id = $1", [G.A.id])).length, 0);
  assert.equal((await rows(U.ownerB, "select id from payroll_entries where organization_id = $1", [G.A.id])).length, 0);

  // draft -> approved -> paid works.
  const entries = await rows(U.ownerA, "select id, staff_id from payroll_entries where organization_id = $1", [G.A.id]);
  const entry = entries.find((e) => e.staff_id === G.s1.id);
  assert.equal(entries.length, 2);

  // The screen's writes: finance can change a salary and edit a draft, a manager cannot.
  const salary = `insert into staff_compensation (organization_id, staff_id, base_salary_minor) values ($1,$2,$3)
    on conflict (staff_id) do update set base_salary_minor = excluded.base_salary_minor returning base_salary_minor`;
  assert.equal((await rows(U.financeA, salary, [G.A.id, G.s1.id, 2600000]))[0].base_salary_minor, 2600000);
  await denied(rows(U.managerA, salary, [G.A.id, G.s1.id, 1]));
  const edit = "update payroll_entries set deductions_minor = 5000 where id = $1 and status = 'draft' returning base_minor";
  assert.equal((await rows(U.managerA, edit, [entry.id])).length, 0);
  // The draft keeps the salary it was created with.
  assert.equal((await rows(U.financeA, edit, [entry.id]))[0].base_minor, 2500000);

  await denied(rpc(U.managerA, "approve_payroll_entry", { p_entry_id: entry.id }));
  const approved = (await rpc(U.ownerA, "approve_payroll_entry", { p_entry_id: entry.id }))[0];
  assert.equal(approved.status, "approved");

  const paid = (await rpc(U.ownerA, "mark_payroll_paid", { p_entry_id: entry.id, p_paid_on: "2026-12-31" }))[0];
  assert.equal(paid.status, "paid");
  const paidOn = paid.paid_on instanceof Date ? paid.paid_on.toISOString().slice(0, 10) : paid.paid_on;
  assert.equal(paidOn, "2026-12-31");

  // paid -> approved is refused, and a draft cannot be paid.
  await denied(rpc(U.ownerA, "approve_payroll_entry", { p_entry_id: entry.id }));
  const other = entries.find((e) => e.staff_id === G.s2.id);
  await denied(rpc(U.ownerA, "mark_payroll_paid", { p_entry_id: other.id }));

  // A staff from another gym cannot approve anything in gym A.
  await denied(rpc(U.ownerB, "approve_payroll_entry", { p_entry_id: other.id }));

  // Gym B cannot write a pay row pointing at gym A's staff under its own org id.
  await denied(rows(U.ownerB, "insert into staff_compensation (organization_id, staff_id, base_salary_minor) values ($1,$2,1)", [G.B.id, G.s2.id]));
  await denied(rows(U.ownerB, "insert into payroll_entries (organization_id, staff_id, period_month) values ($1,$2,'2026-11-01')", [G.B.id, G.s1.id]));
});
