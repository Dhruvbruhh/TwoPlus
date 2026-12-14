/**
 * Multi-tenant isolation: every public table that carries an organization_id is
 * probed from the outside, not hand-picked. Two synthetic gyms, one row of every
 * kind in gym A, then gym B (and anon, and a member) try to read, move or delete
 * it. Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

/**
 * A statement refused for lack of permission (SQLSTATE 42501) is as safe as one
 * that sees nothing. Any other error is a broken probe and must fail the test,
 * or a typo would score as "isolated".
 */
const attempt = async (p) => {
  try {
    return await p;
  } catch (e) {
    if (e?.code === "42501") return null;
    throw e;
  }
};

const orgTables = async () =>
  (await admin(db,
    `select table_name from information_schema.columns
      where table_schema = 'public' and column_name = 'organization_id'
      order by table_name`)).rows.map((r) => r.table_name);

/** Rows of `table` in `orgId` visible to `who`; a rejection counts as zero. */
const visible = async (who, table, orgId) => {
  const r = await attempt(as(db, who, (tx) =>
    tx.query(`select 1 from public."${table}" where organization_id = $1`, [orgId])));
  return r ? r.rows.length : 0;
};

/** Rows an update/delete actually touched; a rejection counts as zero. */
const touched = async (who, sql, params) => {
  const r = await attempt(as(db, who, (tx) => tx.query(sql, params)));
  return r ? (r.affectedRows ?? r.rowCount ?? 0) : 0;
};

const countIn = async (table, orgId) =>
  (await admin(db, `select count(*)::int n from public."${table}" where organization_id = $1`, [orgId])).rows[0].n;

before(async () => {
  db = await freshDb();
  for (const name of ["ownerA", "managerA", "recepA", "trainerA", "financeA", "ownerB", "member1"]) {
    U[name] = await user(db, `${name.toLowerCase()}@isolation.test`);
  }
  G.A = (await rpc(U.ownerA, "create_organization", { p_name: "Gym A" }))[0];
  G.B = (await rpc(U.ownerB, "create_organization", { p_name: "Gym B" }))[0];
  G.A.id ??= G.A.create_organization;
  G.B.id ??= G.B.create_organization;
  for (const [u, role] of [["managerA", "manager"], ["recepA", "receptionist"], ["trainerA", "trainer"], ["financeA", "finance"]]) {
    await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,$3)", [G.A.id, U[u].id, role]);
  }

  // --- Gym A: one row of every org-scoped kind, via the real paths ----------
  G.plan = (await rows(U.ownerA,
    "insert into membership_plans (organization_id, name, duration_days, price_minor) values ($1,'Monthly',30,300000) returning *",
    [G.A.id]))[0];
  G.m1 = (await rpc(U.recepA, "create_member", {
    p_organization_id: G.A.id, p_first_name: "Asha", p_phone: "9000000001", p_email: U.member1.email,
  }))[0];
  await rpc(U.member1, "claim_member_account", {});
  G.ms = (await rpc(U.recepA, "assign_membership", {
    p_organization_id: G.A.id, p_member_id: G.m1.id, p_plan_id: G.plan.id, p_start_date: "2026-11-01",
  }))[0];
  await rpc(U.recepA, "create_invoice", {
    p_organization_id: G.A.id, p_member_id: G.m1.id, p_total_minor: 300000, p_request_id: randomUUID(),
  });
  await rpc(U.recepA, "record_payment", {
    p_organization_id: G.A.id, p_member_id: G.m1.id, p_amount_minor: 50000,
  });

  const insertA = (table, cols, vals) =>
    admin(db, `insert into public."${table}" (organization_id, ${cols}) values ($1, ${vals}) returning *`, [G.A.id]);
  G.branch = (await insertA("branches", "name", "'Main'")).rows[0];
  await insertA("staff", "name, phone", "'Coach','9000000100'");
  await insertA("attendance", "member_id", `'${G.m1.id}'`);
  await insertA("enquiries", "name, phone, source", "'Dev','9000000101','walk_in'");
  G.cls = (await insertA("classes", "name, starts_at, capacity", "'HIIT', now() + interval '1 day', 10")).rows[0];
  await insertA("class_bookings", "class_id, member_id", `'${G.cls.id}','${G.m1.id}'`);
  await insertA("expenses", "category, amount_minor", "'Rent',100000");
  await insertA("notifications", "user_id, title", `'${U.member1.id}','Renew soon'`);
  await insertA("membership_renewals",
    "membership_id, member_id, previous_end_date, new_end_date, extended_days",
    `'${G.ms.id}','${G.m1.id}','2026-12-01','2027-01-01',31`);
  await insertA("member_internal_notes", "member_id, body", `'${G.m1.id}','note'`);
  G.wp = (await insertA("workout_plans", "name", "'Strength'")).rows[0];
  await insertA("member_workout_assignments", "member_id, plan_id", `'${G.m1.id}','${G.wp.id}'`);
  G.dp = (await insertA("diet_plans", "name", "'Cut'")).rows[0];
  await insertA("member_diet_assignments", "member_id, plan_id", `'${G.m1.id}','${G.dp.id}'`);
  await insertA("fitness_measurements", "member_id, measured_on, weight_kg", `'${G.m1.id}', current_date, 72.5`);
  await insertA("member_progress_photos", "member_id, storage_path", `'${G.m1.id}','${G.A.id}/${G.m1.id}/p1.jpg'`);
  await insertA("activity_log", "action", "'isolation.seed'");
  await insertA("workout_sessions", "member_id, performed_on", `'${G.m1.id}', current_date`);

  // --- Gym B: at least one real member --------------------------------------
  G.mB = (await rpc(U.ownerB, "create_member", {
    p_organization_id: G.B.id, p_first_name: "Chen", p_phone: "9000000003",
  }))[0];

  assert.ok(G.m1?.id && G.mB?.id, "fixtures created");
  assert.ok((await rows(U.financeA, "select id from payments where organization_id = $1", [G.A.id])).length > 0);
});

