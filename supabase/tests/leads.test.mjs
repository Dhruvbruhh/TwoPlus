/**
 * Lead pipeline: follow-ups, trials, lost reasons, funnel counts and the role
 * boundaries around them. Every migration runs on an in-process Postgres.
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
  for (const name of ["ownerA", "recepA", "trainerA", "financeA", "ownerB"]) {
    U[name] = await user(db, `${name.toLowerCase()}@example.test`);
  }
  G.A = (await rpc(U.ownerA, "create_organization", { p_name: "Gym A" }))[0];
  G.B = (await rpc(U.ownerB, "create_organization", { p_name: "Gym B" }))[0];
  G.A.id ??= G.A.create_organization;
  G.B.id ??= G.B.create_organization;
  for (const [u, role] of [["recepA", "receptionist"], ["trainerA", "trainer"], ["financeA", "finance"]]) {
    await admin(db, "insert into organization_members (organization_id, user_id, role) values ($1,$2,$3)", [G.A.id, U[u].id, role]);
  }
});

test("leads: follow-ups, trials, lost reasons, funnel and role boundaries", async () => {
  const addEnquiry = (source, status) =>
    rows(U.recepA,
      "insert into enquiries (organization_id, name, phone, source, status) values ($1,$2,$3,$4,$5) returning *",
      [G.A.id, `Lead ${source}`, `9${Math.floor(Math.random() * 1e9)}`, source, status]);

  // Old source/status values must still insert after the checks are widened.
  const e1 = (await addEnquiry("instagram", "new"))[0];
  const e2 = (await addEnquiry("facebook", "contacted"))[0];
  const e3 = (await addEnquiry("walk_in", "new"))[0];
  const e4 = (await addEnquiry("social", "converted"))[0];
  const e5 = (await addEnquiry("referral", "contacted"))[0];
  assert.ok(e1.id && e2.id && e3.id && e4.id && e5.id);

  // Reception schedules a follow-up: status moves new -> follow_up.
  const due = "2026-12-20T10:00:00Z";
  const fu = (await rpc(U.recepA, "schedule_follow_up", { p_enquiry_id: e1.id, p_due_at: due }))[0];
  assert.equal(fu.enquiry_id, e1.id);
  assert.equal((await rows(U.recepA, "select status, follow_up_date::text d from enquiries where id = $1", [e1.id]))[0].status, "follow_up");

  // Completing it records the outcome and the time.
  const done = (await rpc(U.recepA, "complete_follow_up", { p_follow_up_id: fu.id, p_outcome: "Called, wants a trial" }))[0];
  assert.ok(done.done_at);
  assert.equal(done.outcome, "Called, wants a trial");

  // Book a trial on the same lead.
  const trial = (await rpc(U.recepA, "book_trial", { p_enquiry_id: e1.id, p_trial_at: "2026-12-22T07:00:00Z" }))[0];
  assert.equal(trial.status, "trial_booked");
  assert.ok(trial.trial_at);

  // Mark another lead lost; a blank reason is refused.
  await denied(rpc(U.recepA, "mark_enquiry_lost", { p_enquiry_id: e2.id, p_reason: "   " }));
  const lost = (await rpc(U.recepA, "mark_enquiry_lost", { p_enquiry_id: e2.id, p_reason: "Joined another gym" }))[0];
  assert.equal(lost.status, "lost");
  assert.equal(lost.lost_reason, "Joined another gym");

  // A trainer cannot run the pipeline, and the other gym's owner cannot either.
  await denied(rpc(U.trainerA, "schedule_follow_up", { p_enquiry_id: e3.id, p_due_at: due }));
  await denied(rpc(U.ownerB, "schedule_follow_up", { p_enquiry_id: e3.id, p_due_at: due }));
  await denied(rpc(U.ownerB, "book_trial", { p_enquiry_id: e3.id, p_trial_at: due }));
  await denied(rpc(U.ownerB, "mark_enquiry_lost", { p_enquiry_id: e3.id, p_reason: "x" }));
  await denied(rpc(U.trainerA, "lead_funnel", { p_organization_id: G.A.id, p_from: "2000-01-01", p_to: "2100-01-01" }));

  // Assigning a follow-up to a user of another gym is refused.
  await denied(rpc(U.recepA, "schedule_follow_up", { p_enquiry_id: e3.id, p_due_at: due, p_assigned_to: U.ownerB.id }));

  // The funnel groups the leads created in the window by source and status.
  const funnel = await rpc(U.recepA, "lead_funnel", { p_organization_id: G.A.id, p_from: "2000-01-01", p_to: "2100-01-01" });
  const map = Object.fromEntries(funnel.map((r) => [`${r.source}/${r.status}`, Number(r.n)]));
  assert.deepEqual(map, {
    "instagram/trial_booked": 1,
    "facebook/lost": 1,
    "walk_in/new": 1,
    "social/converted": 1,
    "referral/contacted": 1,
  });

  // 20:00 UTC on 1 Jan is 01:30 on 2 Jan in India: it counts on the gym's 2 Jan.
  await admin(db, "insert into enquiries (organization_id, name, phone, source, created_at) values ($1,'Late','9000000999','google','2026-01-01T20:00:00Z')", [G.A.id]);
  const day = (from, to) => rpc(U.recepA, "lead_funnel", { p_organization_id: G.A.id, p_from: from, p_to: to });
  assert.equal((await day("2026-01-01", "2026-01-01")).length, 0);
  assert.deepEqual((await day("2026-01-02", "2026-01-02")).map((r) => r.source), ["google"]);

  // A trainer and the other gym see no funnel rows.
  assert.equal((await rpc(U.ownerB, "lead_funnel", { p_organization_id: G.B.id, p_from: "2000-01-01", p_to: "2100-01-01" })).length, 0);
});
