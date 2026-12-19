import React from "react";
import { View } from "react-native";
import { clockTime, dayLabel } from "../lib/format";
import { color, radius, space } from "../lib/theme";
import type { useClassBooking } from "../lib/use-class-booking";
import { Button, Card, Chip, Row, T } from "./ui";

type ClassRow = { id: string; name: string; starts_at: string; capacity: number | null; duration_minutes?: number | null };
type Booking = ReturnType<typeof useClassBooking>;

/**
 * One class: the time column on the left, the name and a seats meter, a status
 * word, and its single action. Used on Classes and for the next class on Today.
 */
export function ClassCard({
  c,
  booking,
  primary,
  showDay,
}: {
  c: ClassRow;
  booking: Booking;
  /** The one filled button on the screen: the next class that can be booked. */
  primary?: boolean;
  showDay?: boolean;
}) {
  const st = booking.statusOf(c);
  const seatsLeft = c.capacity != null ? Math.max(0, c.capacity - st.taken) : null;
  return (
    <Card>
      <Row gap={space.lg} style={{ alignItems: "flex-start" }}>
        <View style={{ width: 78, gap: 2 }}>
          <T variant="h3" numberOfLines={1} style={{ fontVariant: ["tabular-nums"] }}>
            {clockTime(c.starts_at)}
          </T>
          {showDay ? (
            <T variant="caption" tone="faint" numberOfLines={1}>
              {dayLabel(c.starts_at)}
            </T>
          ) : null}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <T variant="bodyStrong" numberOfLines={2} style={{ flex: 1, paddingRight: space.sm }}>
              {c.name}
            </T>
            {st.booked ? (
              <Chip label="Booked" tone="success" icon="checkmark" />
            ) : st.requested ? (
              <Chip label="Requested" tone="warning" />
            ) : st.cancelRequested ? (
              <Chip label="Cancelling" tone="warning" />
            ) : st.place ? (
              <Chip label={`Waitlist #${st.place}`} tone="info" />
            ) : st.full ? (
              <Chip label="Full" tone="surface" />
            ) : null}
          </Row>
          <T variant="small" tone="muted">
            {[c.duration_minutes ? `${c.duration_minutes} min` : null, seatsLeft != null ? `${seatsLeft} of ${c.capacity} seats left` : null]
              .filter(Boolean)
              .join(" · ") || "Open class"}
          </T>
          {c.capacity ? (
            <View
              style={{ height: 4, borderRadius: radius.pill, backgroundColor: color.sunken, overflow: "hidden", marginTop: 2 }}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <View
                style={{
                  width: `${Math.min(100, Math.round((st.taken / c.capacity) * 100))}%`,
                  height: "100%",
                  backgroundColor: seatsLeft === 0 ? color.warning : seatsLeft != null && seatsLeft <= 3 ? color.flame : color.text,
                }}
              />
            </View>
          ) : null}
        </View>
      </Row>
      <Button
        label={st.label}
        variant={primary && !st.booked ? "primary" : "secondary"}
        compact
        disabled={st.disabled}
        loading={booking.busyClass === c.id}
        onPress={() => void booking.act(c)}
        style={{ marginTop: space.md }}
      />
      {st.requested ? (
        <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
          Waiting to send. Your seat is not held until the gym confirms.
        </T>
      ) : st.cancelRequested ? (
        <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
          Waiting to send. The seat stays yours until your gym confirms the cancellation.
        </T>
      ) : null}
    </Card>
  );
}
