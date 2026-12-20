import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import {
  getActiveWorkoutPlan,
  getRecentSessions,
  getRecentSets,
} from "../../src/lib/data";
import {
  exercisesFor,
  MUSCLE_LABEL,
  musclesWorked,
  SUGGESTED,
  type MuscleGroup,
} from "../../src/lib/muscles";
import { Body3D } from "../../src/components/Body3D";
import { VolumeBars } from "../../src/components/charts";
import {
  kgToDisplay,
  roundWeight,
  topLifts,
  volumeOf,
} from "../../src/lib/fitness";
import { usePrefs } from "../../src/lib/prefs";
import { humanise, shortDate } from "../../src/lib/format";
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Row,
  Screen,
  SectionHeader,
  Segmented,
  Skeleton,
  T,
} from "../../src/components/ui";
import { color, HIT, inkCard, radius, space } from "../../src/lib/theme";
import { tabBarSpace } from "./_layout";

type Pane = "plan" | "history" | "muscles";

const PANES: { key: Pane; label: string }[] = [
  { key: "plan", label: "Plan" },
  { key: "history", label: "History" },
  { key: "muscles", label: "Muscles" },
];

/**
 * Train: the plan the coach assigned, the member's own record, and where the
 * work went. Classes moved to their own tab and the diet plan to Food.
 */
