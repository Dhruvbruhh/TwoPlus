// Pure front-desk rules, kept free of the database client so tests run in Node.
import { dayKey } from "./format";

export type DeskStanding = "expired" | "ending" | "dues" | "active" | "none";

// ---- Pure rules (unit tested) ---------------------------------------------

/** Days from `from` to `to`, both YYYY-MM-DD, by calendar day. */
export function daysUntil(to: string, from: string = dayKey()): number {
  const a = new Date(`${from}T00:00:00`).getTime();
  const b = new Date(`${to}T00:00:00`).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function addDaysKey(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

/**
 * The joining date to send. The server refuses a date after its own UTC today,
 * which until 05:30 in India is still yesterday, so today and later go as null
 * and the server fills in its own date.
 */
export function joinedOn(start: string, today: string = dayKey()): string | null {
  return start < today ? start : null;
}

/** The days of `key`'s month for a Monday-first grid, with nulls before the 1st. */
export function monthCells(key: string): (string | null)[] {
  const [y, m] = key.split("-").map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const days = new Date(y, m, 0).getDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => dayKey(new Date(y, m - 1, i + 1)))];
}

/** The first day of the month `n` months from `key`'s. */
export function shiftMonth(key: string, n: number): string {
  const [y, m] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1 + n, 1));
}

/**
 * A renewal runs on from the current end date, or from today when the plan
 * already lapsed, so a late renewal does not buy back the missed days.
 * renew_membership refuses an end date that is not after the current one.
 */
export function renewalEnd(currentEnd: string | null, durationDays: number, today: string = dayKey()): string {
  const base = currentEnd && currentEnd >= today ? currentEnd : today;
  return addDaysKey(base, Math.max(1, durationDays));
}

/** Rupees typed by staff to paise. Null for anything that is not a positive amount. */
export function toPaise(text: string): number | null {
  const clean = text.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const paise = Math.round(Number(clean) * 100);
  return paise > 0 ? paise : null;
}

/** What the desk should do about this member first: same order as the web list. */
export function standing(m: { endDate: string | null; dueMinor: number }, today: string = dayKey()): DeskStanding {
  if (m.endDate && m.endDate < today) return "expired";
  if (m.dueMinor > 0) return "dues";
  if (m.endDate && daysUntil(m.endDate, today) <= 7) return "ending";
  return m.endDate ? "active" : "none";
}

/** Opens a chat with this number. Ten digits means an Indian number saved without its code. */
export function whatsappUrl(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
}

export function requestId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (ch) =>
    (Number(ch) ^ (Math.random() * 16) >> (Number(ch) / 4)).toString(16),
  );
}

