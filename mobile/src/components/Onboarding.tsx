import React, { useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/auth";
import {
  DAY_CHOICES,
  EXPERIENCES,
  GOALS,
  UNITS,
  usePrefs,
  type Experience,
  type Goal,
  type Prefs,
  type Units,
} from "../lib/prefs";
import { haptic } from "../lib/feedback";
import { Button, Card, ProgressBar, Row, Screen, T } from "./ui";
import { PressableScale, Reveal } from "./Motion";
import { color, HIT, radius, space } from "../lib/theme";

/**
 * First run: four questions, one per screen, each answerable with one thumb.
 *
 * The order follows what the apps in this category do and why: goal first
 * (it colours everything after it), then experience (how fast to progress),
 * then the schedule (the number the weekly ring measures against), then units
 * (the only one with a right answer already known). Skipping is allowed at
 * every step and lands on sensible defaults, because a member standing in the
 * gym should never be blocked by a survey.
 *
 * Answers live on the device (src/lib/prefs.ts): the schema has no preferences
 * column and this app does not own it, so nothing is invented server-side.
 */

type Step = "goal" | "experience" | "days" | "units";
const ORDER: Step[] = ["goal", "experience", "days", "units"];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { member } = useAuth();
  const { prefs, save } = usePrefs(member?.id);
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal>(prefs?.goal ?? "general");
  const [experience, setExperience] = useState<Experience>(prefs?.experience ?? "returning");
  const [days, setDays] = useState(prefs?.daysPerWeek ?? 3);
  const [units, setUnits] = useState<Units>(prefs?.units ?? "kg");
  const [busy, setBusy] = useState(false);

  const current = ORDER[step];

  async function finish() {
    setBusy(true);
    const next: Prefs = { goal, experience, daysPerWeek: days, units, onboardedAt: Date.now() };
    await save(next);
    haptic.success();
    onDone();
  }

  const next = () => {
    haptic.selection();
    if (step === ORDER.length - 1) void finish();
    else setStep(step + 1);
  };

  const firstName = (member?.first_name ?? "").trim();

  return (
    <Screen contentStyle={{ paddingBottom: space.xxl }}>
      <View style={{ paddingTop: space.xxl }}>
        <Row style={{ justifyContent: "space-between" }}>
          <T variant="caption" tone="faint">
            {step + 1} of {ORDER.length}
          </T>
          <PressableScale onPress={() => void finish()} accessibilityRole="button" hitSlop={10}>
            <T variant="smallStrong" tone="faint" style={{ minHeight: HIT, textAlignVertical: "center" }}>
              Skip
            </T>
          </PressableScale>
        </Row>
        <ProgressBar progress={(step + 1) / ORDER.length} style={{ marginTop: space.sm }} />
      </View>

      {current === "goal" ? (
        <Reveal key="goal">
          <View style={{ marginTop: space.xl }}>
            <T variant="h1">{firstName ? `What are you here for, ${firstName}?` : "What are you here for?"}</T>
            <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
              This sets the tone of your plan and what the app nudges you about. You can change it later.
            </T>
          </View>
          <View style={{ gap: space.sm, marginTop: space.xl }}>
            {GOALS.map((g) => (
              <Choice
                key={g.key}
                icon={g.icon}
                label={g.label}
                blurb={g.blurb}
                selected={goal === g.key}
                onPress={() => {
                  haptic.selection();
                  setGoal(g.key);
                }}
              />
            ))}
          </View>
        </Reveal>
      ) : null}

      {current === "experience" ? (
        <Reveal key="experience">
          <View style={{ marginTop: space.xl }}>
            <T variant="h1">How long have you been training?</T>
            <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
              Nothing is locked by this. It decides how much the app explains and how fast it suggests adding weight.
            </T>
          </View>
          <View style={{ gap: space.sm, marginTop: space.xl }}>
            {EXPERIENCES.map((e) => (
              <Choice
                key={e.key}
                icon={e.key === "new" ? "school-outline" : e.key === "returning" ? "refresh-outline" : "trophy-outline"}
                label={e.label}
                blurb={e.blurb}
                selected={experience === e.key}
                onPress={() => {
                  haptic.selection();
                  setExperience(e.key);
                }}
              />
            ))}
          </View>
        </Reveal>
      ) : null}

      {current === "days" ? (
        <Reveal key="days">
          <View style={{ marginTop: space.xl }}>
            <T variant="h1">How many days a week can you train?</T>
            <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
              Your weekly ring on Home fills against this. Pick what you will actually do, not the ideal.
            </T>
          </View>
          <Row gap={space.sm} style={{ marginTop: space.xl, flexWrap: "wrap" }}>
            {DAY_CHOICES.map((d) => (
              <PressableScale
                key={d}
                onPress={() => {
                  haptic.selection();
                  setDays(d);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: days === d }}
                accessibilityLabel={`${d} days a week`}
                style={{ flexGrow: 1, minWidth: 64 }}
              >
                <View
                  style={{
                    minHeight: 74,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: days === d ? color.accent : color.line,
                    backgroundColor: days === d ? color.accentSoft : color.surface,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <T variant="h2" tone={days === d ? "accent" : "text"}>
                    {d}
                  </T>
                  <T variant="caption" tone="faint">
                    days
                  </T>
                </View>
              </PressableScale>
            ))}
          </Row>
        </Reveal>
      ) : null}

      {current === "units" ? (
        <Reveal key="units">
          <View style={{ marginTop: space.xl }}>
            <T variant="h1">Which numbers do you read?</T>
            <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
              Weights are stored the same either way. This only changes what you type and what you see.
            </T>
          </View>
          <View style={{ gap: space.sm, marginTop: space.xl }}>
            {UNITS.map((u) => (
              <Choice
                key={u.key}
                icon={u.key === "kg" ? "barbell-outline" : "scale-outline"}
                label={u.label}
                blurb={u.blurb}
                selected={units === u.key}
                onPress={() => {
                  haptic.selection();
                  setUnits(u.key);
                }}
              />
            ))}
          </View>
          <Card style={{ marginTop: space.xl }}>
            <T variant="caption" tone="faint">
              You are set
            </T>
            <T variant="body" style={{ marginTop: space.xs }}>
              {GOALS.find((g) => g.key === goal)?.label} · {days} days a week · {units === "kg" ? "kilograms" : "pounds"}.
              Your gym's plan, classes and coach stay exactly as they are.
            </T>
          </Card>
        </Reveal>
      ) : null}

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        <Button
          label={step === ORDER.length - 1 ? "Start training" : "Continue"}
          onPress={next}
          loading={busy}
          icon={step === ORDER.length - 1 ? "checkmark" : undefined}
        />
        {step > 0 ? (
          <Button label="Back" variant="ghost" onPress={() => setStep(step - 1)} />
        ) : null}
      </View>
    </Screen>
  );
}

function Choice({
  icon,
  label,
  blurb,
  selected,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  blurb: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}. ${blurb}`}
    >
      <View
        style={{
          minHeight: 68,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: selected ? color.accent : color.line,
          backgroundColor: selected ? color.accentSoft : color.surface,
          paddingHorizontal: space.lg,
          paddingVertical: space.md,
          flexDirection: "row",
          alignItems: "center",
          gap: space.md,
        }}
      >
        <Ionicons name={icon} size={21} color={selected ? color.accent : color.textMuted} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={2}>
            {label}
          </T>
          <T variant="caption" tone="muted" numberOfLines={2} style={{ marginTop: 2 }}>
            {blurb}
          </T>
        </View>
        {selected ? <Ionicons name="checkmark" size={20} color={color.accent} /> : null}
      </View>
    </PressableScale>
  );
}
