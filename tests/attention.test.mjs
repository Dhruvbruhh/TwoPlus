import assert from "node:assert/strict";
import test from "node:test";

const { buildAttention } = await import("../src/lib/attention.ts");
const now = new Date("2026-12-20T10:00:00");
const kabir = {
  memberId: "m1", membershipId: "ms1", name: "Kabir Nair", phone: "9800000001",
  status: "Active", plan: "Annual", expiresISO: "2026-12-23", dueMinor: 1200000, joinedISO: "2026-01-01",
};
const visits = { m1: "2026-12-19T08:00:00" };

test("a member with dues and an expiring membership gets one row naming both", () => {
  const rows = buildAttention({ members: [kabir], enquiries: [], lastVisitByMember: visits, now });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].kind, "dues");
  assert.deepEqual(rows[0].also, ["membership"]);
  assert.match(rows[0].detail, /Payment is overdue · membership ends in 3 days/);
  assert.equal(rows[0].amountMinor, 1200000);
  assert.equal(rows[0].membershipId, "ms1");
});

test("an expired membership leads and the dues join it", () => {
  const rows = buildAttention({
    members: [{ ...kabir, expiresISO: "2026-12-17" }], enquiries: [], lastVisitByMember: visits, now,
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].kind, "membership");
  assert.deepEqual(rows[0].also, ["dues"]);
  assert.equal(rows[0].amountMinor, 1200000);
});

test("different members and enquiries stay separate rows", () => {
  const rows = buildAttention({
    members: [kabir, { ...kabir, memberId: "m2", name: "Diya Sharma", dueMinor: 0 }],
    enquiries: [{ id: "e1", name: "Lead", phone: "1", status: "new", created_at: "2026-12-10" }],
    lastVisitByMember: { ...visits, m2: "2026-12-19T08:00:00" },
    now,
  });
  assert.deepEqual(rows.map((r) => r.name), ["Kabir Nair", "Diya Sharma", "Lead"]);
  assert.equal(rows[1].also, undefined);
});

test("summary names an expired membership instead of saying all is current", async () => {
  const { attentionSummary, attentionLabel } = await import("../src/lib/attention.ts");
  const rows = [
    { id: "m", kind: "membership", days: -17, name: "A", phone: "", detail: "", priority: 0, also: ["absence"] },
    { id: "b", kind: "absence", name: "B", phone: "", detail: "", priority: 3 },
  ];
  assert.equal(
    attentionSummary(rows),
    "1 membership has expired and 2 members have not visited in 2 weeks.",
  );
  assert.equal(attentionSummary([]), null);
  assert.equal(attentionLabel(rows[0]), "Expired");
  assert.equal(attentionLabel(rows[1]), "No visits");
  assert.equal(attentionLabel({ ...rows[1], days: 20 }), "Away");
});
