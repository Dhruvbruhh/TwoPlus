import AsyncStorage from "@react-native-async-storage/async-storage";
import { clockTime, shortDate } from "./format";

/**
 * Writes made while the gym floor has no signal.
 *
 * Every op carries a stable intent key, not an attempt id:
 *   set:<session>:<set number>  one row per set, upserted on replay
 *   measure:<day>               the server upserts on (member_id, measured_on)
 *   class-book:<class>          book_class returns the existing booking
 *   class-cancel:<class>        a booking already cancelled counts as done
 * Re-queueing the same intent replaces the pending copy in place, so a replay
 * after a crash between "sent" and "removed" cannot create a second row.
 * The queue is per member and is cleared (after a warning) on sign-out.
 */
export type SetFields = {
  sessionId: string;
  exerciseId: string | null;
  exerciseName: string;
  setNumber: number;
  reps: number;
  weightKg: number;
};

/** `measuredOn` rides along: a check-in made offline at 23:50 stays that day. */
export type MeasurementFields = { measuredOn: string; weightKg: number; heightCm: number | null };

export type BookingFields = { classId: string; className: string; startsAt: string };

type Base = { key: string; label: string; queuedAt: number };

export type PendingSet = Base & { kind: "set" } & SetFields;
export type PendingMeasurement = Base & { kind: "measurement" } & MeasurementFields;
export type PendingBooking = Base & { kind: "class-book" | "class-cancel" } & BookingFields;
export type OutboxItem = PendingSet | PendingMeasurement | PendingBooking;

export const OUTBOX_PREFIX = "twoplus.outbox:";
export const OUTBOX_CAP = 50;
const key = (memberId: string) => OUTBOX_PREFIX + memberId;

/** One pending copy per intent; an edit keeps the op's place in the queue. */
function put(list: OutboxItem[], item: OutboxItem): OutboxItem[] {
  const at = list.findIndex((p) => p.key === item.key);
  if (at < 0 && list.length >= OUTBOX_CAP) {
    throw new Error(`Offline queue is full (${OUTBOX_CAP} changes). Reconnect to sync.`);
  }
  if (at < 0) return [...list, item];
  return list.map((p, i) => (i === at ? { ...item, queuedAt: p.queuedAt } : p));
}

export function withPendingSet(list: OutboxItem[], s: SetFields): OutboxItem[] {
  return put(list, {
    ...s,
    key: `set:${s.sessionId}:${s.setNumber}`,
    kind: "set",
    label: `${s.exerciseName}: set ${s.setNumber}, ${s.reps} × ${s.weightKg} kg`,
    queuedAt: Date.now(),
  });
}

export function withPendingMeasurement(list: OutboxItem[], m: MeasurementFields): OutboxItem[] {
  return put(list, {
    ...m,
    key: `measure:${m.measuredOn}`,
    kind: "measurement",
    label: `Weight check-in, ${shortDate(m.measuredOn)}`,
    queuedAt: Date.now(),
  });
}

/** A queued booking is a request: the seat is only held once the gym confirms. */
export function withPendingBooking(
  list: OutboxItem[],
  b: BookingFields,
  kind: "class-book" | "class-cancel",
): OutboxItem[] {
  return put(list, {
    ...b,
    key: `${kind}:${b.classId}`,
    kind,
    label: `${kind === "class-book" ? "Booking requested" : "Cancellation requested"}: ${b.className}, ${shortDate(b.startsAt)} ${clockTime(b.startsAt)}`,
    queuedAt: Date.now(),
  });
}

/** Sends in order and stops at the first failure, so order is preserved. */
export async function drain(list: OutboxItem[], send: (p: OutboxItem) => Promise<void>) {
  const left = [...list];
  const sent: OutboxItem[] = [];
  while (left.length) {
    const head = left[0];
    try {
      await send(head);
    } catch (e) {
      return { left, sent, error: e instanceof Error ? e.message : String(e) };
    }
    sent.push(head);
    left.shift();
  }
  return { left, sent, error: null as string | null };
}

/** A transport failure, as opposed to a policy or validation refusal. */
export function isNetworkError(message: string) {
  return /network|fetch|timed? ?out|offline|failed to connect|ECONN/i.test(message);
}

/**
 * Items queued by a build before this one were bare sets with no key or kind.
 * Recover them rather than silently dropping unsent training on an upgrade.
 */
function normalize(value: unknown): OutboxItem | null {
  if (!value || typeof value !== "object") return null;
  const o = value as Record<string, unknown>;
  if (typeof o.key === "string" && typeof o.kind === "string") return o as OutboxItem;
  if (typeof o.sessionId === "string" && typeof o.setNumber === "number") {
    return {
      ...(o as unknown as SetFields),
      key: `set:${o.sessionId}:${o.setNumber}`,
      kind: "set",
      label: `${String(o.exerciseName ?? "Set")}: set ${o.setNumber}`,
      queuedAt: typeof o.queuedAt === "number" ? o.queuedAt : Date.now(),
    };
  }
  return null;
}

export async function readOutbox(memberId: string): Promise<OutboxItem[]> {
  try {
    const raw = await AsyncStorage.getItem(key(memberId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalize).filter((p): p is OutboxItem => p !== null);
  } catch {
    return [];
  }
}

export async function writeOutbox(memberId: string, list: OutboxItem[]) {
  if (list.length) await AsyncStorage.setItem(key(memberId), JSON.stringify(list));
  else await AsyncStorage.removeItem(key(memberId));
}
