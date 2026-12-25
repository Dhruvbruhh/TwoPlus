/**
 * Demo mode answers the app's Supabase calls from memory. These pin the
 * query-builder behaviour the screens rely on.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { demoClient, setDemo, isDemo, DEMO_UID } from "../src/lib/demo.ts";

test("demo: off by default, seeds on entry", async () => {
  assert.equal(isDemo(), false);
  setDemo(true);
  const { data } = await demoClient.from("members").select("*").eq("user_id", DEMO_UID).maybeSingle();
  assert.equal(data.first_name, "Riya");
  setDemo(false);
});

test("demo: eq, order and limit shape the result", async () => {
  setDemo(true);
  const { data: plan } = await demoClient.from("member_workout_assignments").select("plan_id").eq("status", "active").limit(1);
  const { data: ex } = await demoClient.from("workout_exercises").select("*").eq("plan_id", plan[0].plan_id).order("position", { ascending: false });
  assert.equal(ex.length, 12);
  assert.ok(ex[0].position > ex[1].position);
  const { data: two } = await demoClient.from("attendance").select("*").order("check_in", { ascending: false }).limit(2);
  assert.equal(two.length, 2);
  assert.ok(two[0].check_in >= two[1].check_in);
  setDemo(false);
});

test("demo: writes land in memory and a new demo starts clean", async () => {
  setDemo(true);
  const { data: s } = await demoClient.from("workout_sessions").insert({ performed_on: "2026-12-17" }).select("*").single();
  assert.ok(s.id);
  const { data: all } = await demoClient.from("workout_sessions").select("*").eq("id", s.id);
  assert.equal(all.length, 1);
  setDemo(true);
  const { data: again } = await demoClient.from("workout_sessions").select("*").eq("id", s.id);
  assert.equal(again.length, 0);
  setDemo(false);
});

test("demo: booking a class takes a seat; deleting the account is refused", async () => {
  setDemo(true);
  const { data: classes } = await demoClient.from("classes").select("*");
  const before = (await demoClient.rpc("class_seats")).data.find((r) => r.class_id === classes[0].id).booked;
  await demoClient.rpc("book_class", { p_class_id: classes[0].id });
  const after = (await demoClient.rpc("class_seats")).data.find((r) => r.class_id === classes[0].id).booked;
  assert.equal(after, before + 1);
  const del = await demoClient.rpc("delete_my_account");
  assert.ok(del.error);
  setDemo(false);
});
