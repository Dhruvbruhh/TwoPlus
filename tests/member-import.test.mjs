import test from "node:test";
import assert from "node:assert/strict";
import { parseMemberCsv, phoneKey } from "../src/lib/member-import.ts";

test("member import: header aliases and quoted names", () => {
  const rows = parseMemberCsv([
    "Full Name,Mobile Number,Email Address,Member Code,Joining Date",
    '"Asha, Rao",+91 90000 00001,asha@example.test,M-0007,15/01/2026',
  ].join("\n"));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].first_name, "Asha,");
  assert.equal(rows[0].last_name, "Rao");
  assert.equal(rows[0].phone, "+91 90000 00001");
  assert.equal(rows[0].email, "asha@example.test");
  assert.equal(rows[0].member_code, "M-0007");
  assert.equal(rows[0].joined_on, "2026-01-15");
  assert.equal(rows[0].error, undefined);
  assert.equal(phoneKey(rows[0].phone), "9000000001");
});

test("member import: per-row errors instead of silent drops", () => {
  const rows = parseMemberCsv([
    "name,phone,email,joined",
    "No Phone,,x@example.test,",
    "Bad Phone,123,x@example.test,",
    "Bad Email,9000000002,not-an-email,",
    "Future Date,9000000003,,2999-01-01",
    "Good,9000000004,,2026-01-02",
  ].join("\n"));
  assert.deepEqual(rows.map((r) => r.error), [
    "Phone is missing",
    "Phone does not look valid",
    "Email does not look valid",
    "Joining date cannot be in the future",
    undefined,
  ]);
});

test("member import: duplicate phone or code inside the file is flagged", () => {
  const rows = parseMemberCsv([
    "name,phone,code",
    "One,9000000001,M-1",
    "Two,+91 90000 00001,M-2",
    "Three,9000000003,M-1",
  ].join("\n"));
  assert.match(rows[1].error ?? "", /Duplicate phone/);
  assert.match(rows[2].error ?? "", /Duplicate member code/);
});

test("member import: a missing name or phone column is refused", () => {
  assert.throws(() => parseMemberCsv("name,email\nA,a@example.test"), /name column and a phone column/);
  assert.throws(() => parseMemberCsv("name,phone"), /no member rows/);
});

test("rows with errors export as a re-importable CSV with the reason", async () => {
  const { rejectedRowsCsv } = await import("../src/lib/member-import.ts");
  const rows = parseMemberCsv('name,phone\n"Rao, Asha",98765\nRavi Kumar,9876543210\n');
  const csv = rejectedRowsCsv(rows);
  const lines = csv.split("\r\n");
  assert.equal(lines.length, 2);
  assert.match(lines[1], /^"Rao,",Asha,98765,/);
  assert.match(lines[1], /Row 2: /);
  const again = parseMemberCsv(csv);
  assert.equal(again.length, 1);
  assert.equal(again[0].phone, "98765");
});
