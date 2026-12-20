/**
 * Razorpay webhook signature check: only the HMAC of the exact raw body, keyed
 * by the webhook secret, may pass. Run: node --test tests/razorpay-signature.test.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyWebhookSignature } from "../worker/razorpay.js";

const secret = "whsec_test_secret";
const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1" } } } });
const sign = (message, key = secret) => createHmac("sha256", key).update(message).digest("hex");

test("valid signature passes", async () => {
  assert.equal(await verifyWebhookSignature(body, sign(body), secret), true);
});

test("tampered body fails", async () => {
  const signature = sign(body);
  assert.equal(await verifyWebhookSignature(body.replace("pay_1", "pay_2"), signature, secret), false);
});

test("wrong secret fails", async () => {
  assert.equal(await verifyWebhookSignature(body, sign(body, "whsec_other"), secret), false);
});

test("missing header fails", async () => {
  assert.equal(await verifyWebhookSignature(body, undefined, secret), false);
  assert.equal(await verifyWebhookSignature(body, "", secret), false);
});

test("different-length header fails", async () => {
  assert.equal(await verifyWebhookSignature(body, sign(body).slice(0, 10), secret), false);
});
