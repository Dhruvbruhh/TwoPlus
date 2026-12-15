// Razorpay checkout for a member's own invoice.
//
// The browser only opens the payment window. The Worker sets the amount, and
// the signed webhook is the only thing that records a payment, so nothing here
// may mark an invoice as paid.
import { getSupabase } from "./supabase.ts";

type CheckoutOptions = {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description?: string;
  handler: () => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => { open: () => void };
  }
}

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

/** False on any host without the Worker, or before the gateway keys are set. */
export async function onlinePaymentsEnabled(): Promise<boolean> {
  try {
    const res = await fetch("/api/payments/config");
    return res.ok && (await res.json()).razorpay === true;
  } catch {
    return false;
  }
}

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove(); // so the next tap tries again
      reject(new Error("Could not open the payment window. Check your connection and try again."));
    };
    document.head.append(script);
  });
}

/** "submitted" means Razorpay accepted it, not that the gym has recorded it. */
export async function payInvoice(invoice: {
  id: string;
  invoice_number: string;
}): Promise<"submitted" | "dismissed"> {
  const { data } = await getSupabase().auth.getSession();
  if (!data.session) throw new Error("Sign in again to pay.");
  await loadCheckout();

  const res = await fetch("/api/payments/razorpay/order", {
    method: "POST",
    headers: {
      authorization: `Bearer ${data.session.access_token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ invoice_id: invoice.id }),
  });
  if (!res.ok) {
    throw new Error(
      res.status === 403
        ? "This invoice cannot be paid online. It may already be settled."
        : "Online payment is not available right now. You have not been charged.",
    );
  }
  const order = await res.json();

  return new Promise((resolve) => {
    new window.Razorpay!({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency,
      order_id: order.order_id,
      name: "Gym payment",
      description: `Invoice ${invoice.invoice_number}`,
      handler: () => resolve("submitted"),
      modal: { ondismiss: () => resolve("dismissed") },
    }).open();
  });
}
