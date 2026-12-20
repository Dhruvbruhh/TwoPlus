/**
 * TwoPlus payment boundary (Cloudflare Worker).
 *
 * The browser never marks money paid. It can only ask this worker to create a
 * gateway order; a payment row is written from a webhook the worker verified.
 * Gateway secrets and the Supabase service key exist only in `env`.
 */
import { verifyWebhookSignature } from "./razorpay.js";
import { handleAssistant } from "./assistant.js";

const jsonHeaders = { "content-type": "application/json" };

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}

function rpcHeaders(key) {
  return { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
}

/** Call a PostgREST RPC. Returns parsed body whatever the status. */
async function rpc(env, key, fn, args) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: rpcHeaders(key),
    body: JSON.stringify(args),
  });
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { ok: res.ok, data };
}

/** PostgREST may hand back one row, an array, or a scalar. Normalize all three. */
function one(data) {
  if (Array.isArray(data)) return data[0];
  return data;
}

function scalar(data) {
  const row = one(data);
  if (row && typeof row === "object") return Object.values(row)[0];
  return row;
}

function orderConfigured(env) {
  return Boolean(
    env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      env.SUPABASE_URL &&
      env.SUPABASE_ANON_KEY &&
      env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

function razorpayConfigured(env) {
  return Boolean(orderConfigured(env) && env.RAZORPAY_WEBHOOK_SECRET);
}

async function createOrder(request, env) {
  if (!orderConfigured(env)) return json({ error: "payments_not_configured" }, 503);

  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ error: "unauthorized" }, 401);

  const userRes = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) return json({ error: "unauthorized" }, 401);
  const user = await userRes.json();

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  if (!body?.invoice_id) return json({ error: "invoice_id_required" }, 400);

  const prepared = await rpc(env, env.SUPABASE_SERVICE_ROLE_KEY, "gateway_prepare_order", {
    p_invoice_id: body.invoice_id,
    p_user_id: user.id,
    p_provider: "razorpay",
  });
  const intent = one(prepared.data);
  if (!prepared.ok || !intent?.id) return json({ error: "not_allowed" }, 403);

  const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      authorization: `Basic ${btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      amount: intent.amount_minor,
      currency: intent.currency,
      receipt: intent.id,
      notes: { intent_id: intent.id, invoice_id: intent.invoice_id },
    }),
  });
  if (!orderRes.ok) return json({ error: "gateway_error" }, 502);
  const order = await orderRes.json();

  // Never hand out an order the database cannot match: a payment against an
  // unattached order would arrive as unknown_order and never be recorded.
  const attached = await rpc(env, env.SUPABASE_SERVICE_ROLE_KEY, "gateway_attach_order", {
    p_intent_id: intent.id,
    p_provider_order_id: order.id,
  });
  if (!attached.ok) return json({ error: "gateway_error" }, 502);

  return json({
    order_id: order.id,
    amount: intent.amount_minor,
    currency: intent.currency,
    key_id: env.RAZORPAY_KEY_ID,
  });
}

async function webhook(request, env) {
  const rawBody = await request.text();
  if (!env.RAZORPAY_WEBHOOK_SECRET) return json({ error: "payments_not_configured" }, 503);

  const signature = request.headers.get("x-razorpay-signature");
  if (!(await verifyWebhookSignature(rawBody, signature, env.RAZORPAY_WEBHOOK_SECRET))) {
    return json({ error: "bad_signature" }, 400);
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ error: "invalid_body" }, 400);
  }

  const eventId =
    request.headers.get("x-razorpay-event-id") ||
    `${body?.payload?.payment?.entity?.id}:${body?.event}`;

  if (body?.event !== "payment.captured") return json({ ignored: true });

  const entity = body?.payload?.payment?.entity ?? {};
  const recorded = await rpc(env, env.SUPABASE_SERVICE_ROLE_KEY, "gateway_record_payment", {
    p_provider: "razorpay",
    p_event_id: eventId,
    p_event_type: body.event,
    p_payload: body,
    p_order_id: entity.order_id,
    p_payment_id: entity.id,
    p_amount_minor: entity.amount,
    p_method: entity.method,
  });
  if (!recorded.ok) return json({ error: "record_failed" }, 500);

  return json({ outcome: scalar(recorded.data) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/api/payments/razorpay/order") {
      return createOrder(request, env);
    }
    if (request.method === "POST" && url.pathname === "/api/payments/razorpay/webhook") {
      return webhook(request, env);
    }
    if (request.method === "POST" && url.pathname === "/api/assistant") {
      return handleAssistant(request, env, json);
    }
    if (request.method === "GET" && url.pathname === "/api/payments/config") {
      return json({ razorpay: razorpayConfigured(env), key_id: env.RAZORPAY_KEY_ID ?? null });
    }

    return env.ASSETS.fetch(request);
  },
};
