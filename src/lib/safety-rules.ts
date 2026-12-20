// Safety rules for goal presets and plan editing.
//
// Everything here is general fitness guidance, not medical advice. The rules
// are deliberately conservative: when a member's age band or health flag
// matches, the exercise is filtered out of an applied preset and replaced with
// a safer swap where one exists.
import type { PresetExercise } from "./goal-presets";

export type AgeBand = "teen" | "adult" | "50-64" | "65+";

export type HealthFlag =
  | "knee_pain"
  | "lower_back_pain"
  | "shoulder_injury"
  | "high_bp"
  | "diabetes"
  | "heart_condition"
  | "osteoporosis"
  | "pregnancy"
  | "recent_surgery"
  | "asthma";

export const AGE_BANDS: { id: AgeBand; label: string }[] = [
  { id: "teen", label: "Teen (under 18)" },
  { id: "adult", label: "Adult (18–49)" },
  { id: "50-64", label: "50–64" },
  { id: "65+", label: "65+" },
];

export const HEALTH_FLAGS: { id: HealthFlag; label: string }[] = [
  { id: "knee_pain", label: "Knee pain" },
  { id: "lower_back_pain", label: "Lower back pain" },
  { id: "shoulder_injury", label: "Shoulder injury" },
  { id: "high_bp", label: "High blood pressure" },
  { id: "diabetes", label: "Diabetes" },
  { id: "heart_condition", label: "Heart condition" },
  { id: "osteoporosis", label: "Osteoporosis" },
  { id: "pregnancy", label: "Pregnancy" },
  { id: "recent_surgery", label: "Recent surgery" },
  { id: "asthma", label: "Asthma" },
];

export type SafetySwap = {
  from: string;
  to: string;
  reason: string;
};

export type SafetyRule = {
  /** Set for age-band rules, absent for health-flag rules. */
  band?: AgeBand;
  /** Set for health-flag rules, absent for age-band rules. */
  flag?: HealthFlag;
  avoid: string[];
  swaps: SafetySwap[];
  intensityCap?: string;
  mustDo: string[];
};

