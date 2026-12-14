/**
 * Privacy inside one gym: who may relink a sign-in, who may read health data,
 * what account erasure leaves behind, and what may be uploaded.
 * Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as, admin } from "./harness.mjs";

let db;
const U = {};
const G = {};
const q = async (who, sql, params) => (await as(db, who, (tx) => tx.query(sql, params))).rows;
const raw = async (sql, params) => (await admin(db, sql, params)).rows;
const rpc = async (who, fn, args = {}) => {
  const keys = Object.keys(args);
  return q(who, `select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`, Object.values(args));
};
const safety = (who, flags, clearance = null) => rpc(who, "set_member_safety", {
  p_member_id: G.m.id, p_goal: "fat_loss", p_health_flags: flags, p_clearance_date: clearance,
});
const health = async () =>
  (await raw("select health_flags, clearance_date::text from member_health where member_id = $1", [G.m.id]))[0];

/** What the app does through the Storage API: policy-checked deletes. */
const removeFiles = (who, files) => as(db, who, async (tx) => {
  await tx.query("select set_config('storage.allow_delete_query', 'true', true)");
  let n = 0;
  for (const f of files) {
    n += (await tx.query("delete from storage.objects where bucket_id = $1 and name = $2 returning id", [f.bucket_id, f.name])).rows.length;
  }
  return n;
});
const addFile = (bucket, name) =>
  admin(db, "insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]);

before(async () => {
  db = await freshDb();
  for (const n of ["owner", "manager", "recep", "trainer", "finance", "ownerB", "member", "other", "accomplice"]) {
    U[n] = await user(db, `${n.toLowerCase()}@privacy.test`);
  }
  for (const [k, who, name] of [["org", "owner", "Gym A"], ["orgB", "ownerB", "Gym B"]]) {
    G[k] = (await rpc(U[who], "create_organization", { p_name: name }))[0].create_organization;
  }
  for (const [n, role] of [["manager", "manager"], ["recep", "receptionist"], ["trainer", "trainer"], ["finance", "finance"]]) {
    await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,$3)", [G.org, U[n].id, role]);
  }
  for (const [k, n, phone] of [["m", "member", "9000000001"], ["o", "other", "9000000002"]]) {
    G[k] = (await rpc(U.recep, "create_member", {
      p_organization_id: G.org, p_first_name: n, p_phone: phone, p_email: U[n].email,
    }))[0];
    await rpc(U[n], "claim_member_account");
  }
});

test("staff cannot point a member record at another sign-in", async () => {
  for (const who of [U.owner, U.manager, U.recep]) {
    for (const uid of [null, U.accomplice.id]) {
      await assert.rejects(
        q(who, "update members set user_id = $2 where id = $1", [G.m.id, uid]), { code: "42501" });
    }
    await assert.rejects(
      q(who, "insert into members (organization_id, first_name, last_name, phone, member_code, user_id) values ($1,'X','','9000000009','X-1',$2)",
        [G.org, U.accomplice.id]), { code: "42501" });
  }
  // Ordinary edits still work, and the link is intact.
  await q(U.recep, "update members set phone = '9000000011' where id = $1", [G.m.id]);
  const [m] = await raw("select user_id, phone from members where id = $1", [G.m.id]);
  assert.deepEqual([m.user_id, m.phone], [U.member.id, "9000000011"]);
});

test("health flags: coaches, managers and the member read them; desk and finance do not", async () => {
  await safety(U.recep, ["knee_pain"], "2026-12-01");
  const read = (who) => q(who, "select health_flags from member_health where member_id = $1", [G.m.id]);
  for (const n of ["owner", "manager", "trainer", "member"]) {
    assert.deepEqual((await read(U[n]))[0]?.health_flags, ["knee_pain"], n);
  }
  for (const n of ["recep", "finance", "other", "ownerB"]) assert.equal((await read(U[n])).length, 0, n);
  // Gone from the row every staff role can read.
  const cols = await raw(
    "select column_name from information_schema.columns where table_schema='public' and table_name='members' and column_name in ('health_flags','clearance_date')");
  assert.equal(cols.length, 0);
  await assert.rejects(
    q(U.owner, "insert into member_health (member_id, organization_id) values ($1,$2)", [G.o.id, G.org]), { code: "42501" });
});

test("a front-desk save adds health details but never erases ones it cannot see", async () => {
  await safety(U.recep, [], null);
  assert.deepEqual(await health(), { health_flags: ["knee_pain"], clearance_date: "2026-12-01" });
  await safety(U.recep, ["asthma", "knee_pain"], null);
  assert.deepEqual((await health()).health_flags.sort(), ["asthma", "knee_pain"]);
  await safety(U.manager, ["asthma"], null);
  assert.deepEqual(await health(), { health_flags: ["asthma"], clearance_date: null });
});

test("measurements and progress photo rows follow the same rule", async () => {
  await admin(db, "insert into fitness_measurements (organization_id, member_id, measured_on, weight_kg) values ($1,$2,current_date,70)", [G.org, G.m.id]);
  await admin(db, "insert into member_progress_photos (organization_id, member_id, storage_path) values ($1,$2,$3)", [G.org, G.m.id, `${G.org}/${G.m.id}/a.jpg`]);
  for (const table of ["fitness_measurements", "member_progress_photos"]) {
    for (const n of ["owner", "manager", "trainer", "member"]) assert.equal((await q(U[n], `select id from ${table}`)).length, 1, `${table} ${n}`);
    for (const n of ["recep", "finance", "other"]) assert.equal((await q(U[n], `select id from ${table}`)).length, 0, `${table} ${n}`);
  }
});

