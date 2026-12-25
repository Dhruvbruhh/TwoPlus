import test from "node:test";
import assert from "node:assert/strict";
import { parseGstin, parseSac, planGst, splitGst } from "../src/lib/gst.ts";

test("GSTIN: accepts a valid one however it is typed, blank means none", () => {
  assert.equal(parseGstin(" 27aapfu0939f1zv "), "27AAPFU0939F1ZV");
  assert.equal(parseGstin("  "), "");
});

test("GSTIN: one wrong character fails the check digit, not just the shape", () => {
  for (const bad of ["27AAPFU0939F1ZW", "27AAPFU0938F1ZV", "29AAPFU0939F1ZV", "BADGSTIN"])
    assert.throws(() => parseGstin(bad), /not valid/, bad);
});

test("SAC: 4 to 6 digits starting with 99, or blank", () => {
  assert.equal(parseSac(" 999723 "), "999723");
  assert.equal(parseSac(""), "");
  for (const bad of ["99", "123456", "9997234", "99ab"]) assert.throws(() => parseSac(bad), bad);
});

test("plan form: GST fields are sent only when the form showed them", () => {
  const form = new FormData();
  assert.deepEqual(planGst(form), {});
  form.set("tax_rate_bp", "500");
  assert.deepEqual(planGst(form), { tax_rate_bp: 500, sac_code: null });
});

test("split: always adds back up to the total", () => {
  assert.deepEqual(splitGst(105000, 500), {
    taxable_minor: 100000, cgst_minor: 2500, sgst_minor: 2500, igst_minor: 0,
  });
  for (const rate of [0, 500, 1800])
    for (const total of [1, 99, 99999, 1234567]) {
      const s = splitGst(total, rate);
      assert.equal(s.taxable_minor + s.cgst_minor + s.sgst_minor, total);
    }
});
