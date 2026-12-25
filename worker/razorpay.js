/**
 * Razorpay webhook signature helpers. Plain ESM, Web Crypto only, no deps, so
 * the same file runs in the Worker and under `node --test`.
 */

/** Lowercase hex HMAC-SHA256 of `message` keyed by `secret`. */
export async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await globalThis.crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** Constant-time compare of two hex strings; length difference is a mismatch. */
export function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** True only when the header matches the HMAC of the exact raw body. */
export async function verifyWebhookSignature(rawBody, signatureHeader, secret) {
  if (typeof rawBody !== "string" || typeof signatureHeader !== "string" || typeof secret !== "string" || !secret) {
    return false;
  }
  return timingSafeEqual(await hmacHex(secret, rawBody), signatureHeader);
}
