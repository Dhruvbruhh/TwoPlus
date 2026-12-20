import type { PaymentMethod } from "./types.ts";

/** Labels for every method, in the order the desk uses them. */
export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  bank_transfer: "Bank transfer",
  other: "Other",
};
