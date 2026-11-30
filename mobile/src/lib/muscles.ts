/**
 * Maps a free-text exercise name to the muscle groups it trains, and sums how
 * much each group was worked.
 *
 * Exercise names are free text (no catalog in the database), so this is a
 * keyword match, not a lookup. First rule that matches wins.
 *
 * shortcut: keyword matching, not a real exercise catalog. Names it does not
 * recognise fall into "other" and are left off the body map. Upgrade to a
 * mapped exercise_id column if a catalog is added.
 */

export type MuscleGroup =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "legs"
  | "glutes"
  | "core"
  | "calves"
  | "forearms";

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  legs: "Legs",
  glutes: "Glutes",
  core: "Core",
  calves: "Calves",
  forearms: "Forearms",
};

/** Ordered: the most specific phrase must come before the words it contains. */
const RULES: { re: RegExp; groups: MuscleGroup[] }[] = [
  { re: /leg\s*ext|leg\s*press|squat|lunge|quad|split squat|step.?up|hack/, groups: ["legs"] },
  { re: /rdl|romanian|hip thrust|glute|hip bridge/, groups: ["glutes"] },
  { re: /deadlift/, groups: ["back", "glutes", "legs"] },
  { re: /leg curl|hamstring/, groups: ["legs"] },
  { re: /calf|calve/, groups: ["calves"] },
  { re: /tricep|pushdown|push.?down|skull|close.?grip|overhead ext|french press/, groups: ["triceps"] },
  { re: /curl|bicep|chin.?up|preacher/, groups: ["biceps"] },
  { re: /lateral|side raise|front raise|rear delt|arnold|overhead press|shoulder|ohp|delt/, groups: ["shoulders"] },
  { re: /shrug|upright row/, groups: ["shoulders", "back"] },
  { re: /bench|chest|pec|fly|flye|dip|push.?up/, groups: ["chest"] },
  { re: /row|pull.?up|pull.?down|lat\b|pulldown|pull over|pullover/, groups: ["back"] },
  { re: /press/, groups: ["chest"] }, // bare "press" after the specific presses above
  { re: /plank|crunch|sit.?up|ab\b|abs\b|core|russian|leg raise|hanging|oblique/, groups: ["core"] },
  { re: /forearm|wrist|grip/, groups: ["forearms"] },
];

/** Muscle groups an exercise name trains, or [] when unrecognised. */
export function musclesFor(name: string): MuscleGroup[] {
  const n = name.toLowerCase();
  for (const r of RULES) if (r.re.test(n)) return r.groups;
  return [];
}

export type MuscleVolume = { group: MuscleGroup; volume: number; sets: number };

/**
 * Sums set volume (reps x weight, min 1 per set so bodyweight sets still count)
 * per muscle group. A set that hits several groups adds to each.
 */
export function musclesWorked(
  sets: { exercise_name: string; reps: number | null; weight_kg: number | null }[],
): MuscleVolume[] {
  const acc = new Map<MuscleGroup, { volume: number; sets: number }>();
  for (const s of sets) {
    const groups = musclesFor(s.exercise_name);
    if (!groups.length) continue;
    // Weighted sets count reps x kg; bodyweight sets fall back to rep count.
    const load = (s.reps ?? 0) * (s.weight_kg ?? 0) || (s.reps ?? 0) || 1;
    for (const g of groups) {
      const cur = acc.get(g) ?? { volume: 0, sets: 0 };
      cur.volume += load;
      cur.sets += 1;
      acc.set(g, cur);
    }
  }
  return [...acc.entries()]
    .map(([group, v]) => ({ group, ...v }))
    .sort((a, b) => b.volume - a.volume);
}