test("every bucket has a size limit and accepts images only", async () => {
  const buckets = await raw("select id, file_size_limit::int lim, allowed_mime_types types from storage.buckets");
  assert.equal(buckets.length, 3);
  for (const b of buckets) {
    assert.ok(b.lim > 0 && b.lim <= 10 * 1024 * 1024, b.id);
    assert.ok(b.types.length && b.types.every((t) => /^image\//.test(t) && !t.includes("svg")), b.id);
  }
});

test("a freed seat skips members who are archived or no longer linked", async () => {
  const [cls] = await raw("insert into classes (organization_id, name, starts_at, capacity) values ($1,'Yoga', now() + interval '1 day', 1) returning id", [G.org]);
  const gone = (await rpc(U.recep, "create_member", { p_organization_id: G.org, p_first_name: "Gone", p_phone: "9000000003" }))[0];
  await admin(db, "insert into class_bookings (organization_id, class_id, member_id) values ($1,$2,$3)", [G.org, cls.id, G.m.id]);
  await admin(db, "insert into class_waitlist (organization_id, class_id, member_id, created_at) values ($1,$2,$3, now() - interval '1 hour'), ($1,$2,$4, now())", [G.org, cls.id, gone.id, G.o.id]);
  await rpc(U.member, "cancel_class_booking", { p_class_id: cls.id });
  const booked = await raw("select member_id from class_bookings where class_id = $1 and status = 'booked'", [cls.id]);
  assert.deepEqual(booked.map((b) => b.member_id), [G.o.id]);
});

test("erasure: files first, then nothing identifying is left", async () => {
  const mine = [["member-progress", "a.jpg"], ["member-photos", "face.jpg"]];
  for (const [b, f] of mine) await addFile(b, `${G.org}/${G.m.id}/${f}`);
  await addFile("member-progress", `${G.org}/${G.o.id}/keep.jpg`);
  await admin(db, "update members set goal='fat_loss', diet_preference='veg' where id = $1", [G.m.id]);
  const [plan] = await raw("insert into membership_plans (organization_id, name, duration_days, price_minor) values ($1,'M',30,100) returning id", [G.org]);
  const ms = (await rpc(U.recep, "assign_membership", { p_organization_id: G.org, p_member_id: G.m.id, p_plan_id: plan.id, p_start_date: "2026-12-01" }))[0];
  await admin(db, "insert into membership_freezes (organization_id, membership_id, member_id, frozen_on, reason) values ($1,$2,$3,current_date,'surgery')", [G.org, ms.id, G.m.id]);
  const [cls] = await raw("insert into classes (organization_id, name, starts_at, capacity) values ($1,'Spin', now() + interval '1 day', 1) returning id", [G.org]);
  await admin(db, "insert into class_waitlist (organization_id, class_id, member_id) values ($1,$2,$3)", [G.org, cls.id, G.m.id]);
  const [enq] = await raw("insert into enquiries (organization_id, name, phone, email, notes, converted_member_id, status) values ($1,'Real Name','9000000001','member@privacy.test','bad knee',$2,'converted') returning id", [G.org, G.m.id]);
  await admin(db, "insert into enquiry_follow_ups (organization_id, enquiry_id, due_at, outcome) values ($1,$2,now(),'called Real Name')", [G.org, enq.id]);

  await assert.rejects(rpc(U.member, "delete_my_account"), { code: "55000" });
  assert.equal((await raw("select first_name from members where id = $1", [G.m.id]))[0].first_name, "member", "refusal changes nothing");

  const files = await rpc(U.member, "erasable_files");
  assert.equal(files.length, 2, "own files only");
  assert.equal(await removeFiles(U.other, files), 0, "another member cannot remove them");
  assert.equal(await removeFiles(U.member, files), 2);
  await rpc(U.member, "delete_my_account");

  for (const t of ["member_health", "membership_freezes", "class_waitlist", "member_progress_photos", "fitness_measurements"]) {
    assert.equal((await raw(`select 1 from ${t} where member_id = $1`, [G.m.id])).length, 0, t);
  }
  const [m] = await raw("select goal, diet_preference, email, user_id from members where id = $1", [G.m.id]);
  assert.deepEqual(Object.values(m), [null, null, null, null]);
  const [e] = await raw("select name, phone, email, notes, status from enquiries where id = $1", [enq.id]);
  assert.deepEqual(e, { name: "Deleted", phone: "0000000000", email: null, notes: null, status: "converted" });
  assert.equal((await raw("select 1 from enquiry_follow_ups where enquiry_id = $1", [enq.id])).length, 0);
  assert.equal((await raw("select 1 from storage.objects where name like $1", [`%${G.o.id}%`])).length, 1, "other member's photo kept");
});

test("a gym owner's own account deletion is refused before any file is listed", async () => {
  await assert.rejects(rpc(U.owner, "erasable_files"), { code: "42501" });
});

test("closing a gym needs its files removed first, and only its owner can list them", async () => {
  await addFile("workspace-media", `${G.org}/bg.jpg`);
  await addFile("member-progress", `${G.orgB}/x/b.jpg`);
  for (const n of ["manager", "ownerB", "other"]) {
    await assert.rejects(rpc(U[n], "erasable_files", { p_organization_id: G.org }), { code: "42501" });
  }
  await assert.rejects(rpc(U.owner, "delete_organization", { target: G.org }), { code: "55000" });
  const files = await rpc(U.owner, "erasable_files", { p_organization_id: G.org });
  assert.equal(files.length, 2);
  assert.equal(await removeFiles(U.ownerB, files), 0);
  assert.equal(await removeFiles(U.owner, files), 2);
  await rpc(U.owner, "delete_organization", { target: G.org });
  assert.equal((await raw("select 1 from organizations where id = $1", [G.org])).length, 0);
  assert.equal((await raw("select 1 from storage.objects")).length, 1, "gym B's file kept");
});
