import type { PaymentMethod } from "./types.ts";

/** Labels for every method, in the order the desk uses them. */
export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  bank_transfer: "Bank transfer",
  other: "Other",
};

/** The first plan's money, from PlanPaymentFields. No method means it is saved as a due. Null when nothing is owed. */
export function planPayment(data: FormData) {
  const minor = Math.round(Number(String(data.get("amount") || "0")) * 100);
  if (!(minor >= 0)) throw new Error("Enter a valid amount");
  if (minor === 0) return null;
  const method = String(data.get("method") || "") as PaymentMethod | "";
  return { amount_minor: minor, method: method || ("other" as const), status: method ? ("paid" as const) : ("pending" as const) };
}
