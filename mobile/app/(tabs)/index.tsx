import React, { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, { ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useStaffAccess } from "../../src/lib/staff";
import { useAsync } from "../../src/lib/useAsync";
import { haptic, useReducedMotion } from "../../src/lib/feedback";
import {
  addWater,
  getActiveWorkoutPlan,
  getAttendance,
  getClassSeats,
  getInvoices,
  getMeasurements,
  getMemberships,
  getMyBookings,
  getMyWaitlist,
  getOrg,
  getRecentSessions,
  getUpcomingClasses,
  getWaterLog,
  onlinePaymentsEnabled,
  payInvoiceOnline,
} from "../../src/lib/data";
import { dayKey, daysLeft, formatMoney, initials, invoiceBalance, shortDate, streakFrom, weekStrip } from "../../src/lib/format";
import { dailyMissions, progressionFrom, XP_SESSION, XP_VISIT } from "../../src/lib/progression";
import { waterTargetMl, weekProgress } from "../../src/lib/fitness";
import { usePrefs } from "../../src/lib/prefs";
import { useClassBooking } from "../../src/lib/use-class-booking";
import { ClassCard } from "../../src/components/class-card";
import { NumberTicker, toast } from "../../src/components/effects";
import { Button, Card, Chip, EmptyState, ProgressBar, Row, Screen, SectionHeader, Skeleton, T } from "../../src/components/ui";
import { color, font, glass, HIT, inkCard, radius, space, themed } from "../../src/lib/theme";
import { tabBarSpace } from "./_layout";

/**
 * Today answers "what do I do now?" in one glance: the ink card holds today's
 * workout and the week, with the screen's one bright button. Below it, in
 * order of urgency: membership and dues, the next class, quick actions, and
 * progress. XP, level and missions are derived from real sessions and visits.
 */
export default function TodayScreen() {
  const { member, session, unclaimed, signOut, error: authError, refreshMember } = useAuth();
  const staff = useStaffAccess(session?.user.id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { prefs } = usePrefs(member?.id);

  const state = useAsync(
    async () => {
      if (!member) return null;
      const [org, memberships, attendance, plan, classes, bookings, seats, waits, measurements, sessions, water, invoices] =
        await Promise.all([
          getOrg(member.organization_id),
          getMemberships(member.id),
          getAttendance(member.id, 90),
          getActiveWorkoutPlan(member.id),
          getUpcomingClasses(member.organization_id),
          getMyBookings(member.id),
          getClassSeats(),
          getMyWaitlist(),
          getMeasurements(member.id),
          getRecentSessions(member.id, 30),
          getWaterLog(),
          getInvoices(member.id),
        ]);
      return { org, memberships, attendance, plan, classes, bookings, seats, waits, measurements, sessions, water, invoices };
    },
    [member?.id, member?.organization_id],
    member ? `home:${member.id}` : undefined,
    { refetchOnFocus: true },
  );
  const payOnline = useAsync(onlinePaymentsEnabled, []);
  const [paying, setPaying] = useState(false);
  const booking = useClassBooking(member?.id, state.data, state.refresh);

  const view = useMemo(() => {
    const d = state.data;
    if (!d) return null;
    const today = dayKey();

    const active = d.memberships.find((m) => m.status === "active") ?? d.memberships[0] ?? null;
    const left = active ? daysLeft(active.end_date) : null;
    const visitsThisMonth = d.attendance.filter((a) => a.check_in.slice(0, 7) === today.slice(0, 7)).length;

    const latest = d.measurements[0] ?? null;
    const previous = d.measurements[1] ?? null;
    const weightDelta =
      latest?.weight_kg != null && previous?.weight_kg != null ? Number(latest.weight_kg) - Number(previous.weight_kg) : null;

    // Dues are invoice totals minus payments the gym has verified. No invoices
    // at all is a different answer from "nothing owed".
    const billed = d.invoices.filter((i) => i.status !== "void");
    const outstanding = billed.reduce((sum, i) => sum + invoiceBalance(i), 0);
    // shortcut: pays the oldest open invoice, one at a time; a "pay all" needs one order across invoices.
    const payNext = [...billed].sort((a, b) => a.issued_on.localeCompare(b.issued_on)).find((i) => invoiceBalance(i) > 0) ?? null;

    const completedDays = d.sessions.filter((s) => s.completed_at != null).map((s) => s.performed_on);
    const visitDays = d.attendance.map((a) => a.check_in.slice(0, 10));
    const trainedToday = completedDays.includes(today);
    const waterToday = d.water?.[today] ?? 0;
    const waterGoal = waterTargetMl(latest?.weight_kg != null ? Number(latest.weight_kg) : null, trainedToday);
    const week = weekStrip(today, completedDays, visitDays);

    return {
      active,
      left,
      streak: streakFrom(d.attendance.map((a) => a.check_in)),
      week,
      weeklyGoal: weekProgress(week.filter((w) => w.trained).length, prefs?.daysPerWeek ?? 3),
      visitsThisMonth,
      latest,
      weightDelta,
      nextClass: d.classes[0] ?? null,
      billedCount: billed.length,
      outstanding,
      payNext,
      exerciseCount: d.plan?.exercises.length ?? 0,
      progression: progressionFrom({ completedSessionDays: completedDays, visitDays }),
      missions: dailyMissions({
        hasPlan: !!d.plan,
        trainedToday,
        visitedToday: visitDays.includes(today),
        waterMl: waterToday,
        waterGoalMl: waterGoal,
        mealsLoggedToday: 0,
        mealsTarget: 0,
      }),
      waterToday,
      waterGoal,
      trainedToday,
    };
  }, [state.data, prefs?.daysPerWeek]);

  const currency = state.data?.org?.currency ?? "INR";

  // An owner or coach with no member record runs the gym from the Gym tab.
  if (!member && staff) return <Redirect href="/gym" />;

  if (unclaimed) {
    return (
      <Screen>
        <T variant="h1" style={{ paddingTop: space.xxl }}>
          Almost there
        </T>
        <EmptyState
          icon="link-outline"
          title="Your gym has not linked this email yet"
          body="You are signed in, but we could not link exactly one gym membership to this email. Ask the front desk to check the email on your profile, then tap Check again. If you use another email with your gym, sign out and use that one."
          action="Check again"
          onAction={() => void refreshMember()}
        />
        <Button
          label="I run a gym: set it up"
          variant="secondary"
          icon="business-outline"
          onPress={() => router.push("/setup-gym")}
        />
        <Button label="Sign out" variant="ghost" icon="log-out-outline" onPress={() => void signOut()} />
      </Screen>
    );
  }

  if (!member && authError) {
    return (
      <Screen>
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load your membership"
          body={authError}
          action="Try again"
          onAction={() => void refreshMember()}
        />
      </Screen>
    );
  }

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={() => {
        void state.refresh();
      }}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      <Row style={{ paddingTop: space.md, justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="caption" tone="faint" numberOfLines={1}>
            {`${greeting()} · ${todayLabel()}`}
          </T>
          <T variant="h1" numberOfLines={1}>
            {member ? member.first_name : "Today"}
          </T>
        </View>
        {member ? (
          <Row gap={space.sm}>
            <Pressable
              onPress={() => router.push("/chat")}
              accessibilityRole="button"
              accessibilityLabel="Open gym chat"
              style={({ pressed }) => [s.avatar, { backgroundColor: color.sunken }, pressed ? { opacity: 0.7 } : null]}
            >
              <Ionicons name="chatbubbles-outline" size={18} color={color.text} />
            </Pressable>
            <Pressable
              onPress={() => router.push("/profile")}
              accessibilityRole="button"
              accessibilityLabel="Open your profile"
              style={({ pressed }) => [s.avatar, pressed ? { opacity: 0.7 } : null]}
            >
              <T variant="smallStrong" style={{ color: color.onAccent }}>
                {initials(member.first_name, member.last_name)}
              </T>
            </Pressable>
          </Row>
        ) : null}
      </Row>

      {member && member.status !== "active" ? (
        <Card style={{ backgroundColor: color.warningSoft, boxShadow: "none" }}>
          <Row gap={space.sm} style={{ alignItems: "flex-start" }}>
            <Ionicons name="lock-closed-outline" size={18} color={color.warning} />
            <T variant="small" tone="warning" style={{ flex: 1 }}>
              {member.status === "suspended"
                ? "Your gym has suspended this membership record. You can still see your history; please speak to the front desk before training."
                : "This membership record is archived. Your history stays readable; ask the front desk if you are rejoining."}
            </T>
          </Row>
        </Card>
      ) : null}

      {state.loading ? (
        <>
          <Skeleton height={248} style={{ borderRadius: radius.lg }} />
          <Skeleton height={96} style={{ borderRadius: radius.lg }} />
          <Skeleton height={120} style={{ borderRadius: radius.lg }} />
        </>
      ) : (
        <>
          {/* The ink card: today's workout and the week. The one bright button on the screen. */}
          <View style={s.hero}>
            <Row style={{ justifyContent: "space-between" }}>
              <T variant="caption" tone="onInkMuted">
                {view?.trainedToday ? "Done today" : "Today's workout"}
              </T>
              <Row gap={4}>
                <Ionicons name={view?.streak ? "flame" : "flame-outline"} size={15} color={view?.streak ? color.flame : color.onInkMuted} />
                <T variant="caption" tone={view?.streak ? "onInk" : "onInkMuted"}>
                  {view?.streak ? `${view.streak} day streak` : "No streak yet"}
                </T>
              </Row>
            </Row>
            {state.data?.plan ? (
              <>
                <T variant="h2" tone="onInk" numberOfLines={2} style={{ marginTop: space.xs }}>
                  {state.data.plan.plan.name}
                </T>
                <T variant="small" tone="onInkMuted" numberOfLines={1}>
                  {view?.exerciseCount ?? 0} exercises
                  {state.data.plan.plan.goal ? ` · ${state.data.plan.plan.goal}` : ""}
                </T>
                <Button
                  label={view?.trainedToday ? "Train again" : "Start workout"}
                  icon="play"
                  variant="volt"
                  shine={!view?.trainedToday}
                  onPress={() => router.push("/workout")}
                  style={{ marginTop: space.lg }}
                />
              </>
            ) : (
              <>
                <T variant="h2" tone="onInk" style={{ marginTop: space.xs }}>
                  No plan yet
                </T>
                <T variant="small" tone="onInkMuted">
                  Your coach assigns your plan. Until then, book a class or log a run.
                </T>
                <Button label="See classes" icon="calendar-outline" variant="volt" onPress={() => router.push("/classes")} style={{ marginTop: space.lg }} />
              </>
            )}

            {/* This week, Monday first: a filled day is a workout, a ring is a gym visit. */}
            {view ? (
              <View style={s.weekWrap}>
                <Row style={{ justifyContent: "space-between" }}>
                  <T variant="smallStrong" tone="onInk">
                    {view.weeklyGoal.progress >= 1 ? "Week goal met" : `${view.weeklyGoal.done} of ${view.weeklyGoal.goal} workouts this week`}
                  </T>
                </Row>
                <View
                  style={s.week}
                  accessible
                  accessibilityLabel={`This week: ${view.week.filter((w) => w.trained).length} workouts, ${view.week.filter((w) => w.visited && !w.trained).length} other gym visits`}
                >
                  {view.week.map((w, i) => (
                    <Animated.View key={w.day} style={s.weekDay} entering={reduced ? undefined : ZoomIn.delay(120 + i * 45).springify().damping(14)}>
                      <T variant="caption" tone={w.isToday ? "onInk" : "onInkMuted"} style={w.isToday ? { fontFamily: font.semi } : null}>
                        {w.letter}
                      </T>
                      <View
                        style={[
                          s.weekDot,
                          w.trained ? s.weekTrained : w.visited ? s.weekVisited : null,
                          w.isToday && !w.trained ? s.weekToday : null,
                          w.isFuture ? { opacity: 0.4 } : null,
                        ]}
                      >
                        {w.trained ? <Ionicons name="checkmark" size={15} color={color.onVolt} /> : null}
                      </View>
                    </Animated.View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          {/* Membership: quiet while fine, louder when it needs action. */}
          <Card>
            {view?.active ? (
              <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ flex: 1, paddingRight: space.md, gap: 2 }}>
                  <T variant="caption" tone="faint">
                    Membership
                  </T>
                  <T variant="bodyStrong" numberOfLines={1}>
                    {view.active.plan_name ?? "Membership"}
                  </T>
                  <T variant="small" tone={view.left != null && view.left < 7 ? "warning" : "muted"}>
                    {view.left == null
                      ? "No end date on file"
                      : view.left < 0
                        ? `Ended ${shortDate(view.active.end_date)}`
                        : `Renews ${shortDate(view.active.end_date)}`}
                  </T>
                </View>
                {view.left != null && view.left >= 0 ? (
                  <View style={{ alignItems: "flex-end" }}>
                    <NumberTicker value={view.left} variant="h1" tone={view.left < 7 ? "warning" : "text"} />
                    <T variant="caption" tone="faint">
                      {view.left === 1 ? "day left" : "days left"}
                    </T>
                  </View>
                ) : view.active.status !== "active" ? (
                  <Chip label={view.active.status} tone="warning" />
                ) : null}
              </Row>
            ) : (
              <Row gap={space.md}>
                <View style={s.noPlanIcon}>
                  <Ionicons name="card-outline" size={18} color={color.text} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="bodyStrong">No membership yet</T>
                  <T variant="small" tone="muted">
                    The front desk starts one; it shows here with its dates.
                  </T>
                </View>
              </Row>
            )}
            {view && view.billedCount > 0 ? (
              <View style={s.dues}>
                <Row style={{ justifyContent: "space-between" }}>
                  <T variant="small" tone="muted">
                    Dues
                  </T>
                  {view.outstanding > 0 ? (
                    <Chip label={`${formatMoney(view.outstanding, currency)} due`} tone="warning" />
                  ) : (
                    <Chip label="All paid" tone="success" icon="checkmark" />
                  )}
                </Row>
                {view.payNext && payOnline.data ? (
                  <Button
                    label={`Pay ${formatMoney(invoiceBalance(view.payNext), currency)} online`}
                    icon="card-outline"
                    variant="secondary"
                    compact
                    loading={paying}
                    style={{ marginTop: space.md }}
                    onPress={async () => {
                      setPaying(true);
                      try {
                        await payInvoiceOnline(view.payNext!);
                        state.reload();
                      } catch (e) {
                        Alert.alert("Payment", e instanceof Error ? e.message : String(e));
                      } finally {
                        setPaying(false);
                      }
                    }}
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          {view?.nextClass ? (
            <>
              <SectionHeader title="Next class" action="All classes" onAction={() => router.push("/classes")} />
              <ClassCard c={view.nextClass} booking={booking} showDay />
            </>
          ) : null}

          <SectionHeader title="Quick log" />
          <View style={s.grid}>
            <Tile
              icon="water-outline"
              title="Water"
              detail={`${((view?.waterToday ?? 0) / 1000).toFixed(1)} of ${((view?.waterGoal ?? 2000) / 1000).toFixed(1)} L`}
              hint="Tap to add 250 ml"
              onPress={async () => {
                haptic.tap();
                await addWater(250);
                toast("+250 ml water");
                await state.refresh();
              }}
            >
              <ProgressBar progress={view && view.waterGoal > 0 ? Math.min(1, view.waterToday / view.waterGoal) : 0} style={{ height: 6 }} />
            </Tile>
            <Tile icon="camera-outline" title="Meal" detail="Scan or type it" onPress={() => router.push("/scan")} />
            <Tile icon="walk-outline" title="Run" detail="Track it with GPS" onPress={() => router.push("/run")} />
            <Tile icon="person-outline" title="Coach" detail="Your plan and trainer" onPress={() => router.push("/coach")} />
          </View>

          {/* Progress: level, two figures, today's missions. */}
          {view ? (
            <>
              <SectionHeader title="Progress" />
              <Card>
                <Row style={{ justifyContent: "space-between", alignItems: "baseline" }}>
                  <T variant="bodyStrong">
                    Level {view.progression.levelIndex + 1} · {view.progression.levelName}
                  </T>
                  <NumberTicker value={view.progression.xp} format={(n) => `${Math.round(n).toLocaleString()} XP`} variant="small" tone="muted" />
                </Row>
                <ProgressBar progress={view.progression.levelProgress} style={{ marginTop: space.md }} />
                <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
                  {view.progression.xpToNext != null
                    ? `${view.progression.xpToNext.toLocaleString()} XP to the next level. ${XP_SESSION} per workout, ${XP_VISIT} per visit.`
                    : "Top level reached"}
                </T>

                <Row gap={space.md} style={{ marginTop: space.lg }}>
                  <Figure label="Visits this month" value={String(view.visitsThisMonth)} />
                  <Figure
                    label="Weight"
                    value={view.latest?.weight_kg != null ? `${Number(view.latest.weight_kg)} kg` : "—"}
                    note={
                      view.weightDelta != null && Math.abs(view.weightDelta) >= 0.1
                        ? `${view.weightDelta < 0 ? "Down" : "Up"} ${Math.abs(view.weightDelta).toFixed(1)} kg`
                        : undefined
                    }
                  />
                </Row>

                {view.missions.length ? (
                  <View style={{ marginTop: space.lg, gap: space.md }}>
                    <T variant="smallStrong" tone="muted">
                      Today's missions
                    </T>
                    {view.missions.map((m) => (
                      <Row key={m.key} gap={space.sm}>
                        <Ionicons
                          name={m.done ? "checkmark-circle" : "ellipse-outline"}
                          size={22}
                          color={m.done ? color.success : color.lineStrong}
                        />
                        <T variant="small" tone={m.done ? "muted" : "text"} style={[{ flex: 1 }, m.done ? { textDecorationLine: "line-through" } : null]}>
                          {m.label}
                        </T>
                      </Row>
                    ))}
                  </View>
                ) : null}
              </Card>
            </>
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
          <Button label="Try again" variant="secondary" compact onPress={state.reload} style={{ marginTop: space.md }} />
        </Card>
      ) : null}
    </Screen>
  );
}

/** A quick-log tile: icon, name, one line of detail. Two per row. */
function Tile({
  icon,
  title,
  detail,
  hint,
  onPress,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  hint?: string;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityHint={hint}
      style={({ pressed }) => [s.tile, pressed ? { transform: [{ scale: 0.98 }], opacity: 0.85 } : null]}
    >
      <View style={s.tileIcon}>
        <Ionicons name={icon} size={20} color={color.text} />
      </View>
      <View style={{ gap: 2 }}>
        <T variant="bodyStrong">{title}</T>
        <T variant="caption" tone="muted" numberOfLines={1}>
          {detail}
        </T>
      </View>
      {children}
    </Pressable>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <View style={s.figure}>
      <T variant="caption" tone="faint" numberOfLines={1}>
        {label}
      </T>
      <T variant="h3" numberOfLines={1} style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </T>
      {note ? (
        <T variant="caption" tone="muted" numberOfLines={1}>
          {note}
        </T>
      ) : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  noPlanIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.sunken,
  },
  avatar: {
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    backgroundColor: color.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    ...inkCard,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: space.xl,
    gap: 2,
  },
  weekWrap: {
    marginTop: space.xl,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
    gap: space.md,
  },
  week: { flexDirection: "row", justifyContent: "space-between" },
  weekDay: { alignItems: "center", gap: 6 },
  weekDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  weekTrained: { backgroundColor: color.volt },
  weekVisited: { backgroundColor: "transparent", borderWidth: 2, borderColor: color.volt },
  weekToday: { borderWidth: 1.5, borderColor: color.onInk },
  dues: {
    marginTop: space.md,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.lineStrong,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  tile: {
    flexGrow: 1,
    flexBasis: "45%",
    minHeight: 120,
    ...glass.pane,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: space.lg,
    gap: space.md,
  },
  tileIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: color.sunken,
    alignItems: "center",
    justifyContent: "center",
  },
  figure: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.sunken,
  },
}));

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 5 ? "Hi" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function todayLabel(now = new Date()) {
  return now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
}