export const SAFETY_RULES: SafetyRule[] = [
  {
    band: "teen",
    avoid: ["Deadlift", "Barbell back squat", "Sprint intervals", "Box jump"],
    swaps: [
      { from: "Deadlift", to: "Hip bridge", reason: "Heavy spinal loading is not recommended for growing bodies." },
      { from: "Barbell back squat", to: "Box squat", reason: "Learn the squat pattern before adding a loaded bar." },
      { from: "Sprint intervals", to: "Stationary bike", reason: "Maximal sprinting is better after a base is built." },
      { from: "Box jump", to: "Step-up", reason: "Low-impact stepping trains the same pattern with less risk." },
    ],
    intensityCap: "RPE 6–7, technique before load.",
    mustDo: ["Coach supervision", "Longer warm-up", "Technique before load"],
  },
  {
    band: "50-64",
    avoid: [],
    swaps: [],
    intensityCap: "Stop 2 reps short of failure.",
    mustDo: ["Longer warm-up", "Balance work", "Rest between sets"],
  },
  {
    band: "65+",
    avoid: [
      "Barbell back squat",
      "Deadlift",
      "Box jump",
      "Jump squat",
      "Burpee",
      "Sprint intervals",
      "Kettlebell swing",
    ],
    swaps: [
      { from: "Barbell back squat", to: "Box squat", reason: "No heavy spinal loading; a box squat controls depth." },
      { from: "Deadlift", to: "Hip bridge", reason: "No heavy spinal loading; the hip bridge trains the same muscles." },
      { from: "Box jump", to: "Step-up", reason: "No high-impact plyometrics." },
      { from: "Jump squat", to: "Wall sit", reason: "No high-impact plyometrics." },
      { from: "Burpee", to: "Incline treadmill walk", reason: "No high-impact or fall-risk moves." },
      { from: "Sprint intervals", to: "Stationary bike", reason: "No max-effort or max-speed work." },
      { from: "Kettlebell swing", to: "Pallof press", reason: "Avoid ballistic hip hinging when starting out." },
    ],
    intensityCap: "RPE 6–7, no max-effort lifts.",
    mustDo: ["Longer warm-up", "Balance work", "Rest between sets"],
  },
  {
    flag: "knee_pain",
    avoid: ["Barbell back squat", "Box jump", "Jump squat", "Walking lunge"],
    swaps: [
      { from: "Barbell back squat", to: "Box squat", reason: "A box limits depth and load on the knee." },
      { from: "Box jump", to: "Step-up", reason: "No jumping while the knee is sore." },
      { from: "Jump squat", to: "Step-up", reason: "No jumping while the knee is sore." },
      { from: "Walking lunge", to: "Step-up", reason: "A controlled step-up is easier on the knee." },
    ],
    intensityCap: "Stop if the knee pain rises above 3/10.",
    mustDo: ["Longer warm-up", "Rest between sets"],
  },
  {
    flag: "lower_back_pain",
    avoid: [
      "Deadlift",
      "Romanian deadlift",
      "Barbell back squat",
      "Sit-up",
      "Cable woodchop",
      "Kettlebell swing",
    ],
    swaps: [
      { from: "Deadlift", to: "Hip bridge", reason: "No heavy deadlifts while the back is sore." },
      { from: "Romanian deadlift", to: "Hip bridge", reason: "No loaded hip hinges while the back is sore." },
      { from: "Barbell back squat", to: "Box squat", reason: "Less spinal loading than a back squat." },
      { from: "Sit-up", to: "Dead bug", reason: "Avoid loaded spinal flexion." },
      { from: "Cable woodchop", to: "Pallof press", reason: "Anti-rotation is safer than loaded twisting." },
      { from: "Kettlebell swing", to: "Pallof press", reason: "Avoid ballistic hip hinging." },
    ],
    intensityCap: "Keep the effort moderate and stop on any sharp pain.",
    mustDo: ["Longer warm-up", "Rest between sets"],
  },
  {
    flag: "shoulder_injury",
    avoid: ["Overhead press", "Bench press", "Push-up", "Incline press"],
    swaps: [
      { from: "Overhead press", to: "Landmine press", reason: "A landmine press keeps the shoulder in a safer range." },
      { from: "Bench press", to: "Floor press", reason: "A floor press limits the bottom range." },
      { from: "Push-up", to: "Incline push-up", reason: "An incline reduces shoulder load." },
      { from: "Incline press", to: "Floor press", reason: "A floor press limits the bottom range." },
    ],
    intensityCap: "Keep to a pain-free range of motion.",
    mustDo: ["Longer warm-up", "Rest between sets"],
  },
  {
    flag: "high_bp",
    avoid: ["Sprint intervals", "Deadlift", "Barbell back squat", "Box jump"],
    swaps: [
      { from: "Sprint intervals", to: "Stationary bike", reason: "No max sprints or breath-holding." },
      { from: "Deadlift", to: "Hip bridge", reason: "No heavy breath-holding lifts." },
      { from: "Barbell back squat", to: "Box squat", reason: "Keep the load and breath-holding moderate." },
      { from: "Box jump", to: "Step-up", reason: "Keep intensity moderate and impact low." },
    ],
    intensityCap: "Moderate intensity only; never hold your breath under load.",
    mustDo: ["Longer warm-up", "Rest between sets"],
  },
  {
    flag: "diabetes",
    avoid: [],
    swaps: [],
    intensityCap: "Keep intensity moderate and steady.",
    mustDo: ["Check blood sugar before and after training", "Carry a fast-acting carbohydrate", "Longer warm-up"],
  },
  {
    flag: "heart_condition",
    avoid: ["Sprint intervals", "Deadlift", "Barbell back squat", "Box jump"],
    swaps: [
      { from: "Sprint intervals", to: "Stationary bike", reason: "No max sprints or breath-holding." },
      { from: "Deadlift", to: "Hip bridge", reason: "No heavy breath-holding lifts." },
      { from: "Barbell back squat", to: "Box squat", reason: "Keep the load and breath-holding moderate." },
      { from: "Box jump", to: "Step-up", reason: "Keep intensity moderate and impact low." },
    ],
    intensityCap: "Moderate intensity only; keep to RPE 5–6.",
    mustDo: ["Longer warm-up", "Rest between sets", "Stop on chest pain, dizziness or breathlessness"],
  },
  {
    flag: "osteoporosis",
    avoid: [
      "Barbell back squat",
      "Deadlift",
      "Box jump",
      "Jump squat",
      "Sprint intervals",
      "Burpee",
      "Kettlebell swing",
    ],
    swaps: [
      { from: "Barbell back squat", to: "Box squat", reason: "No heavy spinal loading." },
      { from: "Deadlift", to: "Hip bridge", reason: "No heavy spinal loading." },
      { from: "Box jump", to: "Step-up", reason: "No high-impact plyometrics." },
      { from: "Jump squat", to: "Wall sit", reason: "No high-impact plyometrics." },
      { from: "Sprint intervals", to: "Stationary bike", reason: "No max-effort work." },
      { from: "Burpee", to: "Incline treadmill walk", reason: "No high-impact or fall-risk moves." },
      { from: "Kettlebell swing", to: "Pallof press", reason: "Avoid ballistic hip hinging and loaded flexion." },
    ],
    intensityCap: "No max-effort lifts; stop 2 reps short.",
    mustDo: ["Longer warm-up", "Balance work", "Rest between sets"],
  },
  {
    flag: "pregnancy",
    avoid: ["Box jump", "Jump squat", "Burpee", "Sit-up", "Bench press", "Sprint intervals"],
    swaps: [
      { from: "Box jump", to: "Step-up", reason: "No contact or fall-risk moves." },
      { from: "Jump squat", to: "Wall sit", reason: "No contact or fall-risk moves." },
      { from: "Burpee", to: "Incline treadmill walk", reason: "No contact or fall-risk moves." },
      { from: "Sit-up", to: "Dead bug", reason: "Avoid lying flat on the back after the first trimester." },
      { from: "Bench press", to: "Incline push-up", reason: "Avoid lying flat on the back after the first trimester." },
      { from: "Sprint intervals", to: "Stationary bike", reason: "Keep to a conversational pace." },
    ],
    intensityCap: "Keep to a conversational pace and stop if uncomfortable.",
    mustDo: ["Longer warm-up", "Rest between sets", "Ask your doctor about exercise in each trimester"],
  },
  {
    flag: "recent_surgery",
    avoid: ["Deadlift", "Barbell back squat", "Box jump", "Burpee", "Sprint intervals"],
    swaps: [
      { from: "Deadlift", to: "Hip bridge", reason: "No heavy loading after surgery." },
      { from: "Barbell back squat", to: "Box squat", reason: "No heavy loading after surgery." },
      { from: "Box jump", to: "Step-up", reason: "No impact after surgery." },
      { from: "Burpee", to: "Incline treadmill walk", reason: "No impact or fall-risk moves after surgery." },
      { from: "Sprint intervals", to: "Stationary bike", reason: "Keep effort light after surgery." },
    ],
    intensityCap: "Start light and follow your surgeon's advice.",
    mustDo: ["Longer warm-up", "Rest between sets"],
  },
  {
    flag: "asthma",
    avoid: ["Sprint intervals", "Burpee"],
    swaps: [
      { from: "Sprint intervals", to: "Stationary bike", reason: "Longer intervals are easier to control than max sprints." },
      { from: "Burpee", to: "Incline treadmill walk", reason: "Keep the breathing demand steady." },
    ],
    intensityCap: "Keep the effort steady and stop if breathing feels tight.",
    mustDo: ["Keep the inhaler within reach", "Longer warm-up", "Rest between sets"],
  },
];

