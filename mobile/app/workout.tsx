import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import {
  finishSession,
  getActiveWorkoutPlan,
  getPreviousSets,
  getSets,
  replayPending,
  startSession,
  logSet,
  type Exercise,
  type PreviousSet,
} from "../src/lib/data";
import { lastTimeSets, nextSetNumber } from "../src/lib/format";
import { haptic, useReducedMotion } from "../src/lib/feedback";
import { displayToKg, kgToDisplay, roundWeight, sessionPRs, volumeOf, type SessionPR } from "../src/lib/fitness";
import { usePrefs } from "../src/lib/prefs";
import {
  isNetworkError,
  readOutbox,
  withPendingSet,
  writeOutbox,
  type OutboxItem,
  type PendingSet,
  type SetFields,
} from "../src/lib/outbox";
import { Backdrop, Button, Card, Chip, EmptyState, ProgressBar, Row, Skeleton, T } from "../src/components/ui";
import { PressableScale, Reveal, SwipeToComplete } from "../src/components/Motion";
import { celebrate } from "../src/components/effects";
import { color, glass, radius, space, themed, type } from "../src/lib/theme";
import { ui } from "../src/components/ui";

type LoggedSet = {
  exercise_id: string | null;
  exercise_name: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
};

type Summary = { sets: number; volume: number; minutes: number; prs: SessionPR[] };

/**
 * The live workout.
 *
 * The session row is created on open (idempotent for the day). Every set is
 * written as it is logged; with no signal it waits in an on-device queue keyed
 * by set number, so a replay rewrites that set instead of adding one. Set
 * numbers are session-wide, matching the web app and the table's unique key.
 * Tapping a logged set loads it for correction; only that set changes.
 *
 * Logging is one tap: the next set row opens prefilled from the last set of
 * this exercise today, else from the same set last time, and shows exactly
 * what will be written ("10 × 20 kg"). The same row can also be swiped right,
 * because mid-set thumbs are less precise than the row is wide.
 */