export default function TrainScreen() {
  const { member } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { prefs } = usePrefs(member?.id);
  const imperial = prefs?.units === "lb";
  const unit = imperial ? "lb" : "kg";
  const [pane, setPane] = useState<Pane>("plan");
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [pickedFrom, setPickedFrom] = useState<"body" | "list">("body");
  const state = useAsync(
    async () => {
      if (!member) return null;
      const [plan, sessions, recentSets] = await Promise.all([
        getActiveWorkoutPlan(member.id),
        getRecentSessions(member.id, 40),
        getRecentSets(member.id, 20),
      ]);
      return { plan, sessions, recentSets };
    },
    [member?.id, member?.organization_id],
    member ? `train:${member.id}` : undefined,
    { refetchOnFocus: true },
  );

  const muscleVol = useMemo(
    () => musclesWorked(state.data?.recentSets ?? []),
    [state.data],
  );

  // Progress is read from the same sets the rest of Train uses: one series of
  // bars per completed session (heaviest 8, oldest first), plus the member's
  // strongest lifts. Today's in-progress session is excluded so a half-logged
  // workout never looks like a drop.
  const progress = useMemo(() => {
    const sets = state.data?.recentSets ?? [];
    const sessions = state.data?.sessions ?? [];
    const completed = sessions
      .filter((s) => s.completed_at != null)
      .slice(0, 8)
      .reverse();
    const points = completed.map((s) => ({
      label: shortDate(s.performed_on),
      // Volume is stored in kilograms; the axis reads in the member's unit.
      value: roundWeight(
        kgToDisplay(
          volumeOf(sets.filter((r) => r.session_id === s.id)),
          imperial,
        ),
        imperial,
      ),
    }));
    return { points, lifts: topLifts(sets) };
  }, [state.data, imperial]);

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

  const panel = muscle ? (
    <MusclePanel
      group={muscle}
      sets={muscleVol.find((m) => m.group === muscle)?.sets ?? 0}
      done={exercisesFor(muscle, state.data?.recentSets ?? [])}
      onClose={() => setMuscle(null)}
      onOpen={(name) =>
        router.push({ pathname: "/exercise", params: { name } })
      }
    />
  ) : null;

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={() => {
        void state.refresh();
      }}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      <Row style={{ paddingTop: space.md, justifyContent: "space-between" }}>
        <T variant="h1">Train</T>
        <Button
          label="Coach"
          icon="person-outline"
          variant="secondary"
          compact
          onPress={() => router.push("/coach")}
        />
      </Row>

      <Segmented items={PANES} value={pane} onChange={setPane} />

      {state.loading ? (
        <Skeleton height={180} />
      ) : pane === "plan" ? (
        state.data?.plan ? (
          <>
            <View
              style={{
                ...inkCard,
                borderRadius: radius.lg,
                borderCurve: "continuous",
                padding: space.xl,
                gap: space.xs,
              }}
            >
              <T variant="caption" tone="onInkMuted">
                {[
                  state.data.plan.plan.goal
                    ? humanise(state.data.plan.plan.goal)
                    : null,
                  `${state.data.plan.exercises.length} exercises`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
              <T variant="h2" tone="onInk">
                {state.data.plan.plan.name}
              </T>
              {state.data.plan.plan.description ? (
                <T
                  variant="small"
                  tone="onInkMuted"
                  style={{ marginTop: space.xs }}
                >
                  {state.data.plan.plan.description}
                </T>
              ) : null}
              <Button
                label="Start workout"
                icon="play"
                variant="volt"
                onPress={() => router.push("/workout")}
                style={{ marginTop: space.lg }}
              />
            </View>

            {days.map(([day, exercises]) => (
              <View key={day} style={{ gap: space.sm }}>
                <SectionHeader title={day} />
                {exercises.map((ex) => (
                  <Card key={ex.id}>
                    <Row style={{ justifyContent: "space-between" }}>
                      <T
                        variant="bodyStrong"
                        numberOfLines={2}
                        style={{ flex: 1, paddingRight: space.sm }}
                      >
                        {ex.exercise_name}
                      </T>
                      <T variant="small" tone="muted">
                        {[
                          ex.sets ? `${ex.sets} sets` : null,
                          ex.reps ? `${ex.reps} reps` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </T>
                    </Row>
                    {ex.rest_seconds ? (
                      <T
                        variant="caption"
                        tone="faint"
                        style={{ marginTop: 4 }}
                      >
                        Rest {ex.rest_seconds}s
                      </T>
                    ) : null}
                    {ex.instructions ? (
                      <T
                        variant="small"
                        tone="muted"
                        style={{ marginTop: space.sm }}
                      >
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
            body="Your coach has not assigned a workout plan yet. Until then, a class or a run still counts toward your week."
            action="Book a class"
            onAction={() => router.push("/classes")}
            secondary="Log a run"
            onSecondary={() => router.push("/run")}
          />
        )
      ) : pane === "history" ? (
        state.data?.sessions.length ? (
          <>
            {progress.points.length > 1 ? (
              <Card>
                <Row
                  style={{
                    justifyContent: "space-between",
                    alignItems: "baseline",
                  }}
                >
                  <T variant="bodyStrong">Volume</T>
                  <T variant="caption" tone="faint">
                    reps × weight
                  </T>
                </Row>
                <View style={{ marginTop: space.md }}>
                  <VolumeBars points={progress.points} unit={unit} />
                </View>
                <T
                  variant="caption"
                  tone="faint"
                  style={{ marginTop: space.sm }}
                >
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
                    <Row
                      key={l.exercise}
                      style={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <T
                        variant="small"
                        numberOfLines={1}
                        style={{ flex: 1, paddingRight: space.sm }}
                      >
                        {l.exercise}
                      </T>
                      <T
                        variant="smallStrong"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {roundWeight(
                          kgToDisplay(l.bestOneRm, imperial),
                          imperial,
                        )}{" "}
                        {unit}
                      </T>
                    </Row>
                  ))}
                </View>
              </Card>
            ) : null}

            <SectionHeader
              title="Sessions"
              action="Import"
              onAction={() => router.push("/import")}
            />
            {state.data.sessions.map((s) => {
              const sets = (state.data?.recentSets ?? []).filter(
                (r) => r.session_id === s.id,
              );
              const volume = volumeOf(sets);
              return (
                <Card key={s.id}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{shortDate(s.performed_on)}</T>
                      <T variant="small" tone="muted" style={{ marginTop: 2 }}>
                        {[
                          s.duration_minutes
                            ? `${s.duration_minutes} min`
                            : null,
                          sets.length
                            ? `${sets.length} ${sets.length === 1 ? "set" : "sets"}`
                            : null,
                          volume > 0
                            ? `${Math.round(roundWeight(kgToDisplay(volume, imperial), imperial)).toLocaleString()} ${unit} moved`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") ||
                          (s.completed_at ? "completed" : "in progress")}
                      </T>
                    </View>
                    {s.completed_at ? (
                      <Chip label="Done" tone="success" icon="checkmark" />
                    ) : (
                      <Chip label="Open" tone="warning" />
                    )}
                  </Row>
                  {s.note ? (
                    <T
                      variant="small"
                      tone="muted"
                      style={{ marginTop: space.sm }}
                    >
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
      ) : muscleVol.length ? (
        <Card>
          <T variant="h2">Last 20 sessions</T>
          <T variant="small" tone="muted" style={{ marginTop: 2 }}>
            Where your training volume went. Brighter means more work.
          </T>
          <View style={{ marginTop: space.lg }}>
            <Body3D
              volumes={muscleVol}
              selected={muscle}
              onSelect={(g) => {
                setPickedFrom("body");
                setMuscle(g);
              }}
            />
          </View>
          {muscle && pickedFrom === "body" ? panel : null}
          <View style={{ marginTop: space.lg }}>
            {(Object.keys(MUSCLE_LABEL) as MuscleGroup[]).map((g) => {
              const sets = muscleVol.find((m) => m.group === g)?.sets ?? 0;
              const on = g === muscle;
              return (
                <React.Fragment key={g}>
                  <Pressable
                    onPress={() => {
                      setPickedFrom("list");
                      setMuscle(on ? null : g);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${MUSCLE_LABEL[g]}, ${sets ? `${sets} ${sets === 1 ? "set" : "sets"}` : "not trained"}. Show exercises.`}
                    style={{
                      minHeight: HIT,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingHorizontal: space.sm,
                      borderRadius: radius.md,
                      backgroundColor: on ? color.accentSoft : "transparent",
                    }}
                  >
                    <T
                      variant="small"
                      style={on ? { fontWeight: "600" } : undefined}
                    >
                      {MUSCLE_LABEL[g]}
                    </T>
                    <Row gap={space.xs}>
                      <T variant="small" tone={sets ? "muted" : "faint"}>
                        {sets
                          ? `${sets} ${sets === 1 ? "set" : "sets"}`
                          : "Not trained"}
                      </T>
                      <Ionicons
                        name={on ? "chevron-down" : "chevron-forward"}
                        size={16}
                        color={color.textFaint}
                      />
                    </Row>
                  </Pressable>
                  {/* Picked from the list: open under the row, where the eye already is. */}
                  {on && pickedFrom === "list" ? panel : null}
                </React.Fragment>
              );
            })}
          </View>
        </Card>
      ) : (
        <EmptyState
          icon="body-outline"
          title="No muscle data yet"
          body="Log some workouts and this maps which muscle groups you have trained."
        />
      )}

      {state.error ? (
        <Card>
          <T variant="small" tone="warning" accessibilityLiveRegion="polite">
            {state.error}
          </T>
          <Button
            label="Try again"
            variant="secondary"
            compact
            onPress={state.reload}
            style={{ marginTop: space.md }}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

/** Exercises for the tapped muscle: what the member did, then standard picks. */
function MusclePanel({
  group,
  sets,
  done,
  onClose,
  onOpen,
}: {
  group: MuscleGroup;
  sets: number;
  done: { name: string; sets: number }[];
  onClose: () => void;
  onOpen: (name: string) => void;
}) {
  const doneNames = new Set(done.map((d) => d.name.toLowerCase()));
  const picks = SUGGESTED[group].filter((n) => !doneNames.has(n.toLowerCase()));
  const item = (name: string, note: string) => (
    <Pressable
      key={name}
      onPress={() => onOpen(name)}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${note}. Open exercise.`}
      style={{
        minHeight: HIT,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: space.md,
      }}
    >
      <T variant="body" style={{ flex: 1 }}>
        {name}
      </T>
      <Row gap={space.xs}>
        <T variant="small" tone="muted">
          {note}
        </T>
        <Ionicons name="chevron-forward" size={16} color={color.textFaint} />
      </Row>
    </Pressable>
  );
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        marginTop: space.lg,
        padding: space.lg,
        borderRadius: radius.lg,
        backgroundColor: color.sunken,
      }}
    >
      <Row style={{ justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <T variant="h3">{MUSCLE_LABEL[group]}</T>
          <T variant="small" tone="muted">
            {sets
              ? `${sets} ${sets === 1 ? "set" : "sets"} in your last 20 sessions`
              : "Not trained in your last 20 sessions"}
          </T>
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close muscle details"
          style={{
            width: HIT,
            height: HIT,
            alignItems: "flex-end",
            justifyContent: "center",
          }}
        >
          <Ionicons name="close" size={22} color={color.textMuted} />
        </Pressable>
      </Row>
      {done.length ? (
        <View style={{ marginTop: space.md }}>
          <T variant="caption" tone="faint">
            Your exercises
          </T>
          {done.map((d) =>
            item(d.name, `${d.sets} ${d.sets === 1 ? "set" : "sets"}`),
          )}
        </View>
      ) : null}
      {picks.length ? (
        <View style={{ marginTop: space.md }}>
          <T variant="caption" tone="faint">
            {done.length ? "Also works it" : "Exercises that work it"}
          </T>
          {picks.map((n) => item(n, "Try"))}
        </View>
      ) : null}
    </View>
  );
}
