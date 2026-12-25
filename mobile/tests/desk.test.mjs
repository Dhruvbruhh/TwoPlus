/**
 * Front desk rules in the app: renewal dates, typed amounts, and the order the
 * desk sees members in. Plus the sample database's desk calls, which must
 * refuse what the real server refuses. Run with: npx tsx --test tests/*.test.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";
import { renewalEnd, toPaise, standing, addDaysKey, whatsappUrl, joinedOn, monthCells, shiftMonth } from "../src/lib/desk-rules.ts";
import { demoClient, setDemo } from "../src/lib/demo.ts";
import { newSaveProgress, saveNewMember } from "../src/lib/new-member.ts";

test("a renewal runs on from the current end date while the plan is live", () => {
  assert.equal(renewalEnd("2026-12-25", 30, "2026-12-21"), "2027-01-24");
});

test("a lapsed plan renews from today, not from the old end date", () => {
  assert.equal(renewalEnd("2026-12-01", 30, "2026-12-21"), "2027-01-20");
  assert.equal(renewalEnd(null, 30, "2026-12-21"), "2027-01-20");
});

test("typed rupees become whole paise; junk and zero are refused", () => {
  assert.equal(toPaise("1,500"), 150000);
  assert.equal(toPaise("₹ 99.5"), 9950);
  assert.equal(toPaise("0"), null);
  assert.equal(toPaise("12.345"), null);
  assert.equal(toPaise("abc"), null);
  assert.equal(toPaise("-5"), null);
});

test("expired comes before dues, dues before a plan ending this week", () => {
  const today = "2026-12-21";
  assert.equal(standing({ endDate: "2026-12-19", dueMinor: 500 }, today), "expired");
  assert.equal(standing({ endDate: "2026-12-24", dueMinor: 500 }, today), "dues");
  assert.equal(standing({ endDate: "2026-12-24", dueMinor: 0 }, today), "ending");
  assert.equal(standing({ endDate: addDaysKey(today, 40), dueMinor: 0 }, today), "active");
  assert.equal(standing({ endDate: null, dueMinor: 0 }, today), "none");
});

test("a WhatsApp link carries the country code, added when it is missing", () => {
  assert.equal(whatsappUrl("98111 20456"), "https://wa.me/919811120456");
  assert.equal(whatsappUrl("+91 98111-20456"), "https://wa.me/919811120456");
});

test("sample record_payment replays one request id as one payment", async () => {
  setDemo(true, "owner");
  const args = { p_organization_id: "o", p_member_id: "m", p_amount_minor: 100, p_method: "cash", p_status: "paid", p_request_id: "r1" };
  await demoClient.rpc("record_payment", args);
  await demoClient.rpc("record_payment", args);
  const { data } = await demoClient.from("payments").select("*").eq("member_id", "m");
  assert.equal(data.length, 1);
  setDemo(false);
});

test("sample create_member refuses a phone already on file", async () => {
  setDemo(true, "owner");
  const { error } = await demoClient.rpc("create_member", { p_organization_id: "o", p_first_name: "X", p_last_name: "", p_phone: "+91 99870 11204" });
  assert.match(error.message, /already exists/);
  setDemo(false);
});

test("sample renew_membership refuses an end date that is not later", async () => {
  setDemo(true, "owner");
  const { data } = await demoClient.from("member_memberships").select("*").eq("plan_name", "Monthly floor");
  const ms = data.find((m) => m.end_date);
  const { error } = await demoClient.rpc("renew_membership", { p_membership_id: ms.id, p_new_end_date: ms.end_date, p_request_id: "x" });
  assert.match(error.message, /after the current one/);
  setDemo(false);
});

test("a joining date of today or later is left to the server, earlier ones are sent", () => {
  assert.equal(joinedOn("2026-12-24", "2026-12-24"), null);
  assert.equal(joinedOn("2026-12-25", "2026-12-24"), null);
  assert.equal(joinedOn("2026-12-01", "2026-12-24"), "2026-12-01");
});

test("the month grid starts on Monday and knows leap years", () => {
  const dec = monthCells("2026-12-24"); // 1 Dec 2026 is a Tuesday
  assert.deepEqual(dec.slice(0, 2), [null, "2026-12-01"]);
  assert.equal(dec.at(-1), "2026-12-31");
  assert.equal(monthCells("2028-02-10").at(-1), "2028-02-29");
  assert.equal(shiftMonth("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftMonth("2026-01-31", -1), "2025-12-01");
});

const newcomer = (phone, method = null) => ({
  firstName: "Asha", lastName: "", phone, email: "", start: "2026-12-24",
  plan: { plan: { id: "p1", name: "Monthly", duration_days: 30, price_minor: 250000 }, amountMinor: 250000, method },
});
const rowsOf = async (table, memberId) => (await demoClient.from(table).select("*").eq("member_id", memberId)).data;

test("a new member with an unpaid plan owes for it; a paid one does not", async () => {
  setDemo(true, "owner");
  const due = await saveNewMember(demoClient, "o", newcomer("90000 00001"), newSaveProgress());
  const paid = await saveNewMember(demoClient, "o", newcomer("90000 00002", "cash"), newSaveProgress());
  const [d] = await rowsOf("payments", due);
  const [p] = await rowsOf("payments", paid);
  assert.deepEqual([d.status, d.amount_minor], ["pending", 250000]);
  assert.deepEqual([p.status, p.method], ["paid", "cash"]);
  setDemo(false);
});

test("a retry after any failed step finishes the same member once", async () => {
  setDemo(true, "owner");
  let failPlan = true;
  let failPayment = true;
  const flaky = {
    from: (t) => {
      if (failPlan) return { insert: async () => ((failPlan = false), { error: { message: "offline" } }) };
      return demoClient.from(t);
    },
    rpc: async (name, args) => {
      const reply = await demoClient.rpc(name, args);
      // The payment is written but its reply is lost, the worst case for a double charge.
      if (name === "record_payment" && failPayment) return (failPayment = false), { data: null, error: { message: "timeout" } };
      return reply;
    },
  };
  // The sample table takes a repeated id, so refuse it here the way Postgres does.
  const plansSaved = new Set();
  const db = {
    rpc: flaky.rpc,
    from: (t) => ({
      insert: async (row) => {
        if (plansSaved.has(row.id)) return { error: { code: "23505", message: "duplicate key" } };
        const reply = await flaky.from(t).insert(row);
        if (!reply.error) plansSaved.add(row.id);
        return reply;
      },
    }),
  };
  const saved = newSaveProgress();
  const input = newcomer("90000 00003");
  await assert.rejects(saveNewMember(db, "o", input, saved), /offline/);
  assert.ok(saved.memberId);
  await assert.rejects(saveNewMember(db, "o", input, saved), /timeout/);
  const id = await saveNewMember(db, "o", input, saved);
  assert.equal(id, saved.memberId);
  assert.equal((await rowsOf("member_memberships", id)).length, 1);
  assert.equal((await rowsOf("payments", id)).length, 1);
  setDemo(false);
});
