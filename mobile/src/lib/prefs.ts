import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Ionicons } from "@expo/vector-icons";

/**
 * The member's training preferences: what they are training for, how much
 * experience they have, how many days a week they can train, and whether they
 * read weights in pounds.
 *
 * Kept on the device, scoped to the member and wiped on sign-out. The database
 * has no preferences column on `members` (and this app does not own that
 * schema), so writing these to Supabase would mean inventing a column; a
 * local record that is deleted with the rest of the member's data is the
 * honest version.
 *
 * These are answers that change weekly goals and unit labels, not a second
 * source of truth for any figure the gym owns.
 */

export const PREFS_PREFIX = "twoplus.prefs:";

export type Goal = "strength" | "muscle" | "fat_loss" | "endurance" | "general";
export type Experience = "new" | "returning" | "experienced";
export type Units = "kg" | "lb";

export type Prefs = {
  goal: Goal;
  experience: Experience;
  daysPerWeek: number;
  units: Units;
  onboardedAt: number;
};

export const GOALS: { key: Goal; label: string; blurb: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "strength", label: "Get stronger", blurb: "Heavier lifts, low reps, long rests", icon: "barbell-outline" },
  { key: "muscle", label: "Build muscle", blurb: "Steady volume across the whole body", icon: "body-outline" },
  { key: "fat_loss", label: "Lose fat", blurb: "Keep the weights, add movement", icon: "flame-outline" },
  { key: "endurance", label: "Build endurance", blurb: "Longer sessions, shorter rests", icon: "pulse-outline" },
  { key: "general", label: "Feel better", blurb: "Consistency over intensity", icon: "heart-outline" },
];

export const EXPERIENCES: { key: Experience; label: string; blurb: string }[] = [
  { key: "new", label: "New to the gym", blurb: "Under 6 months of training" },
  { key: "returning", label: "Getting back into it", blurb: "Trained before, been away a while" },
  { key: "experienced", label: "Experienced", blurb: "Training consistently for a year or more" },
];

export const UNITS: { key: Units; label: string; blurb: string }[] = [
  { key: "kg", label: "Kilograms", blurb: "Plates in kg, distance in km" },
  { key: "lb", label: "Pounds", blurb: "Plates in lb, distance in miles" },
];

export const DAY_CHOICES = [2, 3, 4, 5, 6] as const;

export const DEFAULT_PREFS: Omit<Prefs, "onboardedAt"> = {
  goal: "general",
  experience: "returning",
  daysPerWeek: 3,
  units: "kg",
};

const key = (memberId: string) => `${PREFS_PREFIX}${memberId}`;

export async function readPrefs(memberId: string): Promise<Prefs | null> {
  try {
    const raw = await AsyncStorage.getItem(key(memberId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    // A stored record from a future build (or a half-written one) must not
    // crash the gate: only a complete, plausible answer counts as onboarded.
    if (!parsed.onboardedAt || !parsed.units) return null;
    return {
      goal: parsed.goal ?? DEFAULT_PREFS.goal,
      experience: parsed.experience ?? DEFAULT_PREFS.experience,
      daysPerWeek: clampDays(parsed.daysPerWeek),
      units: parsed.units,
      onboardedAt: parsed.onboardedAt,
    };
  } catch {
    return null;
  }
}

export async function writePrefs(memberId: string, prefs: Prefs) {
  await AsyncStorage.setItem(key(memberId), JSON.stringify(prefs));
}

export function clampDays(value: number | undefined) {
  if (!Number.isFinite(value)) return DEFAULT_PREFS.daysPerWeek;
  return Math.max(1, Math.min(7, Math.round(value as number)));
}

export function goalLabel(goal: Goal) {
  return GOALS.find((g) => g.key === goal)?.label ?? "Training";
}

export function experienceLabel(experience: Experience) {
  return EXPERIENCES.find((e) => e.key === experience)?.label ?? "Training";
}

/**
 * Live preferences for a member. `ready` is false until the first read
 * resolves; the onboarding gate must wait for it so a returning member never
 * sees the flow flash before their saved answers load.
 */
export function usePrefs(memberId: string | undefined) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    setReady(false);
    if (!memberId) {
      setPrefs(null);
      setReady(true);
      return;
    }
    void readPrefs(memberId).then((p) => {
      if (!alive) return;
      setPrefs(p);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [memberId]);

  const save = useCallback(
    async (next: Prefs) => {
      setPrefs(next);
      if (memberId) await writePrefs(memberId, next);
    },
    [memberId],
  );

  return { prefs, ready, save };
}