test("every org-scoped table hides org A from org B", async (t) => {
  const tables = await orgTables();
  assert.ok(tables.length >= 15, `only ${tables.length} org-scoped tables found`);
  const vacuous = [];

  for (const table of tables) {
    const aCount = await countIn(table, G.A.id);
    if (aCount === 0) {
      vacuous.push(table);
      continue;
    }
    assert.equal(await visible(U.ownerB, table, G.A.id), 0, `${table}: org B read org A rows`);
    assert.equal(
      await touched(U.ownerB, `update public."${table}" set organization_id = organization_id where organization_id = $1`, [G.A.id]),
      0, `${table}: org B updated org A rows`);
    assert.equal(
      await touched(U.ownerB, `delete from public."${table}" where organization_id = $1`, [G.A.id]),
      0, `${table}: org B deleted org A rows`);
    assert.equal(await countIn(table, G.A.id), aCount, `${table}: org A rows changed`);
  }

  t.diagnostic(`vacuous (no org A rows to hide): ${vacuous.join(", ") || "none"}`);
  assert.ok(tables.length - vacuous.length >= 15, `only ${tables.length - vacuous.length} tables had org A rows`);
});

test("anonymous sees no org A rows in any org-scoped table", async () => {
  for (const table of await orgTables()) {
    assert.equal(await visible(null, table, G.A.id), 0, `${table}: anon read org A rows`);
  }
});

test("role scoping inside org A: trainer sees no money, finance does", async () => {
  for (const table of ["payments", "invoices", "expenses"]) {
    assert.ok(await countIn(table, G.A.id) > 0, `${table} seeded for org A`);
    assert.equal((await rows(U.trainerA, `select id from public."${table}" where organization_id = $1`, [G.A.id])).length, 0,
      `${table}: trainer saw org A money`);
  }
  assert.ok((await rows(U.financeA, "select id from payments where organization_id = $1", [G.A.id])).length > 0);
});

test("owner B cannot register a member inside org A", async () => {
  await denied(rpc(U.ownerB, "create_member", {
    p_organization_id: G.A.id, p_first_name: "Intruder", p_phone: "9000000200",
  }));
});

test("a member of org A cannot read org B members", async () => {
  assert.equal((await rows(U.member1, "select id from members where organization_id = $1", [G.B.id])).length, 0);
});

test("staff cannot read another gym's member by pointing an enquiry at them", async () => {
  const victim = (await rpc(U.ownerB, "create_member", {
    p_organization_id: G.B.id, p_first_name: "Victim", p_phone: "9000000771",
  }))[0];
  const enquiry = (await rows(U.recepA,
    "insert into enquiries (organization_id, name, phone) values ($1,'Bait','9000000772') returning *",
    [G.A.id]))[0];
  await assert.rejects(
    rows(U.recepA, "update enquiries set status = 'converted', converted_member_id = $1 where id = $2",
      [victim.id, enquiry.id]),
    { code: "23503" },
  );
  const converted = (await rpc(U.recepA, "convert_enquiry", { p_enquiry_id: enquiry.id }))[0];
  assert.equal(converted.organization_id, G.A.id);

  // The gym's own link still clears when the member row goes.
  await admin(db, "delete from members where id = $1", [converted.id]);
  const after = (await admin(db, "select converted_member_id from enquiries where id = $1", [enquiry.id])).rows[0];
  assert.equal(after.converted_member_id, null);
});

