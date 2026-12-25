// Demo request phone: any country, and never a guess about which one.
import test from "node:test";
import assert from "node:assert/strict";
import { demoPhone, dialable } from "../src/lib/demo-phone.ts";

test("numbers with a country code work from anywhere", () => {
  for (const inIndia of [true, false]) {
    assert.equal(demoPhone("+44 (0)7700 900123", inIndia), "+447700900123");
    assert.equal(demoPhone("0044 7700 900123", inIndia), "+447700900123");
    assert.equal(demoPhone("+1 (917) 555-0123", inIndia), "+19175550123");
    assert.equal(demoPhone("+91 98765 43210", inIndia), "9876543210");
  }
});

test("a bare number is Indian only when typed in India", () => {
  assert.equal(demoPhone("098765 43210", true), "9876543210");
  assert.equal(demoPhone("९८७६५४३२१०", true), "9876543210");
  // A New York number must not be saved as an Indian one.
  assert.equal(demoPhone("917 555 0123", false), "");
});

test("typos are refused", () => {
  for (const bad of ["", "12345", "98765432100", "+91 98765", "+91 12345 67890", "+44 77", "+0123456789", "+1234567890123456"])
    assert.equal(demoPhone(bad, true), "", bad);
});

test("links always carry a country code", () => {
  assert.equal(dialable("9876543210"), "+919876543210");
  assert.equal(dialable("+447700900123"), "+447700900123");
});