export function ageBandFromAge(age: number | null | undefined): AgeBand | null {
  if (age == null) return null;
  if (age < 18) return "teen";
  if (age < 50) return "adult";
  if (age < 65) return "50-64";
  return "65+";
}

export function rulesFor(age: number | null | undefined, flags: string[]): SafetyRule[] {
  const band = ageBandFromAge(age);
  const selected = new Set(flags);
  return SAFETY_RULES.filter(
    (rule) =>
      (rule.band && rule.band === band) ||
      (rule.flag && selected.has(rule.flag)),
  );
}

export type SafetyAssessment = {
  band: AgeBand | null;
  flags: string[];
  avoid: string[];
  swaps: SafetySwap[];
  intensityCaps: string[];
  mustDo: string[];
  /** Heart condition, pregnancy, recent surgery or 65+ starting out. */
  doctorClearance: boolean;
};

export function assessSafety(
  age: number | null | undefined,
  flags: string[] = [],
): SafetyAssessment {
  const rules = rulesFor(age, flags);
  const band = ageBandFromAge(age);
  const avoid = [...new Set(rules.flatMap((rule) => rule.avoid))];
  const swaps: SafetySwap[] = [];
  const seenSwap = new Set<string>();
  for (const rule of rules) {
    for (const swap of rule.swaps) {
      if (seenSwap.has(swap.from)) continue;
      seenSwap.add(swap.from);
      swaps.push(swap);
    }
  }
  const intensityCaps = [...new Set(rules.map((rule) => rule.intensityCap).filter(Boolean))] as string[];
  const mustDo = [...new Set(rules.flatMap((rule) => rule.mustDo))];
  const clearanceFlags: string[] = ["heart_condition", "pregnancy", "recent_surgery"];
  return {
    band,
    flags,
    avoid,
    swaps,
    intensityCaps,
    mustDo,
    doctorClearance:
      band === "65+" || flags.some((flag) => clearanceFlags.includes(flag)),
  };
}

