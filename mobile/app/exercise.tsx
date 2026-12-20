import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import { getRecentSets } from "../src/lib/data";
import { exerciseHistory } from "../src/lib/fitness";
import { musclesFor, MUSCLE_LABEL } from "../src/lib/muscles";
import { shortDate } from "../src/lib/format";
import { Backdrop, Button, Card, Chip, EmptyState, Row, Skeleton, Stat, T } from "../src/components/ui";
import { VolumeBars } from "../src/components/charts";
import { kgToDisplay, roundWeight, volumeOf } from "../src/lib/fitness";
import { usePrefs } from "../src/lib/prefs";
import { color, HIT, space } from "../src/lib/theme";

/** Everything the member has done on one exercise: records, then each session. */
export default function ExerciseScreen() {
  const { member } = useAuth();
  const router = useRouter();
  const { name } = useLocalSearchParams<{ name: string }>();
  const exerciseName = (name ?? "").trim();
  const { prefs } = usePrefs(member?.id);
  const imperial = prefs?.units === "lb";
  const unit = imperial ? "lb" : "kg";
  const shown = (kg: number) => roundWeight(kgToDisplay(kg, imperial), imperial);

  const state = useAsync(
    async () => {
      if (!member) return null;
      const all = await getRecentSets(member.id, 40);
      return exerciseHistory(all, exerciseName);
    },
    [member?.id, exerciseName],
  );

  const muscles = musclesFor(exerciseName);
  const pr = state.data?.pr;
  const days = state.data?.days ?? [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }} edges={["top", "bottom"]}>
      <Backdrop />
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl }}>
        <Row style={{ justifyContent: "space-between" }}>
          <T variant="h1" numberOfLines={2} style={{ flex: 1, paddingRight: space.md }}>
            {exerciseName || "Exercise"}
          </T>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close exercise history"
            style={{ width: HIT, height: HIT, alignItems: "flex-end", justifyContent: "center" }}
          >
            <Ionicons name="close" size={24} color={color.textMuted} />
          </Pressable>
        </Row>
        {muscles.length ? (
          <Row gap={space.xs} style={{ marginTop: space.sm, flexWrap: "wrap" }}>
            {muscles.map((m) => (
              <Chip key={m} label={MUSCLE_LABEL[m]} tone="accent" />
            ))}
          </Row>
        ) : null}
        {exerciseName ? (
          <Button
            label="How do I do this? Ask Plus"
            icon="sparkles-outline"
            variant="secondary"
            compact
            onPress={() => router.push({ pathname: "/assistant", params: { q: `How do I do ${exerciseName} with good form?` } })}
            style={{ marginTop: space.md, alignSelf: "flex-start" }}
          />
        ) : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, paddingBottom: space.huge, gap: space.md }}>
        {state.loading ? (
          <Skeleton height={180} />
        ) : state.error && !state.data ? (
          // A failed load is not the same answer as "no history yet".
          <Card>
            <T variant="small" tone="warning">
              {state.error}
            </T>
            <Button label="Try again" variant="secondary" compact onPress={state.reload} style={{ marginTop: space.md }} />
          </Card>
        ) : !days.length ? (
          <EmptyState
            icon="barbell-outline"
            title="No history yet"
            body="Once you log sets for this exercise, your records and past sessions show up here."
          />
        ) : (
          <>
            <Card>
              <T variant="caption" tone="faint">Personal records</T>
              <Row gap={space.lg} style={{ marginTop: space.sm }}>
                <Stat
                  label="Heaviest"
                  value={pr?.heaviestKg != null ? String(shown(pr.heaviestKg)) : "—"}
                  unit={unit}
                />
                <Stat
                  label="Best 1RM"
                  value={pr?.bestOneRm != null ? String(Math.round(shown(pr.bestOneRm))) : "—"}
                  unit={unit}
                  tone="accent"
                />
                <Stat
                  label="Best set"
                  value={pr?.bestSetVolume != null ? String(Math.round(shown(pr.bestSetVolume))) : "—"}
                  unit={`${unit}·reps`}
                />
              </Row>
              <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
                Best 1RM is an Epley estimate from your logged sets, not a tested max.
              </T>
            </Card>

            {days.length > 1 ? (
              <Card>
                <T variant="bodyStrong">Volume</T>
                <View style={{ marginTop: space.md }}>
                  <VolumeBars
                    points={[...days]
                      .reverse()
                      .map((d) => ({
                        label: shortDate(d.performed_on),
                        value: roundWeight(kgToDisplay(volumeOf(d.sets), imperial), imperial),
                      }))}
                    unit={unit}
                  />
                </View>
                <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
                  Total load per session for this exercise, oldest on the left.
                </T>
              </Card>
            ) : null}

            {days.map((d) => (
              <Card key={d.session_id}>
                <T variant="bodyStrong">{d.performed_on ? shortDate(d.performed_on) : "Earlier"}</T>
                <View style={{ marginTop: space.sm, gap: space.xs }}>
                  {d.sets.map((s) => (
                    <T key={s.set_number} variant="small" tone="muted">
                      Set {s.set_number} · {s.reps ?? "—"} × {shown(Number(s.weight_kg ?? 0))} {unit}
                    </T>
                  ))}
                </View>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
