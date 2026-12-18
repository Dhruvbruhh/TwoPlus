// No paid messaging API: a wa.me link is a normal WhatsApp draft the staff
// member sends themselves. The gym number is the sender's own WhatsApp account,
// so nothing is delivered without a person pressing Send.

/** E.164-ish digits, assuming a bare 10-digit Indian mobile gets +91. */
export function waNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}

export function waLink(phone: string, message: string): string {
  return `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(message)}`;
}

export type ReminderKind = "renewal" | "dues" | "absence";

export function reminderMessage(
  kind: ReminderKind,
  memberName: string,
  gymName: string,
  options: { plan?: string; amount?: string; days?: number; payUrl?: string } = {},
): string {
  const first = memberName.split(" ")[0] || memberName;
  if (kind === "renewal") {
    const when =
      options.days == null
        ? ""
        : options.days < 0
          ? ` (it ended ${Math.abs(options.days)} day${Math.abs(options.days) === 1 ? "" : "s"} ago)`
          : options.days === 0
            ? " (it ends today)"
            : ` (it ends in ${options.days} day${options.days === 1 ? "" : "s"})`;
    return `Hi ${first}, this is ${gymName}. Your ${options.plan ? `${options.plan} ` : ""}membership${when} is ready to renew. Reply here and we will keep your spot.`;
  }
  if (kind === "dues") {
    // payUrl only when the gym takes online payments; otherwise the page has no Pay button.
    const online = options.payUrl ? ` You can also pay online after signing in: ${options.payUrl}` : "";
    return `Hi ${first}, this is ${gymName}. A payment of ${options.amount ?? "your balance"} is still due on your membership. Reply here if you would like the receipt or to settle it.${online}`;
  }
  return `Hi ${first}, this is ${gymName}. We have missed you at the gym${options.days ? ` for ${options.days} days` : ""}. Want us to book a session this week and get you back on track?`;
}

export function receiptMessage(
  memberName: string,
  gymName: string,
  paid: { amount: string; method: string; date: string },
): string {
  const first = memberName.split(" ")[0] || memberName;
  return `Hi ${first}, ${gymName} has received ${paid.amount} by ${paid.method} on ${paid.date}. Thank you.`;
}
