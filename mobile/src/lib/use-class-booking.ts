import { useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";
import { toast } from "../components/effects";
import { bookClass, cancelBooking, setWaiting } from "./data";
import { haptic } from "./feedback";
import { isNetworkError, readOutbox, withPendingBooking, writeOutbox, type OutboxItem, type PendingBooking } from "./outbox";

type ClassRow = { id: string; name: string; starts_at: string; capacity: number | null };
type Booking = { class_id: string; status: string };

/**
 * Book, cancel and waitlist, shared by Today and Classes (moved from Train).
 * Bookings made offline wait in the per-member outbox; a waitlist place is
 * never queued, because a place in line is only real once the gym has it.
 */
export function useClassBooking(
  memberId: string | undefined,
  data: { classes: ClassRow[]; bookings: Booking[]; seats: Record<string, number>; waits?: Record<string, number> | null } | null | undefined,
  refresh: () => Promise<void>,
) {
  const [busyClass, setBusyClass] = useState<string | null>(null);
  const [pending, setPending] = useState<OutboxItem[]>([]);

  useEffect(() => {
    if (memberId) void readOutbox(memberId).then(setPending);
  }, [memberId]);

  const bookedIds = useMemo(
    () => new Set((data?.bookings ?? []).filter((b) => b.status === "booked").map((b) => b.class_id)),
    [data],
  );
  const requestedIds = useMemo(
    () => new Set(pending.filter((p): p is PendingBooking => p.kind === "class-book").map((p) => p.classId)),
    [pending],
  );
  const cancelRequestedIds = useMemo(
    () => new Set(pending.filter((p): p is PendingBooking => p.kind === "class-cancel").map((p) => p.classId)),
    [pending],
  );

  /** Everything a class row needs to draw itself and its one button. */
  function statusOf(c: ClassRow) {
    const booked = bookedIds.has(c.id);
    const requested = requestedIds.has(c.id);
    const cancelRequested = cancelRequestedIds.has(c.id);
    const taken = data?.seats[c.id] ?? 0;
    const full = c.capacity != null && taken >= c.capacity && !booked && !requested;
    const place = booked ? 0 : (data?.waits?.[c.id] ?? 0);
    const canJoin = full && !place && !!data?.waits;
    const label = requested
      ? "Cancel request"
      : booked
        ? "Cancel booking"
        : place
          ? "Leave waitlist"
          : canJoin
            ? "Join waitlist"
            : full
              ? "Class full"
              : "Book a spot";
    return { booked, requested, cancelRequested, taken, full, place, canJoin, label, disabled: full && !place && !canJoin };
  }

  async function toggleClass(c: ClassRow) {
    if (!memberId) return;
    const booked = bookedIds.has(c.id);

    // A request still waiting to send is withdrawn locally: nothing has
    // reached the gym yet, so there is nothing to cancel there.
    if (requestedIds.has(c.id)) {
      const next = (await readOutbox(memberId)).filter((p) => !(p.kind === "class-book" && p.classId === c.id));
      await writeOutbox(memberId, next);
      setPending(next);
      haptic.selection();
      return;
    }

    setBusyClass(c.id);
    try {
      if (booked) await cancelBooking(c.id);
      else await bookClass(c.id);
      haptic.success();
      toast(booked ? `Cancelled ${c.name}` : `Booked ${c.name}`);
      await refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Try again in a moment.";
      if (isNetworkError(message)) {
        const next = withPendingBooking(
          await readOutbox(memberId),
          { classId: c.id, className: c.name, startsAt: c.starts_at },
          booked ? "class-cancel" : "class-book",
        );
        await writeOutbox(memberId, next);
        setPending(next);
        haptic.warning();
        Alert.alert(
          booked ? "Cancellation requested" : "Booking requested",
          booked
            ? "You are offline. The cancellation is saved on this phone and will be sent when you reconnect."
            : "You are offline. The request is saved on this phone and will be sent when you reconnect. Your seat is not held until the gym confirms.",
        );
      } else {
        haptic.warning();
        Alert.alert(booked ? "Could not cancel" : "Could not book", message);
      }
    } finally {
      setBusyClass(null);
    }
  }

  async function toggleWaiting(classId: string, join: boolean) {
    setBusyClass(classId);
    try {
      await setWaiting(classId, join);
      haptic.success();
      toast(join ? "On the waitlist" : "Left the waitlist", "info");
    } catch (e) {
      haptic.warning();
      const message = e instanceof Error ? e.message : "Try again in a moment.";
      Alert.alert(
        join ? "Could not join the waitlist" : "Could not leave the waitlist",
        isNetworkError(message) ? "You are offline. Try again when you reconnect." : message,
      );
    }
    // Refresh on failure too: "still has seats" means this list is out of date.
    await refresh();
    setBusyClass(null);
  }

  /** The one action for a class: waitlist when full, otherwise book or cancel. */
  function act(c: ClassRow) {
    const st = statusOf(c);
    return st.place || st.canJoin ? toggleWaiting(c.id, !st.place) : toggleClass(c);
  }

  return { busyClass, statusOf, act };
}