test("staff cannot record or move a payment onto another gym's invoice", async () => {
  const member = (await rpc(U.ownerB, "create_member", {
    p_organization_id: G.B.id, p_first_name: "Payer", p_phone: "9000000773",
  }))[0];
  const invoice = (await rpc(U.ownerB, "create_invoice", {
    p_organization_id: G.B.id, p_member_id: member.id, p_total_minor: 400000, p_request_id: randomUUID(),
  }))[0];
  const insert = `insert into payments (organization_id, member_id, invoice_id, amount_minor, method, status)
                  values ($1,$2,$3,400000,'cash','paid') returning *`;
  await assert.rejects(rows(U.recepA, insert, [G.A.id, G.m1.id, invoice.id]), { code: "23503" });

  const own = (await rows(U.recepA, insert, [G.A.id, G.m1.id, null]))[0];
  await assert.rejects(
    rows(U.financeA, "update payments set invoice_id = $1 where id = $2", [invoice.id, own.id]),
    { code: "23503" },
  );

  // A gym's own payment survives its invoice being removed.
  const paid = (await rows(U.ownerB, insert, [G.B.id, member.id, invoice.id]))[0];
  await admin(db, "delete from invoices where id = $1", [invoice.id]);
  const after = (await admin(db, "select organization_id, invoice_id from payments where id = $1", [paid.id])).rows[0];
  assert.deepEqual(after, { organization_id: G.B.id, invoice_id: null });
});

test("payments -> invoices stays a single relationship, so API embeds are not ambiguous", async () => {
  const { n } = (await admin(db,
    `select count(*)::int n from pg_constraint
      where contype = 'f' and conrelid = 'payments'::regclass and confrelid = 'invoices'::regclass`)).rows[0];
  assert.equal(n, 1);
});

test("deleting a gym still removes its linked enquiries, invoices and payments", async () => {
  const owner = await user(db, "ownerc@isolation.test");
  const gym = (await rpc(owner, "create_organization", { p_name: "Gym C" }))[0];
  const orgId = gym.id ?? gym.create_organization;
  const enquiry = (await rows(owner,
    "insert into enquiries (organization_id, name, phone) values ($1,'Lead','9000000781') returning *", [orgId]))[0];
  const member = (await rpc(owner, "convert_enquiry", { p_enquiry_id: enquiry.id }))[0];
  const invoice = (await rpc(owner, "create_invoice", {
    p_organization_id: orgId, p_member_id: member.id, p_total_minor: 100, p_request_id: randomUUID(),
  }))[0];
  await rpc(owner, "record_payment", {
    p_organization_id: orgId, p_member_id: member.id, p_amount_minor: 100, p_invoice_id: invoice.id,
  });
  await admin(db, "delete from organizations where id = $1", [orgId]);
  for (const table of ["enquiries", "members", "invoices", "payments"]) {
    assert.equal(await countIn(table, orgId), 0, table);
  }
});

test("staff cannot take seats in another gym's class or book another gym's member", async () => {
  const addClass = (who, orgId) => rows(who,
    "insert into classes (organization_id, name, starts_at, capacity) values ($1,'Spin', now() + interval '2 days', 1) returning *",
    [orgId]);
  const classA = (await addClass(U.ownerA, G.A.id))[0];
  const classB = (await addClass(U.ownerB, G.B.id))[0];
  const memberB = (await rpc(U.ownerB, "create_member", {
    p_organization_id: G.B.id, p_first_name: "Rider", p_phone: "9000000791",
  }))[0];
  const book = "insert into class_bookings (organization_id, class_id, member_id) values ($1,$2,$3) returning *";

  await assert.rejects(rows(U.recepA, book, [G.A.id, classB.id, G.m1.id]), { code: "23503" });
  await assert.rejects(rows(U.recepA, book, [G.A.id, classA.id, memberB.id]), { code: "23503" });

  const own = (await rows(U.recepA, book, [G.A.id, classA.id, G.m1.id]))[0];
  await assert.rejects(
    rows(U.recepA, "update class_bookings set class_id = $1 where id = $2", [classB.id, own.id]),
    { code: "23503" },
  );

  // Removing a class still removes its bookings.
  await admin(db, "delete from classes where id = $1", [classA.id]);
  const left = await admin(db, "select 1 from class_bookings where id = $1", [own.id]);
  assert.equal(left.rows.length, 0);
});

test("nobody can write activity log entries directly; real actions still log", async () => {
  for (const who of [U.ownerB, U.member1, U.recepA, null]) {
    await assert.rejects(
      rpc(who, "log_activity", { p_org: G.A.id, p_member: null, p_action: "forged" }),
      { code: "42501" },
    );
  }
  const member = (await rpc(U.recepA, "create_member", {
    p_organization_id: G.A.id, p_first_name: "Logged", p_phone: "9000000792",
  }))[0];
  const log = (await admin(db, "select actor_id from activity_log where member_id = $1", [member.id])).rows;
  assert.deepEqual(log, [{ actor_id: U.recepA.id }]);
});

test("class_bookings keeps one relationship each to classes and members", async () => {
  const found = (await admin(db,
    `select confrelid::regclass::text ref, count(*)::int n from pg_constraint
      where contype = 'f' and conrelid = 'class_bookings'::regclass
        and confrelid in ('classes'::regclass, 'members'::regclass)
      group by 1 order by 1`)).rows;
  assert.deepEqual(found, [{ ref: "classes", n: 1 }, { ref: "members", n: 1 }]);
});
