/**
 * 0040 advisor hardening: the anonymous role can run only the SECURITY DEFINER
 * functions the public site needs, and the flagged trigger functions have a
 * fixed search_path. Run: npm run test:db
 */
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { freshDb, user, as } from "./harness.mjs";

let db;
before(async () => {
  db = await freshDb();
});

test("anon can execute only the public form and the RLS helpers", async () => {
  const r = await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
    order by 1`);
  assert.deepEqual(r.rows.map((x) => x.proname), ["is_org_member", "org_has_role", "org_role", "submit_demo_request"]);
  await assert.rejects(as(db, null, (tx) => tx.query("select public.class_seats()")), /permission denied/);
});

test("flagged trigger functions pin search_path and still work", async () => {
  const r = await db.query(`select proname, proconfig from pg_proc
    where proname in ('set_updated_at', 'members_keep_link') order by 1`);
  for (const row of r.rows) assert.deepEqual(row.proconfig, ['search_path=""'], row.proname);
  const owner = await user(db, "owner@example.test");
  const org = await as(db, owner, (tx) => tx.query("select public.create_organization(p_name => 'Gym A') id"));
  const id = org.rows[0].id;
  const before = (await db.query("select updated_at from organizations where id = $1", [id])).rows[0].updated_at;
  await new Promise((r) => setTimeout(r, 5));
  await db.query("update organizations set name = 'Gym A2' where id = $1", [id]);
  const after = (await db.query("select updated_at from organizations where id = $1", [id])).rows[0].updated_at;
  assert.ok(after > before);
});