/** True when this exercise name is on the avoid list for the member. */
export function avoidedReason(
  exerciseName: string,
  age: number | null | undefined,
  flags: string[] = [],
): { reason: string; swap: SafetySwap | null } | null {
  const assessment = assessSafety(age, flags);
  if (!assessment.avoid.includes(exerciseName)) return null;
  const swap = assessment.swaps.find((item) => item.from === exerciseName) ?? null;
  return {
    reason: swap?.reason ?? "This exercise is on the avoid list for this member.",
    swap,
  };
}

export type SafetyChange = {
  from: string;
  to: string | null;
  reason: string;
};

/**
 * Filters a plan for one member. Every avoided exercise is swapped when a safe
 * replacement exists, otherwise it is removed. Returns the cleaned plan and a
 * readable list of what changed.
 */
export function applySafety<T extends Pick<PresetExercise, "exercise_name">>(
  exercises: T[],
  age: number | null | undefined,
  flags: string[] = [],
): { exercises: T[]; changes: SafetyChange[] } {
  const assessment = assessSafety(age, flags);
  const swapByFrom = new Map(assessment.swaps.map((swap) => [swap.from, swap]));
  const changes: SafetyChange[] = [];
  const out: T[] = [];
  for (const exercise of exercises) {
    if (!assessment.avoid.includes(exercise.exercise_name)) {
      out.push(exercise);
      continue;
    }
    const swap = swapByFrom.get(exercise.exercise_name);
    if (swap) {
      out.push({ ...exercise, exercise_name: swap.to });
      changes.push({ from: swap.from, to: swap.to, reason: swap.reason });
    } else {
      changes.push({
        from: exercise.exercise_name,
        to: null,
        reason: "Removed: this exercise is on the avoid list and has no safe swap.",
      });
    }
  }
  return { exercises: out, changes };
}
