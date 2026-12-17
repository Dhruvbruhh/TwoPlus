import React, { useEffect, useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import { haptic } from "../../src/lib/feedback";
import {
  bookClass,
  cancelBooking,
  getActiveDietPlan,
  getActiveWorkoutPlan,
  getClassSeats,
  getMyWaitlist,
  setWaiting,
  getMyBookings,
  getRecentSessions,
  getRecentSets,
  getUpcomingClasses,
} from "../../src/lib/data";
import { musclesWorked } from "../../src/lib/muscles";
import {
  isNetworkError,
  readOutbox,
  withPendingBooking,
  writeOutbox,
  type OutboxItem,
  type PendingBooking,
} from "../../src/lib/outbox";
import { MuscleBody } from "../../src/components/MuscleBody";
import { VolumeBars } from "../../src/components/charts";
import { kgToDisplay, roundWeight, topLifts, volumeOf } from "../../src/lib/fitness";
import { usePrefs } from "../../src/lib/prefs";
import { clockTime, humanise, shortDate } from "../../src/lib/format";
import {
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  Row,
  Screen,
  SectionHeader,
  Segmented,
  Skeleton,
  T,
} from "../../src/components/ui";
import { color, space } from "../../src/lib/theme";
import { tabBarSpace } from "./_layout";

type Pane = "plan" | "history" | "muscles" | "classes" | "diet";

const PANES: { key: Pane; label: string }[] = [
  { key: "plan", label: "Plan" },
  { key: "history", label: "History" },
  { key: "muscles", label: "Muscles" },
  { key: "classes", label: "Classes" },
  { key: "diet", label: "Diet" },
];

/**
 * Train holds everything the coach has assigned plus the member's own record.
 * Four panes rather than four tabs: they are all "training", and a segmented
 * control keeps the bottom bar at five destinations.
 */
export default function TrainScreen() {
  const { member } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { prefs } = usePrefs(member?.id);
  const imperial = prefs?.units === "lb";
  const unit = imperial ? "lb" : "kg";
  const [pane, setPane] = useState<Pane>("plan");
  const [busyClass, setBusyClass] = useState<string | null>(null);
  // Booking and cancellation requests queued offline, per member.
  const [pending, setPending] = useState<OutboxItem[]>([]);

  useEffect(() => {
    if (member) void readOutbox(member.id).then(setPending);
  }, [member?.id]);

  const state = useAsync(
    async () => {
      if (!member) return null;
      const [plan, diet, sessions, classes, bookings, seats, recentSets, waits] = await Promise.all([
        getActiveWorkoutPlan(member.id),
        getActiveDietPlan(member.id),
        getRecentSessions(member.id, 40),
        getUpcomingClasses(member.organization_id),
        getMyBookings(member.id),
        getClassSeats(),
        getRecentSets(member.id, 20),
        getMyWaitlist(),
      ]);
      return { plan, diet, sessions, classes, bookings, seats, recentSets, waits };
    },
    [member?.id, member?.organization_id],
    member ? `train:${member.id}` : undefined,
    { refetchOnFocus: true },
  );

  const muscleVol = useMemo(() => musclesWorked(state.data?.recentSets ?? []), [state.data]);

  // Progress is read from the same sets the rest of Train uses: one series of
  // bars per completed session (heaviest 8, oldest first), plus the member's
  // strongest lifts. Today's in-progress session is excluded so a half-logged
  // workout never looks like a drop.
  const progress = useMemo(() => {
    const sets = state.data?.recentSets ?? [];
    const sessions = state.data?.sessions ?? [];
    const completed = sessions.filter((s) => s.completed_at != null).slice(0, 8).reverse();
    const points = completed.map((s) => ({
      label: shortDate(s.performed_on),
      // Volume is stored in kilograms; the axis reads in the member's unit.
      value: roundWeight(kgToDisplay(volumeOf(sets.filter((r) => r.session_id === s.id)), imperial), imperial),
    }));
    return { points, lifts: topLifts(sets) };
  }, [state.data, imperial]);

  const bookedIds = useMemo(
    () => new Set((state.data?.bookings ?? []).filter((b) => b.status === "booked").map((b) => b.class_id)),
    [state.data],
  );

  const requestedIds = useMemo(
    () => new Set(pending.filter((p): p is PendingBooking => p.kind === "class-book").map((p) => p.classId)),
    [pending],
  );
  const cancelRequestedIds = useMemo(
    () => new Set(pending.filter((p): p is PendingBooking => p.kind === "class-cancel").map((p) => p.classId)),
    [pending],
  );

  // One filled action on this pane: the next class that can actually be booked.
  const firstBookableId = useMemo(
    () =>
      (state.data?.classes ?? []).find((c) => {
        const taken = state.data?.seats[c.id] ?? 0;
        const full = c.capacity != null && taken >= c.capacity;
        return !full && !bookedIds.has(c.id) && !requestedIds.has(c.id) && !cancelRequestedIds.has(c.id);
      })?.id,
    [state.data, bookedIds, requestedIds, cancelRequestedIds],
  );

  /** Days in the plan, in the order the coach wrote them. */
  const days = useMemo(() => {
    const list = state.data?.plan?.exercises ?? [];
    const map = new Map<string, typeof list>();
    for (const ex of list) {
      const key = ex.day_label ?? "Every day";
      const bucket = map.get(key);
      if (bucket) bucket.push(ex);
      else map.set(key, [ex]);
    }
    return [...map.entries()];
  }, [state.data]);

  async function toggleClass(classId: string) {
    if (!member) return;
    const cls = state.data?.classes.find((c) => c.id === classId);
    const booked = bookedIds.has(classId);

    // A request still waiting to send is withdrawn locally: nothing has
    // reached the gym yet, so there is nothing to cancel there.
    if (requestedIds.has(classId)) {
      const next = (await readOutbox(member.id)).filter((p) => !(p.kind === "class-book" && p.classId === classId));
      await writeOutbox(member.id, next);
      setPending(next);
      haptic.selection();
      return;
    }

    setBusyClass(classId);
    try {
      if (booked) await cancelBooking(classId);
      else await bookClass(classId);
      haptic.success();
      await state.refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Try again in a moment.";
      if (isNetworkError(message) && cls) {
        const next = withPendingBooking(
          await readOutbox(member.id),
          { classId, className: cls.name, startsAt: cls.starts_at },
          booked ? "class-cancel" : "class-book",
        );
        await writeOutbox(member.id, next);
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

  // Never queued offline: a place in line is only real once the gym has it.
  async function toggleWaiting(classId: string, join: boolean) {
    setBusyClass(classId);
    try {
      await setWaiting(classId, join);
      haptic.success();
    } catch (e) {
      haptic.warning();
      const message = e instanceof Error ? e.message : "Try again in a moment.";
      Alert.alert(
        join ? "Could not join the waitlist" : "Could not leave the waitlist",
        isNetworkError(message) ? "You are offline. Try again when you reconnect." : message,
      );
    }
    // Refresh on failure too: "still has seats" means this list is out of date.
    await state.refresh();
    setBusyClass(null);
  }

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={() => {
        void state.refresh();
      }}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      <View style={{ paddingTop: space.md }}>
        <T variant="h1">Train</T>
      </View>

      <Card onPress={() => router.push("/coach")} accessibilityLabel="Open your coach">
        <Row style={{ justifyContent: "space-between" }}>
          <Row gap={space.sm} style={{ flex: 1 }}>
            <Ionicons name="person-outline" size={20} color={color.accentText} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Your coach</T>
              <T variant="small" tone="muted">Trainer, contact and insights</T>
            </View>
          </Row>
          <Ionicons name="chevron-forward" size={18} color={color.textFaint} />
        </Row>
      </Card>

      <Segmented items={PANES} value={pane} onChange={setPane} />

      {state.loading ? (
        <Skeleton height={180} />
      ) : pane === "plan" ? (
        state.data?.plan ? (
          <>
            <Card>
              <T variant="h2">{state.data.plan.plan.name}</T>
              {state.data.plan.plan.goal ? (
                <Chip label={humanise(state.data.plan.plan.goal)} tone="accent" />
              ) : null}
              {state.data.plan.plan.description ? (
                <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
                  {state.data.plan.plan.description}
                </T>
              ) : null}
              <Button
                label="Start workout"
                icon="play"
                onPress={() => router.push("/workout")}
                style={{ marginTop: space.lg }}
              />
            </Card>

            {days.map(([day, exercises]) => (
              <View key={day} style={{ gap: space.sm }}>
                <SectionHeader title={day} />
                {exercises.map((ex) => (
                  <Card key={ex.id}>
                    <Row style={{ justifyContent: "space-between" }}>
                      <T variant="bodyStrong" numberOfLines={2} style={{ flex: 1, paddingRight: space.sm }}>
                        {ex.exercise_name}
                      </T>
                      <T variant="small" tone="muted">
                        {[ex.sets ? `${ex.sets} sets` : null, ex.reps ? `${ex.reps} reps` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </T>
                    </Row>
                    {ex.rest_seconds ? (
                      <T variant="caption" tone="faint" style={{ marginTop: 4 }}>
                        Rest {ex.rest_seconds}s
                      </T>
                    ) : null}
                    {ex.instructions ? (
                      <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
                        {ex.instructions}
                      </T>
                    ) : null}
                  </Card>
                ))}
              </View>
            ))}
          </>
        ) : (
          <EmptyState
            icon="barbell-outline"
            title="No plan yet"
            body="Your coach has not assigned a workout plan. Pull down to check again."
          />
        )
      ) : pane === "history" ? (
        state.data?.sessions.length ? (
          <>
            {progress.points.length > 1 ? (
              <Card>
                <Row style={{ justifyContent: "space-between", alignItems: "baseline" }}>
                  <T variant="bodyStrong">Volume</T>
                  <T variant="caption" tone="faint">
                    reps × weight
                  </T>
                </Row>
                <View style={{ marginTop: space.md }}>
                  <VolumeBars points={progress.points} unit={unit} />
                </View>
                <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
                  Total load per completed session, most recent on the right.
                </T>
              </Card>
            ) : null}

            {progress.lifts.length ? (
              <Card>
                <T variant="bodyStrong">Strongest lifts</T>
                <T variant="caption" tone="faint" style={{ marginTop: 2 }}>
                  Best estimated one-rep max from your logged sets.
                </T>
                <View style={{ marginTop: space.md, gap: space.sm }}>
                  {progress.lifts.map((l) => (
                    <Row key={l.exercise} style={{ justifyContent: "space-between", alignItems: "center" }}>
                      <T variant="small" numberOfLines={1} style={{ flex: 1, paddingRight: space.sm }}>
                        {l.exercise}
                      </T>
                      <T variant="smallStrong" style={{ fontVariant: ["tabular-nums"] }}>
                        {roundWeight(kgToDisplay(l.bestOneRm, imperial), imperial)} {unit}
                      </T>
                    </Row>
                  ))}
                </View>
              </Card>
            ) : null}

            <SectionHeader title="Sessions" />
            {state.data.sessions.map((s) => {
              const sets = (state.data?.recentSets ?? []).filter((r) => r.session_id === s.id);
              const volume = volumeOf(sets);
              return (
                <Card key={s.id}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{shortDate(s.performed_on)}</T>
                      <T variant="small" tone="muted" style={{ marginTop: 2 }}>
                        {[
                          s.duration_minutes ? `${s.duration_minutes} min` : null,
                          sets.length ? `${sets.length} ${sets.length === 1 ? "set" : "sets"}` : null,
                          volume > 0
                            ? `${Math.round(roundWeight(kgToDisplay(volume, imperial), imperial)).toLocaleString()} ${unit} moved`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || (s.completed_at ? "completed" : "in progress")}
                      </T>
                    </View>
                    {s.completed_at ? (
                      <Chip label="Done" tone="success" icon="checkmark" />
                    ) : (
                      <Chip label="Open" tone="warning" />
                    )}
                  </Row>
                  {s.note ? (
                    <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
                      {s.note}
                    </T>
                  ) : null}
                </Card>
              );
            })}
          </>
        ) : (
          <EmptyState
            icon="time-outline"
            title="No sessions yet"
            body="Your first logged workout will show up here with its duration, volume and notes."
          />
        )
      ) : pane === "muscles" ? (
        muscleVol.length ? (
          <Card>
            <T variant="h2">Last 20 sessions</T>
            <T variant="small" tone="muted" style={{ marginTop: 2 }}>
              Where your training volume went. Brighter means more work.
            </T>
            <View style={{ marginTop: space.lg }}>
              <MuscleBody volumes={muscleVol} />
            </View>
            <View style={{ marginTop: space.lg, gap: space.sm }}>
              {muscleVol.map((m) => (
                <Row key={m.group} style={{ justifyContent: "space-between" }}>
                  <T variant="small">{humanise(m.group)}</T>
                  <T variant="small" tone="muted">
                    {m.sets} {m.sets === 1 ? "set" : "sets"}
                  </T>
                </Row>
              ))}
            </View>
          </Card>
        ) : (
          <EmptyState
            icon="body-outline"
            title="No muscle data yet"
            body="Log some workouts and this maps which muscle groups you have trained."
          />
        )
      ) : pane === "classes" ? (
        state.data?.classes.length ? (
          state.data.classes.map((c) => {
            const booked = bookedIds.has(c.id);
            const requested = requestedIds.has(c.id);
            const cancelRequested = cancelRequestedIds.has(c.id);
            const taken = state.data?.seats[c.id] ?? 0;
            const full = c.capacity != null && taken >= c.capacity && !booked && !requested;
            const place = booked ? 0 : (state.data?.waits?.[c.id] ?? 0);
            const canJoin = full && !place && !!state.data?.waits;
            return (
              <Card key={c.id}>
                <Row style={{ justifyContent: "space-between" }}>
                  <View style={{ flex: 1, paddingRight: space.sm }}>
                    <T variant="bodyStrong">{c.name}</T>
                    <T variant="small" tone="muted" style={{ marginTop: 2 }}>
                      {shortDate(c.starts_at)} · {clockTime(c.starts_at)}
                      {c.duration_minutes ? ` · ${c.duration_minutes} min` : ""}
                    </T>
                    {c.capacity != null ? (
                      <T variant="caption" tone="faint" style={{ marginTop: 4 }}>
                        {taken} of {c.capacity} booked
                        {place ? ` · you are number ${place} on the waitlist` : ""}
                      </T>
                    ) : null}
                  </View>
                  {booked ? (
                    <Chip label="Booked" tone="success" />
                  ) : requested ? (
                    <Chip label="Requested" tone="warning" />
                  ) : cancelRequested ? (
                    <Chip label="Cancelling" tone="warning" />
                  ) : null}
                </Row>
                <Button
                  label={
                    requested
                      ? "Cancel request"
                      : booked
                        ? "Cancel booking"
                        : place
                          ? "Leave waitlist"
                          : canJoin
                            ? "Join waitlist"
                            : full
                              ? "Class full"
                              : "Book a spot"
                  }
                  variant={c.id === firstBookableId ? "primary" : "secondary"}
                  compact
                  disabled={full && !place && !canJoin}
                  loading={busyClass === c.id}
                  onPress={() => (place || canJoin ? toggleWaiting(c.id, !place) : toggleClass(c.id))}
                  style={{ marginTop: space.md }}
                />
                {requested ? (
                  <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
                    Waiting to send. Your seat is not held until the gym confirms.
                  </T>
                ) : cancelRequested ? (
                  <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
                    Waiting to send. The seat stays yours until your gym confirms the cancellation.
                  </T>
                ) : null}
              </Card>
            );
          })
        ) : (
          <EmptyState
            icon="calendar-outline"
            title="No upcoming classes"
            body="When your gym schedules a class it will appear here, and you can book it in one tap."
          />
        )
      ) : state.data?.diet ? (
        <>
          <Card>
            <Row style={{ justifyContent: "space-between" }}>
              <T variant="h2" style={{ flex: 1 }}>
                {state.data.diet.plan.name}
              </T>
              <Ionicons name="nutrition-outline" size={20} color={color.accentText} />
            </Row>
            {state.data.diet.plan.description ? (
              <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
                {state.data.diet.plan.description}
              </T>
            ) : null}
            {state.data.diet.plan.target_calories ? (
              <Row gap={space.lg} style={{ marginTop: space.lg }}>
                {[
                  { label: "Kcal", v: state.data.diet.plan.target_calories, unit: "" },
                  { label: "Protein", v: state.data.diet.plan.target_protein_g, unit: "g" },
                  { label: "Carbs", v: state.data.diet.plan.target_carbs_g, unit: "g" },
                  { label: "Fat", v: state.data.diet.plan.target_fat_g, unit: "g" },
                ]
                  .filter((x) => x.v)
                  .map((x) => (
                    <View key={x.label} style={{ flex: 1 }}>
                      <T variant="caption" tone="faint">
                        {x.label}
                      </T>
                      <T variant="bodyStrong">{x.v}{x.unit}</T>
                    </View>
                  ))}
              </Row>
            ) : null}
          </Card>

          {state.data.diet.meals.map((meal) => (
            <Card key={meal.id}>
              <Row style={{ justifyContent: "space-between" }}>
                <T variant="bodyStrong">{meal.name}</T>
                {meal.timing ? <Chip label={humanise(meal.timing)} tone="surface" /> : null}
              </Row>
              <View style={{ marginTop: space.md, gap: space.sm }}>
                {meal.diet_meal_items.map((item, i) => (
                  <View key={item.id}>
                    {i > 0 ? <Divider /> : null}
                    <Row style={{ justifyContent: "space-between", paddingTop: i > 0 ? space.sm : 0 }}>
                      <T variant="small" style={{ flex: 1, paddingRight: space.sm }}>
                        {item.food_item}
                      </T>
                      {item.portion ? (
                        <T variant="small" tone="muted">
                          {item.portion}
                        </T>
                      ) : null}
                    </Row>
                  </View>
                ))}
              </View>
              {meal.coach_notes ? (
                <T variant="caption" tone="faint" style={{ marginTop: space.md }}>
                  {meal.coach_notes}
                </T>
              ) : null}
            </Card>
          ))}
        </>
      ) : (
        <EmptyState
          icon="nutrition-outline"
          title="No diet plan yet"
          body="A nutrition plan from your coach will show up here with goals and meals."
        />
      )}

      {state.error ? (
        <Card>
          <T variant="small" tone="warning" accessibilityLiveRegion="polite">
            {state.error}
          </T>
          <Button label="Try again" variant="secondary" compact onPress={state.reload} style={{ marginTop: space.md }} />
        </Card>
      ) : null}
    </Screen>
  );
}
