import test from "node:test";
import assert from "node:assert/strict";
import { canAccess, canOpenModule } from "../src/lib/access.ts";
import {
  buildAttention,
  lastVisitMap,
} from "../src/lib/attention.ts";

const NOW = new Date("2026-06-15T10:00:00");

test("role gating: a trainer is refused every money and admin module", () => {
  const finance = [
    "Payments",
    "Invoices",
    "Expenses",
    "Reports",
    "Memberships",
    "Trainers & staff",
    "Branches",
    "Access & roles",
    "Settings",
    "Enquiries",
  ];
  for (const label of finance) {
    assert.equal(canAccess("trainer", label), false, label);
    assert.equal(canOpenModule("trainer", { label }), false, label);
  }
});

test("role gating: a trainer keeps the training modules, and owners keep all", () => {
  for (const label of [
    "Overview",
    "Members",
    "Attendance",
    "Classes & PT",
    "Workouts",
    "Diet & nutrition",
    "Reminders",
  ]) {
    assert.equal(canAccess("trainer", label), true, label);
    assert.equal(canAccess("owner", label), true, label);
  }
  assert.equal(canAccess("owner", "Payments"), true);
  assert.equal(canOpenModule("trainer", undefined), true);
});

test("role gating: only owner and finance can open payroll", () => {
  for (const role of ["owner", "finance"]) assert.equal(canAccess(role, "Payroll"), true, role);
  for (const role of ["manager", "receptionist", "trainer"])
    assert.equal(canAccess(role, "Payroll"), false, role);
});

test("role gating: owner, manager and finance can close the day", () => {
  for (const role of ["owner", "manager", "finance"]) assert.equal(canAccess(role, "Close day"), true, role);
  for (const role of ["receptionist", "trainer"]) assert.equal(canAccess(role, "Close day"), false, role);
});

test("needs attention: generated from the records, not typed", () => {
  const members = [
    {
      memberId: "m1",
      membershipId: "ms1",
      name: "Expiring Member",
      phone: "+91 90000 00001",
      status: "Expiring soon",
      plan: "Monthly",
      expiresISO: "2026-06-18",
    },
    {
      memberId: "m2",
      name: "Overdue Member",
      phone: "+91 90000 00002",
      status: "Active",
      plan: "Quarterly",
      expiresISO: "2026-09-01",
      dueMinor: 150000,
    },
    {
      memberId: "m3",
      name: "Absent Member",
      phone: "+91 90000 00003",
      status: "Active",
      plan: "Annual",
      expiresISO: "2027-01-01",
    },
    {
      memberId: "m4",
      name: "Frozen Member",
      phone: "+91 90000 00004",
      status: "Frozen",
      plan: "Monthly",
      expiresISO: "2026-06-16",
    },
  ];

  const items = buildAttention({
    members,
    enquiries: [
      {
        id: "e1",
        name: "Ignored Enquiry",
        phone: "+91 90000 00005",
        status: "new",
        created_at: "2026-06-11",
      },
      {
        id: "e2",
        name: "Fresh Enquiry",
        phone: "+91 90000 00006",
        status: "new",
        created_at: "2026-06-15",
      },
      {
        id: "e3",
        name: "Converted Enquiry",
        phone: "+91 90000 00007",
        status: "converted",
        created_at: "2026-05-01",
      },
    ],
    lastVisitByMember: { m1: "2026-06-14", m2: "2026-06-10" },
    now: NOW,
  });

  assert.deepEqual(
    items.map((item) => item.id),
    ["dues:m2", "membership:m1", "absence:m3", "enquiry:e1"],
  );
  assert.equal(items[0].amountMinor, 150000);
  assert.equal(items[1].detail, "Membership ends in 3 days");
  assert.equal(items[2].detail, "No visit recorded yet");
  assert.equal(items[3].detail, "Not followed up for 4 days");
  // A frozen membership is not a renewal conversation, and an enquiry answered
  // today is not overdue.
  assert.ok(!items.some((item) => item.id.includes("m4")));
  assert.ok(!items.some((item) => item.id === "enquiry:e2"));
  assert.ok(!items.some((item) => item.id === "enquiry:e3"));
});

test("needs attention: absence starts at 14 days, not on day one", () => {
  const lastVisitByMember = lastVisitMap([
    { member_id: "m1", check_in: "2026-06-01T08:00:00" },
    { member_id: "m1", check_in: "2026-05-20T08:00:00" },
    { member_id: "m2", check_in: "2026-06-08T08:00:00" },
  ]);
  const items = buildAttention({
    members: [
      {
        memberId: "m1",
        name: "Gone Quiet",
        phone: "+91 90000 00001",
        status: "Active",
        plan: "Monthly",
        joinedISO: "2025-01-01",
      },
      {
        memberId: "m2",
        name: "Just Joined",
        phone: "+91 90000 00002",
        status: "Active",
        plan: "Monthly",
        joinedISO: "2026-06-10",
      },
      {
        memberId: "m3",
        name: "Brand New",
        phone: "+91 90000 00003",
        status: "Active",
        plan: "Monthly",
        joinedISO: "2026-06-14",
      },
    ],
    enquiries: [],
    lastVisitByMember,
    now: NOW,
  });
  assert.deepEqual(
    items.map((item) => item.id),
    ["absence:m1"],
  );
  assert.equal(items[0].days, 14);
});

test("dues reminder adds the pay link only when one is given", async () => {
  const { reminderMessage } = await import("../src/lib/whatsapp.ts");
  const off = reminderMessage("dues", "Asha Rao", "Iron House", { amount: "₹2,000" });
  assert.ok(!off.includes("http"));
  const on = reminderMessage("dues", "Asha Rao", "Iron House", { amount: "₹2,000", payUrl: "https://twoplus.fit/member" });
  assert.match(on, /₹2,000 is still due/);
  assert.ok(on.endsWith("pay online after signing in: https://twoplus.fit/member"));
});