export default function WorkoutScreen() {
  const { member } = useAuth();
  const router = useRouter();
  const { prefs } = usePrefs(member?.id);
  const imperial = prefs?.units === "lb";
  const unit = imperial ? "lb" : "kg";

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [openExercise, setOpenExercise] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [reps, setReps] = useState("10");
  const [weight, setWeight] = useState("20");
  const [saving, setSaving] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [logged, setLogged] = useState<LoggedSet[]>([]);
  const [pending, setPending] = useState<OutboxItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Sets from earlier sessions, newest first: the "last time" numbers.
  const [previous, setPrevious] = useState<PreviousSet[]>([]);
  // Rest timer: started after a set when the plan gives a rest time. `key`
  // restarts it when two sets in a row have the same rest.
  const [rest, setRest] = useState<{ total: number; key: number } | null>(null);
  // The record just set, shown briefly over the logger. One at a time.
  const [flash, setFlash] = useState<SessionPR | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const bootstrapped = useRef(false);
  const reduced = useReducedMotion();

  const plan = useAsync(
    async () => {
      if (!member) return null;
      return getActiveWorkoutPlan(member.id);
    },
    [member?.id],
  );

  /** Replays queued writes; returns what is still waiting. */
  const flush = useCallback(async () => {
    if (!member) return [] as OutboxItem[];
    const { left, sent, error: why } = await replayPending(member.id, member.organization_id);
    setPending(left);
    const sets = sent.filter((p): p is PendingSet => p.kind === "set");
    if (sets.length) {
      setLogged((prev) => merge(prev, sets.map(fromPending)));
    }
    if (why && !isNetworkError(why)) setError(`A queued change was refused: ${why}`);
    return left;
  }, [member]);

  // Create or resume today's session once the plan is known.
  useEffect(() => {
    const active = plan.data;
    // No plan means nothing to log, and a null assignment would land on the day's run row.
    if (bootstrapped.current || !member || plan.loading || !active) return;
    bootstrapped.current = true;
    void (async () => {
      setPending(await readOutbox(member.id));
      try {
        const row = await startSession({
          memberId: member.id,
          organizationId: member.organization_id,
          planId: active.plan.id,
          assignmentId: active.assignmentId,
        });
        setSessionId(row.id);
        // Resume the clock from when the session began, not from this open.
        setStartedAt(row.created_at ? Date.parse(row.created_at) : Date.now());
        const sets = await getSets(row.id);
        setLogged(sets);
        await flush();
        // Optional: without it the inputs just start empty-handed.
        setPrevious(await getPreviousSets(member.id, row.id).catch(() => []));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not start the session.");
      }
    })();
  }, [member, plan.loading, plan.data, flush]);

  // A record badge is a moment, not a notification: it leaves on its own.
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2200);
    return () => clearTimeout(t);
  }, [flash]);

  const exercises: Exercise[] = plan.data?.exercises ?? [];
  const pendingSets = pending.filter((p): p is PendingSet => p.kind === "set");
  const all = merge(logged, pendingSets.map(fromPending));
  const setsFor = (ex: Exercise) =>
    all.filter((s) => (s.exercise_id ? s.exercise_id === ex.id : s.exercise_name === ex.exercise_name));
  const isPending = (n: number) => pendingSets.some((p) => p.setNumber === n);
  const targetSets = exercises.reduce((n, ex) => n + (ex.sets ?? 0), 0);

  /** Opening an exercise starts the inputs from its last set today, else from last time. */
  function openExerciseFor(ex: Exercise) {
    setOpenExercise(ex.id);
    setEditing(null);
    const today = setsFor(ex);
    const from = today[today.length - 1] ?? lastTimeSets(previous, ex)[0];
    if (from) {
      setReps(String(from.reps ?? ""));
      setWeight(from.weight_kg != null ? trimWeight(kgToDisplay(Number(from.weight_kg), imperial)) : "");
    }
  }

  function startEdit(s: LoggedSet) {
    setEditing(s.set_number);
    setReps(String(s.reps ?? ""));
    setWeight(s.weight_kg != null ? trimWeight(kgToDisplay(Number(s.weight_kg), imperial)) : "");
    setError(null);
  }

  async function save(ex: Exercise) {
    if (!sessionId || !member) return;
    const r = Number(reps);
    const entered = Number(weight.replace(",", "."));
    if (!Number.isInteger(r) || r <= 0 || r > 1000) {
      setError("Enter how many reps you did (a whole number).");
      return;
    }
    if (!Number.isFinite(entered) || entered < 0 || entered > 2000) {
      setError(`Enter the weight you used in ${unit}, or 0 for bodyweight.`);
      return;
    }
    // Stored in kilograms whatever the member reads.
    const w = roundWeight(displayToKg(entered, imperial), false);
    const item: SetFields = {
      sessionId,
      exerciseId: ex.id,
      exerciseName: ex.exercise_name,
      setNumber: editing ?? nextSetNumber(all),
      reps: r,
      weightKg: w,
    };
    setSaving(true);
    setError(null);
    try {
      // Queued writes go first so numbering and order stay intact.
      const waiting = await flush();
      if (waiting.length) throw new Error("Network request failed (earlier changes still queued)");
      await logSet(item);
      const nextLogged = merge(logged, [fromPending(item)]);
      setLogged(nextLogged);
      const restSeconds = ex.rest_seconds;
      if (editing == null && restSeconds) {
        setRest((prev) => ({ total: restSeconds, key: (prev?.key ?? 0) + 1 }));
      }
      setEditing(null);
      haptic.success();
      if (editing == null) {
        // Judge the whole session against earlier sessions, so two records in
        // one workout both count and a correction never re-celebrates.
        const pr = sessionPRs(
          nextLogged.filter((s) => s.exercise_id === ex.id || s.exercise_name === ex.exercise_name),
          previous,
        ).find((p) => p.exercise === ex.exercise_name);
        if (pr) setFlash(pr);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not save that set.";
      if (isNetworkError(message)) {
        try {
          const next = withPendingSet(await readOutbox(member.id), item);
          await writeOutbox(member.id, next);
          setPending(next);
          setEditing(null);
          setError("No connection: the set is saved on this phone and will sync when you are back online.");
          haptic.warning();
        } catch (qe) {
          setError(qe instanceof Error ? qe.message : message);
        }
      } else {
        // Inputs are kept so the member can correct and retry.
        haptic.warning();
        setError(
          /row-level security/i.test(message) && editing != null
            ? "This set cannot be changed until your gym updates TwoPlus. Log a new set instead."
            : message,
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function finish() {
    if (!sessionId) return;
    setFinishing(true);
    try {
      const waiting = await flush();
      if (waiting.length) {
        setError(`${waiting.length} set${waiting.length === 1 ? " is" : "s are"} still waiting for a connection. Finish when you are back online.`);
        return;
      }
      const minutes = minutesSince(startedAt);
      const mine = all;
      await finishSession(sessionId, minutes);
      haptic.success();
      celebrate();
      setSummary({
        sets: mine.length,
        volume: volumeOf(mine),
        minutes,
        prs: sessionPRs(mine, previous),
      });
    } catch (e) {
      Alert.alert("Could not finish", e instanceof Error ? e.message : "Try again in a moment.");
    } finally {
      setFinishing(false);
    }
  }

  const total = all.length;
  const waiting = pendingSets.length;
  function confirmClose() {
    if (total === 0) {
      router.back();
      return true;
    }
    Alert.alert(
      "Leave the workout?",
      waiting
        ? `${waiting} set(s) are saved on this phone and will sync next time you open the workout online.`
        : "Your logged sets are saved. You can finish the session later today.",
      [
        { text: "Stay", style: "cancel" },
        { text: "Leave", style: "destructive", onPress: () => router.back() },
      ],
    );
    return true;
  }

  // Android back button goes through the same confirmation as the close icon.
  // Re-subscribed each render so it always sees the current counts.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", confirmClose);
    return () => sub.remove();
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }} edges={["top", "bottom"]}>
      <Backdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Pressable onPress={confirmClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close workout">
              <Ionicons name="close" size={24} color={color.textMuted} />
            </Pressable>
            <ElapsedClock startedAt={startedAt} />
            <View style={{ width: 24 }} />
          </Row>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: space.xl, gap: space.md }}
          keyboardShouldPersistTaps="handled"
        >
          <View>
            <T variant="h1" numberOfLines={2}>
              {plan.data?.plan.name ?? "Workout"}
            </T>
            <T variant="small" tone="muted" style={{ marginTop: 2 }}>
              {all.length} {all.length === 1 ? "set" : "sets"} logged
              {targetSets ? ` of ${targetSets}` : ""}
              {pendingSets.length ? ` · ${pendingSets.length} waiting to sync` : ""}
            </T>
            {targetSets ? (
              <ProgressBar progress={Math.min(1, all.length / targetSets)} style={{ marginTop: space.md }} />
            ) : null}
          </View>

          {plan.loading ? (
            <Skeleton height={200} />
          ) : plan.error && !plan.data ? (
            <EmptyState
              icon="cloud-offline-outline"
              title="Could not load your plan"
              body={plan.error}
              action="Try again"
              onAction={plan.reload}
            />
          ) : exercises.length === 0 ? (
            <EmptyState
              icon="barbell-outline"
              title="Nothing to log"
              body="Your coach has not assigned a plan yet. Ask at the desk or your trainer to assign one; it will appear here."
            />
          ) : (
            exercises.map((ex, i) => {
              const open = openExercise === ex.id;
              const done = setsFor(ex);
              const editingHere = editing != null && done.some((s) => s.set_number === editing);
              const last = lastTimeSets(previous, ex);
              const preview = `${reps || "—"} × ${weight || "0"} ${unit}`;
              return (
                <Reveal key={ex.id} index={i}>
                  <Card>
                    <Pressable
                      onPress={() => {
                        if (open) {
                          setOpenExercise(null);
                          setEditing(null);
                        } else openExerciseFor(ex);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      accessibilityLabel={`${ex.exercise_name}, ${done.length} sets logged`}
                    >
                      <Row style={{ justifyContent: "space-between" }}>
                        <View style={{ flex: 1, paddingRight: space.sm }}>
                          <T variant="bodyStrong" numberOfLines={2}>
                            {ex.exercise_name}
                          </T>
                          <T variant="caption" tone="faint" style={{ marginTop: 2 }}>
                            {[ex.sets ? `${ex.sets} sets` : null, ex.reps ? `${ex.reps} reps` : null]
                              .filter(Boolean)
                              .join(" · ") || "No target set"}
                          </T>
                        </View>
                        {done.length > 0 ? (
                          <Chip
                            label={ex.sets ? `${done.length} / ${ex.sets}` : `${done.length} done`}
                            tone={ex.sets && done.length >= ex.sets ? "success" : "surface"}
                          />
                        ) : null}
                        <Ionicons
                          name={open ? "chevron-up" : "chevron-down"}
                          size={17}
                          color={color.textFaint}
                          style={{ marginLeft: space.sm }}
                        />
                      </Row>
                    </Pressable>

                    {open ? (
                      <View style={{ marginTop: space.md, gap: space.md }}>
                        {ex.instructions ? (
                          <T variant="small" tone="muted">
                            {ex.instructions}
                          </T>
                        ) : null}

                        <Pressable
                          onPress={() => router.push(`/exercise?name=${encodeURIComponent(ex.exercise_name)}`)}
                          accessibilityRole="button"
                          accessibilityLabel={`History and records for ${ex.exercise_name}`}
                          hitSlop={8}
                          style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" }, pressed ? { opacity: 0.6 } : null]}
                        >
                          <Ionicons name="stats-chart-outline" size={15} color={color.accentText} />
                          <T variant="smallStrong" tone="accent">History & records</T>
                        </Pressable>

                        {last.length ? (
                          <T variant="small" tone="faint">
                            Last time:{" "}
                            {last
                              .map((p) => `${p.reps ?? "—"} × ${trimWeight(kgToDisplay(Number(p.weight_kg ?? 0), imperial))} ${unit}`)
                              .join(" · ")}
                          </T>
                        ) : null}

                        {done.length ? (
                          <View style={{ gap: space.xs }}>
                            {done.map((s) => (
                              <Pressable
                                key={s.set_number}
                                onPress={() => startEdit(s)}
                                accessibilityRole="button"
                                accessibilityLabel={`Set ${s.set_number}: ${s.reps ?? 0} reps at ${trimWeight(kgToDisplay(Number(s.weight_kg ?? 0), imperial))} ${unit}. Tap to correct.`}
                                style={[s_.setRow, editing === s.set_number && s_.setRowOn]}
                              >
                                <T variant="small" style={{ flex: 1 }}>
                                  Set {s.set_number} · {s.reps ?? "—"} × {trimWeight(kgToDisplay(Number(s.weight_kg ?? 0), imperial))} {unit}
                                </T>
                                {isPending(s.set_number) ? (
                                  <Chip label="Waiting to sync" tone="warning" icon="cloud-upload-outline" />
                                ) : (
                                  <Ionicons name="checkmark-circle" size={17} color={color.success} />
                                )}
                              </Pressable>
                            ))}
                          </View>
                        ) : null}

                        {/* The next set: two editable numbers, then one wide row that logs it. */}
                        <Row gap={space.sm}>
                          <View style={{ flex: 1, gap: 4 }}>
                            <T variant="caption" tone="faint">
                              Reps
                            </T>
                            <TextInput
                              value={reps}
                              onChangeText={setReps}
                              keyboardType="number-pad"
                              selectTextOnFocus
                              style={s_.num}
                              accessibilityLabel="Repetitions"
                            />
                          </View>
                          <View style={{ flex: 1, gap: 4 }}>
                            <T variant="caption" tone="faint">
                              Weight ({unit})
                            </T>
                            <TextInput
                              value={weight}
                              onChangeText={setWeight}
                              keyboardType="decimal-pad"
                              selectTextOnFocus
                              style={s_.num}
                              accessibilityLabel={`Weight in ${imperial ? "pounds" : "kilograms"}`}
                            />
                          </View>
                        </Row>

                        <SwipeToComplete
                          onComplete={() => void save(ex)}
                          label={editingHere ? "Apply" : "Log set"}
                          disabled={saving || !sessionId}
                        >
                          <PressableScale
                            onPress={() => void save(ex)}
                            disabled={saving || !sessionId}
                            accessibilityRole="button"
                            accessibilityLabel={editingHere ? `Update set ${editing} as ${preview}` : `Log set ${nextSetNumber(all)} as ${preview}`}
                            style={{ minHeight: 56 }}
                          >
                            <View style={s_.logRow}>
                              {saving ? (
                                <T variant="bodyStrong" tone="muted">Saving…</T>
                              ) : (
                                <>
                                  <Ionicons
                                    name={editingHere ? "checkmark" : "add-circle"}
                                    size={20}
                                    color={color.onAccent}
                                  />
                                  <T variant="bodyStrong" style={{ color: color.onAccent }} numberOfLines={1}>
                                    {editingHere ? `Update set ${editing}` : `Log set ${nextSetNumber(all)}`}
                                  </T>
                                  <T
                                    variant="smallStrong"
                                    numberOfLines={1}
                                    style={{ color: color.onAccent, opacity: 0.7, marginLeft: "auto" }}
                                  >
                                    {preview}
                                  </T>
                                </>
                              )}
                            </View>
                          </PressableScale>
                        </SwipeToComplete>
                        {editingHere ? (
                          <Button label="Cancel correction" variant="secondary" compact onPress={() => setEditing(null)} />
                        ) : null}
                        <T variant="caption" tone="faint">
                          Swipe the row right to log without looking.
                        </T>
                      </View>
                    ) : null}
                  </Card>
                </Reveal>
              );
            })
          )}
        </ScrollView>

        <View style={{ paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.sm }}>
          {rest ? (
            <RestBar rest={rest} setRest={setRest} />
          ) : sessionId ? (
            <Row gap={space.sm} style={{ alignItems: "center" }}>
              <T variant="caption" tone="faint">Rest</T>
              {[60, 90, 120].map((secs) => (
                <Pressable
                  key={secs}
                  onPress={() => setRest((prev) => ({ total: secs, key: (prev?.key ?? 0) + 1 }))}
                  accessibilityRole="button"
                  accessibilityLabel={`Start a ${secs} second rest`}
                  hitSlop={8}
                  style={({ pressed }) => [s_.restChip, pressed ? { opacity: 0.6 } : null]}
                >
                  <T variant="smallStrong" tone="muted">
                    {secs < 60 ? `${secs}s` : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`}
                  </T>
                </Pressable>
              ))}
            </Row>
          ) : null}
          {error ? (
            <View accessibilityLiveRegion="polite">
              <T variant="small" tone="danger">
                {error}
              </T>
            </View>
          ) : null}
          <Button
            label="Finish workout"
            icon="checkmark"
            loading={finishing}
            disabled={!sessionId}
            onPress={() => void finish()}
          />
        </View>
      </KeyboardAvoidingView>

      {/* A record, earned and brief. */}
      {flash ? (
        <Animated.View
          pointerEvents="none"
          entering={reduced ? undefined : FadeInDown.duration(220)}
          exiting={reduced ? undefined : FadeOut.duration(200)}
          style={s_.flash}
          accessibilityLiveRegion="polite"
        >
          <View style={s_.flashCard}>
            <Ionicons name="trophy" size={20} color={color.warning} />
            <View style={{ flex: 1 }}>
              <T variant="smallStrong">New record</T>
              <T variant="caption" tone="muted" numberOfLines={1}>
                {flash.exercise} ·{" "}
                {flash.kind === "weight"
                  ? `${trimWeight(kgToDisplay(flash.value, imperial))} ${unit}`
                  : `${trimWeight(kgToDisplay(flash.value, imperial))} ${unit} est. max`}
              </T>
            </View>
          </View>
        </Animated.View>
      ) : null}

      {summary ? (
        <FinishSummary
          summary={summary}
          imperial={imperial}
          onDone={() => {
            setSummary(null);
            router.back();
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

/** The end of the loop: what this session actually was, before returning home. */
function FinishSummary({
  summary,
  imperial,
  onDone,
}: {
  summary: Summary;
  imperial: boolean;
  onDone: () => void;
}) {
  const unit = imperial ? "lb" : "kg";
  return (
    <View style={s_.sheetWrap}>
      <View style={[s_.sheet, { maxHeight: "88%" }]} accessibilityViewIsModal onAccessibilityEscape={onDone}>
        {/* Scrolls so a long record list or large text can never clip the Done button. */}
        <ScrollView contentContainerStyle={{ paddingBottom: space.md }} showsVerticalScrollIndicator={false}>
        <Ionicons name="checkmark-circle" size={34} color={color.success} style={{ alignSelf: "center" }} />
        <T variant="h2" align="center" style={{ marginTop: space.md }}>
          Session done
        </T>
        <T variant="small" tone="muted" align="center" style={{ marginTop: space.xs }}>
          Saved to your history. Your coach can see it.
        </T>

        <Row gap={space.lg} style={{ marginTop: space.xl, justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <T variant="caption" tone="faint">Volume</T>
            <T variant="h2">
              {Math.round(kgToDisplay(summary.volume, imperial)).toLocaleString()}
            </T>
            <T variant="caption" tone="faint">{unit} moved</T>
          </View>
          <View style={{ flex: 1 }}>
            <T variant="caption" tone="faint">Sets</T>
            <T variant="h2">{summary.sets}</T>
            <T variant="caption" tone="faint">logged</T>
          </View>
          <View style={{ flex: 1 }}>
            <T variant="caption" tone="faint">Time</T>
            <T variant="h2">{summary.minutes}</T>
            <T variant="caption" tone="faint">minutes</T>
          </View>
        </Row>

        {summary.prs.length ? (
          <View style={{ marginTop: space.xl, gap: space.sm }}>
            <Row gap={space.xs}>
              <Ionicons name="trophy" size={16} color={color.warning} />
              <T variant="caption" tone="faint">
                {summary.prs.length === 1 ? "One record today" : `${summary.prs.length} records today`}
              </T>
            </Row>
            {summary.prs.map((p) => (
              <Row key={`${p.exercise}-${p.kind}`} style={{ justifyContent: "space-between" }}>
                <T variant="small" numberOfLines={1} style={{ flex: 1, paddingRight: space.sm }}>
                  {p.exercise}
                </T>
                <T variant="smallStrong">
                  {trimWeight(kgToDisplay(p.value, imperial))} {unit}
                  {p.kind === "oneRm" ? " est." : ""}
                </T>
              </Row>
            ))}
          </View>
        ) : (
          <T variant="caption" tone="faint" style={{ marginTop: space.xl }}>
            No records this session. Consistency is the work.
          </T>
        )}

        <Button label="Done" onPress={onDone} style={{ marginTop: space.xxl }} />
        </ScrollView>
      </View>
    </View>
  );
}

/** 45.4 stays 45.4; 45.0 becomes 45, so a logged weight reads like a plate. */
function trimWeight(value: number) {
  if (!Number.isFinite(value)) return "0";
  return String(Math.round(value * 10) / 10);
}

function fromPending(p: SetFields): LoggedSet {
  return {
    exercise_id: p.exerciseId,
    exercise_name: p.exerciseName,
    set_number: p.setNumber,
    reps: p.reps,
    weight_kg: p.weightKg,
  };
}

/** One row per set number; later values win (an edit replaces the set). */
function merge(base: LoggedSet[], next: LoggedSet[]) {
  const map = new Map(base.map((s) => [s.set_number, s]));
  for (const s of next) map.set(s.set_number, s);
  return [...map.values()].sort((a, b) => a.set_number - b.set_number);
}

/** Whole minutes trained, at least 1, for the session record. */
function minutesSince(startedAt: number | null) {
  return Math.max(1, Math.round((startedAt ? Date.now() - startedAt : 0) / 60000));
}

// The two clocks tick on their own, so the exercise list and inputs above them
// do not re-render every second while the member is typing the next set.
function ElapsedClock({ startedAt }: { startedAt: number | null }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  return (
    <View style={{ alignItems: "center" }} accessible accessibilityLabel={`Elapsed ${Math.floor(elapsed / 60)} minutes`}>
      <T variant="caption" tone="faint">
        Elapsed
      </T>
      <T variant="h2" style={{ fontVariant: ["tabular-nums"] }}>
        {String(Math.floor(elapsed / 60)).padStart(2, "0")}:{String(elapsed % 60).padStart(2, "0")}
      </T>
    </View>
  );
}

/** Counts the rest down and ends it with a nudge. */
type Rest = { total: number; key: number };

function RestBar({ rest, setRest }: { rest: Rest; setRest: React.Dispatch<React.SetStateAction<Rest | null>> }) {
  const [restLeft, setRestLeft] = useState(rest.total);
  useEffect(() => {
    const until = Date.now() + rest.total * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setRestLeft(left);
      if (left === 0) {
        haptic.success();
        setRest(null);
      }
    };
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [rest, setRest]);
  return (
    <View style={s_.rest} accessibilityLiveRegion="polite" accessibilityLabel={`Rest ${restLeft} seconds left`}>
      <Row style={{ justifyContent: "space-between" }}>
        <T variant="bodyStrong" tone="onInk" style={{ fontVariant: ["tabular-nums"] }}>
          Rest {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, "0")}
        </T>
        <Row gap={space.lg}>
          <Pressable onPress={() => setRest({ total: rest.total, key: rest.key })} hitSlop={10} accessibilityRole="button" accessibilityLabel="Restart rest timer">
            <T variant="smallStrong" tone="onInkMuted">Restart</T>
          </Pressable>
          <Pressable onPress={() => setRest(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Skip rest">
            <T variant="smallStrong" tone="volt">Skip</T>
          </Pressable>
        </Row>
      </Row>
      <ProgressBar onInk progress={rest.total ? restLeft / rest.total : 0} style={{ marginTop: space.sm }} />
    </View>
  );
}

const s_ = themed(() => ({
  num: {
    ...glass.well,
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    color: color.text,
    ...type.bodyStrong,
    fontFamily: ui.family.semi,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  setRowOn: { borderWidth: 1.5, borderColor: color.text },
  logRow: {
    ...glass.glow,
    minHeight: 56,
    borderRadius: radius.md,
    backgroundColor: color.accent,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  rest: {
    backgroundColor: color.ink,
    padding: space.md,
    borderRadius: radius.lg,
  },
  restChip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.lineStrong,
  },
  flash: {
    position: "absolute",
    left: space.xl,
    right: space.xl,
    bottom: 150,
  },
  flashCard: {
    ...glass.pane,
    borderRadius: radius.lg,
    padding: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 1,
    borderColor: color.warningLine,
  },
  sheetWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: color.scrim,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: color.surfaceSolid,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: space.xl,
    paddingBottom: space.xxl,
  },
}) as const);
