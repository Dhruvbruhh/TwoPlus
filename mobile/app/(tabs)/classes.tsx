import React, { useMemo } from "react";
import { Alert, Linking, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import {
  getClassSeats,
  getMyBookings,
  getMyWaitlist,
  getNotifications,
  getOrg,
  getUpcomingClasses,
  markNotificationRead,
} from "../../src/lib/data";
import { dayKey, dayLabel, humanise, shortDate } from "../../src/lib/format";
import { haptic } from "../../src/lib/feedback";
import { useClassBooking } from "../../src/lib/use-class-booking";
import { ClassCard } from "../../src/components/class-card";
import { Reveal } from "../../src/components/Motion";
import { Button, Card, Chip, EmptyState, Row, Screen, SectionHeader, Skeleton, T } from "../../src/components/ui";
import { color, radius, space } from "../../src/lib/theme";
import { tabBarSpace } from "./_layout";

/**
 * Classes: book a spot first, then what the gym has said, then how to reach
 * the gym. Booking lived in the fourth pane of Train; members could not find it.
 *
 * Notices are RLS-scoped to this member. There is deliberately no
 * member-to-member feed: one member's attendance is not shown to another
 * without a product decision behind it.
 */
export default function ClassesScreen() {
  const { member, session } = useAuth();
  const insets = useSafeAreaInsets();

  const state = useAsync(
    async () => {
      if (!member || !session?.user.id) return null;
      const [classes, bookings, seats, waits, notifications, org] = await Promise.all([
        getUpcomingClasses(member.organization_id),
        getMyBookings(member.id),
        getClassSeats(),
        getMyWaitlist(),
        getNotifications(session.user.id),
        getOrg(member.organization_id),
      ]);
      return { classes, bookings, seats, waits, notifications, org };
    },
    [member?.id, member?.organization_id, session?.user.id],
    member ? `classes:${member.id}` : undefined,
    { refetchOnFocus: true },
  );
  const booking = useClassBooking(member?.id, state.data, state.refresh);

  // Classes grouped by local day, in time order.
  const days = useMemo(() => {
    const map = new Map<string, NonNullable<typeof state.data>["classes"]>();
    for (const c of state.data?.classes ?? []) {
      const key = dayKey(new Date(c.starts_at));
      const list = map.get(key);
      if (list) list.push(c);
      else map.set(key, [c]);
    }
    return [...map.values()];
  }, [state.data]);

  const firstBookableId = (state.data?.classes ?? []).find((c) => booking.statusOf(c).label === "Book a spot")?.id;

  const notices = state.data?.notifications.slice(0, 20) ?? [];
  const unread = notices.filter((n) => !n.read_at).length;
  const myCount = (state.data?.classes ?? []).filter((c) => booking.statusOf(c).booked).length;

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={() => {
        void state.refresh();
      }}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      <View style={{ paddingTop: space.md, gap: 4 }}>
        <T variant="h1">Classes</T>
        <T variant="small" tone="muted">
          {state.loading
            ? "Loading the timetable"
            : myCount
              ? `You're booked into ${myCount} ${myCount === 1 ? "class" : "classes"}`
              : "Book a spot in one tap"}
        </T>
      </View>

      {state.loading ? (
        <>
          <Skeleton height={132} />
          <Skeleton height={132} />
        </>
      ) : (
        <>
          {days.length ? (
            days.map((list) => (
              <View key={list[0].id} style={{ gap: space.sm }}>
                <SectionHeader title={dayLabel(list[0].starts_at)} />
                {list.map((c, i) => (
                  <Reveal key={c.id} index={i}>
                    <ClassCard c={c} booking={booking} primary={c.id === firstBookableId} />
                  </Reveal>
                ))}
              </View>
            ))
          ) : (
            <EmptyState
              icon="calendar-outline"
              title="No classes scheduled"
              body="When your gym adds a class it appears here, and you can book it in one tap."
            />
          )}

          <SectionHeader title={unread ? `From your gym · ${unread} new` : "From your gym"} />
          {notices.length ? (
            notices.map((n) => (
              <Card key={n.id}>
                <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Row gap={space.sm} style={{ flex: 1, alignItems: "flex-start" }}>
                    {!n.read_at ? (
                      <View
                        accessibilityLabel="New"
                        style={{ width: 8, height: 8, borderRadius: radius.pill, backgroundColor: color.text, marginTop: 7 }}
                      />
                    ) : null}
                    <T variant="bodyStrong" numberOfLines={2} style={{ flex: 1 }}>
                      {n.title}
                    </T>
                  </Row>
                  <T variant="caption" tone="faint">
                    {shortDate(n.created_at)}
                  </T>
                </Row>
                {n.body ? (
                  <T variant="small" tone="muted" style={{ marginTop: space.xs }}>
                    {n.body}
                  </T>
                ) : null}
                <Row style={{ marginTop: space.md, justifyContent: "space-between" }}>
                  {n.type ? <Chip label={humanise(n.type)} tone="surface" /> : <View />}
                  {!n.read_at ? (
                    <Button
                      label="Mark as read"
                      variant="ghost"
                      compact
                      onPress={async () => {
                        try {
                          await markNotificationRead(n.id);
                          haptic.success();
                          await state.refresh();
                        } catch (e) {
                          Alert.alert("Could not update", e instanceof Error ? e.message : "Try again in a moment.");
                        }
                      }}
                    />
                  ) : null}
                </Row>
              </Card>
            ))
          ) : (
            <EmptyState
              compact
              icon="megaphone-outline"
              title="Nothing from the gym yet"
              body="Announcements, plan updates and payment reminders will appear here."
            />
          )}

          {state.data?.org ? (
            <Card>
              <Row gap={space.md}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.sunken, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="location-outline" size={20} color={color.text} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T variant="bodyStrong" numberOfLines={1}>
                    {state.data.org.name}
                  </T>
                  {state.data.org.address ? (
                    <T variant="small" tone="muted" numberOfLines={2}>
                      {state.data.org.address}
                    </T>
                  ) : null}
                </View>
              </Row>
              {state.data.org.phone ? (
                <Button
                  label={`Call ${state.data.org.phone}`}
                  variant="secondary"
                  icon="call-outline"
                  compact
                  onPress={() => {
                    const tel = state.data?.org?.phone?.replace(/[^\d+]/g, "");
                    if (tel) void Linking.openURL(`tel:${tel}`);
                  }}
                  style={{ marginTop: space.md }}
                />
              ) : null}
            </Card>
          ) : null}
        </>
      )}

      {state.error ? (
        <Card>
          <Row gap={space.sm}>
            <Ionicons name="cloud-offline-outline" size={18} color={color.warning} />
            <T variant="small" tone="warning" style={{ flex: 1 }} accessibilityLiveRegion="polite">
              {state.error}
            </T>
          </Row>
          <Button label="Try again" variant="secondary" compact onPress={() => void state.reload()} style={{ marginTop: space.md }} />
        </Card>
      ) : null}
    </Screen>
  );
}
