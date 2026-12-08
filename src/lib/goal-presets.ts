// Built-in goal presets: one training template and one diet guide per goal.
//
// The diet text is general fitness guidance, not medical advice. A coach can
// edit every generated plan afterwards through the normal Workouts and Diet
// screens.

export type GoalId =
  | "fat-loss"
  | "muscle"
  | "strength"
  | "general"
  | "beginner"
  | "endurance"
  | "weight-gain"
  | "senior"
  | "rehab";

/** One exercise line in a preset. `day_label` is the training day or split. */
export type PresetExercise = {
  day_label: string;
  exercise_name: string;
  sets: number;
  reps: string;
  rest_seconds: number;
};

export type PresetDietMeal = {
  name: string;
  timing: string;
  veg: string[];
  nonVeg: string[];
};

export type DietPref = "veg" | "nonveg" | "egg" | "vegan";

export const DIET_PREFS: { id: DietPref; label: string; short: string }[] = [
  { id: "veg", label: "Vegetarian", short: "Veg" },
  { id: "nonveg", label: "Non-vegetarian", short: "Non-veg" },
  { id: "egg", label: "Eggetarian (veg + eggs)", short: "Egg" },
  { id: "vegan", label: "Vegan (no dairy, eggs, meat, fish, honey)", short: "Vegan" },
];

export function dietPrefLabel(id: string | null | undefined, short = false): string {
  const pref = DIET_PREFS.find((p) => p.id === id);
  return pref ? (short ? pref.short : pref.label) : "";
}

const MEAT_FISH = /chicken|fish|mutton|prawn|meat|tuna|salmon|keema/i;
const EGG = /\begg/i;

// Dairy and honey items swapped for plant-protein equivalents, matched on the
// food name. Order matters: the first match wins.
const VEGAN_SWAPS: [RegExp, string][] = [
  [/paneer/i, "Tofu"],
  [/greek yoghurt|yoghurt|yogurt|curd|dahi/i, "Soy curd"],
  [/buttermilk|chaas/i, "Soy buttermilk"],
  [/whey/i, "Pea protein shake"],
  [/milk/i, "Soy milk"],
  [/ghee|butter/i, "Peanut butter"],
  [/cheese/i, "Roasted chana"],
  [/honey/i, "Jaggery"],
];

export const VEGAN_FORBIDDEN =
  /paneer|(?<!soy )curd|dahi|yoghurt|yogurt|(?<!peanut )butter(?!milk)|(?<!soy )buttermilk|ghee|cheese|whey|(?<!soy |butter)milk|honey|\begg|chicken|fish|mutton|prawn|meat|tuna|salmon|keema/i;

const VEGAN_ANY = /greek yoghurt|yoghurt|yogurt|paneer|curd|dahi|buttermilk|chaas|whey|(?<!peanut )butter|ghee|cheese|honey|milk/gi;

function swapVegan(food: string): string {
  // One pass, so "Soy milk" is never swapped again. "Oats with milk" keeps
  // its shape: "Oats with soy milk".
  return food.replace(VEGAN_ANY, (hit, offset: number) => {
    const swap = VEGAN_SWAPS.find(([pattern]) => pattern.test(hit))?.[1] ?? hit;
    return offset === 0 ? swap : swap.toLowerCase();
  });
}

/**
 * The [food, portion, food, portion...] list for one meal and one preference.
 * Veg and non-veg come from the preset; eggetarian uses the non-veg meal when
 * it has eggs and no meat or fish, otherwise the veg meal; vegan is the veg
 * meal with dairy and honey swapped for plant protein.
 */
export function mealFor(meal: PresetDietMeal, pref: DietPref): string[] {
  if (pref === "nonveg") return meal.nonVeg;
  if (pref === "veg") return meal.veg;
  if (pref === "egg") {
    const nonVeg = meal.nonVeg.join(" ");
    return EGG.test(nonVeg) && !MEAT_FISH.test(nonVeg) ? meal.nonVeg : meal.veg;
  }
  return meal.veg.map((value, i) => (i % 2 === 0 ? swapVegan(value) : value));
}

export type GoalPreset = {
  id: GoalId;
  label: string;
  blurb: string;
  plan: {
    name: string;
    daysPerWeek: number;
    split: string;
    exercises: PresetExercise[];
  };
  diet: {
    calorieApproach: string;
    /** Grams of protein per kilogram of body weight, as a readable range. */
    proteinPerKg: string;
    sampleDay: PresetDietMeal[];
  };
};

export const GOALS: GoalPreset[] = [
  {
    id: "fat-loss",
    label: "Fat loss",
    blurb: "Lose fat while keeping muscle: strength work plus short conditioning.",
    plan: {
      name: "Fat loss · 4 day strength and conditioning",
      daysPerWeek: 4,
      split: "Upper / Lower / Conditioning / Full body",
      exercises: [
        { day_label: "Day 1 · Upper", exercise_name: "Bench press", sets: 4, reps: "8", rest_seconds: 90 },
        { day_label: "Day 1 · Upper", exercise_name: "Seated row", sets: 4, reps: "10", rest_seconds: 90 },
        { day_label: "Day 1 · Upper", exercise_name: "Overhead press", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day 1 · Upper", exercise_name: "Kettlebell swing", sets: 4, reps: "15", rest_seconds: 45 },
        { day_label: "Day 2 · Lower", exercise_name: "Goblet squat", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day 2 · Lower", exercise_name: "Romanian deadlift", sets: 3, reps: "10", rest_seconds: 90 },
        { day_label: "Day 2 · Lower", exercise_name: "Walking lunge", sets: 3, reps: "10 each leg", rest_seconds: 60 },
        { day_label: "Day 2 · Lower", exercise_name: "Box jump", sets: 3, reps: "8", rest_seconds: 60 },
        { day_label: "Day 3 · Conditioning", exercise_name: "Sprint intervals", sets: 8, reps: "20 seconds", rest_seconds: 60 },
        { day_label: "Day 3 · Conditioning", exercise_name: "Jump squat", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day 3 · Conditioning", exercise_name: "Burpee", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day 3 · Conditioning", exercise_name: "Sit-up", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Day 4 · Full body", exercise_name: "Leg press", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day 4 · Full body", exercise_name: "Push-up", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day 4 · Full body", exercise_name: "Lat pulldown", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day 4 · Full body", exercise_name: "Plank", sets: 3, reps: "40 seconds", rest_seconds: 45 },
      ],
    },
    diet: {
      calorieApproach: "A small deficit, about 300–500 kcal below maintenance.",
      proteinPerKg: "1.6–2.0 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "8:00",
          veg: ["Poha with peanuts", "1 bowl", "Green tea", "1 cup"],
          nonVeg: ["Egg bhurji", "2 eggs", "Whole-wheat toast", "1 slice"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Dal", "1 bowl", "Roti", "2", "Mixed sabzi and salad", "1 plate"],
          nonVeg: ["Grilled chicken", "120 g", "Rice", "1 cup", "Salad", "1 plate"],
        },
        {
          name: "Snack",
          timing: "17:00",
          veg: ["Sprouts chaat", "1 bowl", "Buttermilk", "1 glass"],
          nonVeg: ["Boiled eggs", "2", "Black coffee", "1 cup"],
        },
        {
          name: "Dinner",
          timing: "20:30",
          veg: ["Paneer bhurji", "100 g", "Roti", "2", "Steamed vegetables", "1 bowl"],
          nonVeg: ["Fish curry", "150 g", "Rice", "1 small cup", "Steamed vegetables", "1 bowl"],
        },
      ],
    },
  },
  {
    id: "muscle",
    label: "Muscle building",
    blurb: "Hypertrophy split with enough volume to add lean mass.",
    plan: {
      name: "Muscle building · 5 day push pull legs",
      daysPerWeek: 5,
      split: "Push / Pull / Legs / Upper / Lower",
      exercises: [
        { day_label: "Push", exercise_name: "Bench press", sets: 4, reps: "8", rest_seconds: 90 },
        { day_label: "Push", exercise_name: "Overhead press", sets: 4, reps: "10", rest_seconds: 90 },
        { day_label: "Push", exercise_name: "Incline press", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Push", exercise_name: "Lateral raise", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Push", exercise_name: "Triceps pushdown", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Pull", exercise_name: "Deadlift", sets: 3, reps: "5", rest_seconds: 150 },
        { day_label: "Pull", exercise_name: "Lat pulldown", sets: 4, reps: "10", rest_seconds: 90 },
        { day_label: "Pull", exercise_name: "Seated row", sets: 4, reps: "10", rest_seconds: 90 },
        { day_label: "Pull", exercise_name: "Bicep curl", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Pull", exercise_name: "Face pull", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Legs", exercise_name: "Barbell back squat", sets: 4, reps: "8", rest_seconds: 120 },
        { day_label: "Legs", exercise_name: "Romanian deadlift", sets: 3, reps: "10", rest_seconds: 90 },
        { day_label: "Legs", exercise_name: "Leg press", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Legs", exercise_name: "Walking lunge", sets: 3, reps: "12 each leg", rest_seconds: 60 },
        { day_label: "Legs", exercise_name: "Calf raise", sets: 4, reps: "15", rest_seconds: 45 },
        { day_label: "Upper", exercise_name: "Incline press", sets: 4, reps: "10", rest_seconds: 90 },
        { day_label: "Upper", exercise_name: "Seated row", sets: 4, reps: "10", rest_seconds: 90 },
        { day_label: "Upper", exercise_name: "Push-up", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Upper", exercise_name: "Lateral raise", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Upper", exercise_name: "Bicep curl", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Lower", exercise_name: "Box squat", sets: 4, reps: "10", rest_seconds: 90 },
        { day_label: "Lower", exercise_name: "Hip bridge", sets: 4, reps: "12", rest_seconds: 60 },
        { day_label: "Lower", exercise_name: "Leg curl", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Lower", exercise_name: "Step-up", sets: 3, reps: "10 each leg", rest_seconds: 60 },
        { day_label: "Lower", exercise_name: "Plank", sets: 3, reps: "45 seconds", rest_seconds: 45 },
      ],
    },
    diet: {
      calorieApproach: "A small surplus, about 250–400 kcal above maintenance.",
      proteinPerKg: "1.6–2.2 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "7:30",
          veg: ["Oats with milk and banana", "1 bowl", "Almonds", "10"],
          nonVeg: ["Egg omelette", "3 eggs", "Whole-wheat toast", "2 slices"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Rajma", "1 bowl", "Rice", "1 cup", "Curd", "1 bowl"],
          nonVeg: ["Chicken curry", "150 g", "Rice", "1 cup", "Salad", "1 plate"],
        },
        {
          name: "Snack",
          timing: "16:30",
          veg: ["Paneer tikka", "100 g", "Fruit", "1"],
          nonVeg: ["Boiled eggs", "3", "Peanut butter toast", "1 slice"],
        },
        {
          name: "Dinner",
          timing: "20:30",
          veg: ["Dal", "1 bowl", "Roti", "3", "Paneer sabzi", "1 bowl"],
          nonVeg: ["Grilled fish", "150 g", "Roti", "2", "Vegetables", "1 bowl"],
        },
        {
          name: "Before bed",
          timing: "22:30",
          veg: ["Milk", "1 glass"],
          nonVeg: ["Greek yoghurt", "1 cup"],
        },
      ],
    },
  },
  {
    id: "strength",
    label: "Strength",
    blurb: "Low reps, long rests, and the big lifts done well.",
    plan: {
      name: "Strength · 4 day squat bench deadlift press",
      daysPerWeek: 4,
      split: "Squat / Bench / Deadlift / Press",
      exercises: [
        { day_label: "Squat day", exercise_name: "Barbell back squat", sets: 5, reps: "5", rest_seconds: 180 },
        { day_label: "Squat day", exercise_name: "Box squat", sets: 3, reps: "8", rest_seconds: 120 },
        { day_label: "Squat day", exercise_name: "Walking lunge", sets: 3, reps: "10 each leg", rest_seconds: 90 },
        { day_label: "Squat day", exercise_name: "Plank", sets: 3, reps: "45 seconds", rest_seconds: 60 },
        { day_label: "Bench day", exercise_name: "Bench press", sets: 5, reps: "5", rest_seconds: 180 },
        { day_label: "Bench day", exercise_name: "Overhead press", sets: 4, reps: "6", rest_seconds: 120 },
        { day_label: "Bench day", exercise_name: "Floor press", sets: 3, reps: "8", rest_seconds: 90 },
        { day_label: "Bench day", exercise_name: "Face pull", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Deadlift day", exercise_name: "Deadlift", sets: 5, reps: "3", rest_seconds: 240 },
        { day_label: "Deadlift day", exercise_name: "Romanian deadlift", sets: 3, reps: "8", rest_seconds: 120 },
        { day_label: "Deadlift day", exercise_name: "Seated row", sets: 4, reps: "8", rest_seconds: 90 },
        { day_label: "Deadlift day", exercise_name: "Farmer carry", sets: 3, reps: "40 metres", rest_seconds: 90 },
        { day_label: "Press day", exercise_name: "Overhead press", sets: 5, reps: "5", rest_seconds: 180 },
        { day_label: "Press day", exercise_name: "Incline press", sets: 3, reps: "8", rest_seconds: 90 },
        { day_label: "Press day", exercise_name: "Lat pulldown", sets: 4, reps: "8", rest_seconds: 90 },
        { day_label: "Press day", exercise_name: "Pallof press", sets: 3, reps: "12", rest_seconds: 45 },
      ],
    },
    diet: {
      calorieApproach: "Maintenance to a slight surplus on training days.",
      proteinPerKg: "1.6–2.0 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "8:00",
          veg: ["Upma with vegetables", "1 bowl", "Curd", "1 bowl"],
          nonVeg: ["Egg bhurji", "3 eggs", "Roti", "2"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Dal", "1 bowl", "Rice", "1 cup", "Sabzi", "1 bowl"],
          nonVeg: ["Chicken curry", "150 g", "Rice", "1 cup", "Salad", "1 plate"],
        },
        {
          name: "Snack",
          timing: "17:00",
          veg: ["Roasted chana", "1 handful", "Banana", "1"],
          nonVeg: ["Boiled eggs", "2", "Milk", "1 glass"],
        },
        {
          name: "Dinner",
          timing: "20:30",
          veg: ["Paneer sabzi", "100 g", "Roti", "2", "Salad", "1 plate"],
          nonVeg: ["Grilled chicken", "150 g", "Roti", "2", "Vegetables", "1 bowl"],
        },
      ],
    },
  },
  {
    id: "general",
    label: "General fitness",
    blurb: "Three balanced days that cover strength, heart and mobility.",
    plan: {
      name: "General fitness · 3 day full body",
      daysPerWeek: 3,
      split: "Full body A / B / C",
      exercises: [
        { day_label: "Day A", exercise_name: "Goblet squat", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day A", exercise_name: "Push-up", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day A", exercise_name: "Lat pulldown", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day A", exercise_name: "Hip bridge", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day A", exercise_name: "Plank", sets: 3, reps: "30 seconds", rest_seconds: 45 },
        { day_label: "Day A", exercise_name: "Incline treadmill walk", sets: 1, reps: "20 minutes", rest_seconds: 0 },
        { day_label: "Day B", exercise_name: "Leg press", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day B", exercise_name: "Incline press", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day B", exercise_name: "Seated row", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day B", exercise_name: "Step-up", sets: 3, reps: "10 each leg", rest_seconds: 60 },
        { day_label: "Day B", exercise_name: "Dead bug", sets: 3, reps: "10", rest_seconds: 45 },
        { day_label: "Day B", exercise_name: "Stationary bike", sets: 1, reps: "15 minutes", rest_seconds: 0 },
        { day_label: "Day C", exercise_name: "Box squat", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day C", exercise_name: "Landmine press", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day C", exercise_name: "Band pull-apart", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Day C", exercise_name: "Kettlebell swing", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Day C", exercise_name: "Cable woodchop", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Day C", exercise_name: "Wall sit", sets: 3, reps: "30 seconds", rest_seconds: 45 },
        { day_label: "Day C", exercise_name: "Treadmill run", sets: 1, reps: "15 minutes", rest_seconds: 0 },
      ],
    },
    diet: {
      calorieApproach: "Maintenance, with a little more on training days.",
      proteinPerKg: "1.4–1.8 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "8:00",
          veg: ["Besan chilla", "2", "Mint chutney", "2 spoons"],
          nonVeg: ["Boiled eggs", "2", "Fruit", "1"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Dal", "1 bowl", "Roti", "2", "Sabzi", "1 bowl"],
          nonVeg: ["Chicken curry", "120 g", "Rice", "1 cup", "Salad", "1 plate"],
        },
        {
          name: "Snack",
          timing: "17:00",
          veg: ["Fruit", "1", "Roasted chana", "1 handful"],
          nonVeg: ["Greek yoghurt", "1 cup"],
        },
        {
          name: "Dinner",
          timing: "20:30",
          veg: ["Dal khichdi", "1 bowl", "Curd", "1 bowl"],
          nonVeg: ["Fish curry", "150 g", "Rice", "1 small cup", "Vegetables", "1 bowl"],
        },
      ],
    },
  },
  {
    id: "beginner",
    label: "Beginner",
    blurb: "Learn the movements first: three short, simple sessions.",
    plan: {
      name: "Beginner · 3 day full body",
      daysPerWeek: 3,
      split: "Full body A / B / C",
      exercises: [
        { day_label: "Day A", exercise_name: "Goblet squat", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day A", exercise_name: "Incline push-up", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day A", exercise_name: "Lat pulldown", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day A", exercise_name: "Hip bridge", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day A", exercise_name: "Plank", sets: 3, reps: "20 seconds", rest_seconds: 45 },
        { day_label: "Day B", exercise_name: "Box squat", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day B", exercise_name: "Seated row", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day B", exercise_name: "Wall push-up", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day B", exercise_name: "Dead bug", sets: 3, reps: "8", rest_seconds: 45 },
        { day_label: "Day B", exercise_name: "Incline treadmill walk", sets: 1, reps: "15 minutes", rest_seconds: 0 },
        { day_label: "Day C", exercise_name: "Leg press", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day C", exercise_name: "Band pull-apart", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Day C", exercise_name: "Step-up", sets: 3, reps: "8 each leg", rest_seconds: 60 },
        { day_label: "Day C", exercise_name: "Cat-cow", sets: 2, reps: "8", rest_seconds: 30 },
        { day_label: "Day C", exercise_name: "Stationary bike", sets: 1, reps: "10 minutes", rest_seconds: 0 },
      ],
    },
    diet: {
      calorieApproach: "Maintenance. Build the habit before changing the plate.",
      proteinPerKg: "1.2–1.6 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "8:00",
          veg: ["Poha with peanuts", "1 bowl", "Milk", "1 glass"],
          nonVeg: ["Egg bhurji", "2 eggs", "Roti", "1"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Dal", "1 bowl", "Rice", "1 cup", "Sabzi", "1 bowl"],
          nonVeg: ["Chicken curry", "100 g", "Rice", "1 cup", "Salad", "1 plate"],
        },
        {
          name: "Snack",
          timing: "17:00",
          veg: ["Fruit", "1", "Sprouts", "1 bowl"],
          nonVeg: ["Boiled egg", "1"],
        },
        {
          name: "Dinner",
          timing: "20:30",
          veg: ["Roti", "2", "Paneer sabzi", "1 bowl", "Salad", "1 plate"],
          nonVeg: ["Grilled fish", "120 g", "Roti", "2", "Vegetables", "1 bowl"],
        },
      ],
    },
  },
  {
    id: "endurance",
    label: "Endurance",
    blurb: "Steady cardio with a little strength to keep the engine strong.",
    plan: {
      name: "Endurance · 5 day cardio base",
      daysPerWeek: 5,
      split: "Run / Bike / Row / Walk / Intervals",
      exercises: [
        { day_label: "Day 1 · Run", exercise_name: "Treadmill run", sets: 1, reps: "30 minutes", rest_seconds: 0 },
        { day_label: "Day 1 · Run", exercise_name: "Plank", sets: 3, reps: "40 seconds", rest_seconds: 45 },
        { day_label: "Day 1 · Run", exercise_name: "Wall sit", sets: 3, reps: "30 seconds", rest_seconds: 45 },
        { day_label: "Day 2 · Bike", exercise_name: "Stationary bike", sets: 1, reps: "40 minutes", rest_seconds: 0 },
        { day_label: "Day 2 · Bike", exercise_name: "Dead bug", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Day 2 · Bike", exercise_name: "Calf raise", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Day 3 · Row", exercise_name: "Rowing machine", sets: 1, reps: "25 minutes", rest_seconds: 0 },
        { day_label: "Day 3 · Row", exercise_name: "Push-up", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day 3 · Row", exercise_name: "Walking lunge", sets: 3, reps: "12 each leg", rest_seconds: 60 },
        { day_label: "Day 4 · Walk", exercise_name: "Incline treadmill walk", sets: 1, reps: "45 minutes", rest_seconds: 0 },
        { day_label: "Day 4 · Walk", exercise_name: "Pallof press", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Day 4 · Walk", exercise_name: "Hip bridge", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Day 5 · Intervals", exercise_name: "Sprint intervals", sets: 6, reps: "30 seconds", rest_seconds: 90 },
        { day_label: "Day 5 · Intervals", exercise_name: "Kettlebell swing", sets: 3, reps: "15", rest_seconds: 45 },
        { day_label: "Day 5 · Intervals", exercise_name: "Plank", sets: 3, reps: "45 seconds", rest_seconds: 45 },
      ],
    },
    diet: {
      calorieApproach: "Maintenance, with extra carbs before long sessions.",
      proteinPerKg: "1.4–1.8 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "7:00",
          veg: ["Oats with milk and banana", "1 bowl", "Almonds", "10"],
          nonVeg: ["Egg omelette", "2 eggs", "Toast", "2 slices"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Rajma chawal", "1 plate", "Curd", "1 bowl"],
          nonVeg: ["Chicken curry", "120 g", "Rice", "1 cup", "Salad", "1 plate"],
        },
        {
          name: "Snack",
          timing: "16:30",
          veg: ["Fruit", "1", "Peanut chikki", "1 small"],
          nonVeg: ["Boiled eggs", "2"],
        },
        {
          name: "Dinner",
          timing: "20:30",
          veg: ["Dal", "1 bowl", "Roti", "2", "Sabzi", "1 bowl"],
          nonVeg: ["Grilled fish", "150 g", "Roti", "2", "Vegetables", "1 bowl"],
        },
      ],
    },
  },
  {
    id: "weight-gain",
    label: "Weight gain",
    blurb: "Lift heavy, eat a little more, and add weight slowly.",
    plan: {
      name: "Weight gain · 4 day upper lower",
      daysPerWeek: 4,
      split: "Upper A / Lower A / Upper B / Lower B",
      exercises: [
        { day_label: "Upper A", exercise_name: "Bench press", sets: 4, reps: "6", rest_seconds: 120 },
        { day_label: "Upper A", exercise_name: "Seated row", sets: 4, reps: "8", rest_seconds: 90 },
        { day_label: "Upper A", exercise_name: "Overhead press", sets: 3, reps: "8", rest_seconds: 90 },
        { day_label: "Upper A", exercise_name: "Bicep curl", sets: 3, reps: "10", rest_seconds: 45 },
        { day_label: "Lower A", exercise_name: "Barbell back squat", sets: 4, reps: "6", rest_seconds: 150 },
        { day_label: "Lower A", exercise_name: "Romanian deadlift", sets: 3, reps: "8", rest_seconds: 120 },
        { day_label: "Lower A", exercise_name: "Leg press", sets: 3, reps: "10", rest_seconds: 90 },
        { day_label: "Lower A", exercise_name: "Calf raise", sets: 4, reps: "12", rest_seconds: 45 },
        { day_label: "Upper B", exercise_name: "Incline press", sets: 4, reps: "8", rest_seconds: 90 },
        { day_label: "Upper B", exercise_name: "Lat pulldown", sets: 4, reps: "8", rest_seconds: 90 },
        { day_label: "Upper B", exercise_name: "Lateral raise", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Upper B", exercise_name: "Triceps pushdown", sets: 3, reps: "10", rest_seconds: 45 },
        { day_label: "Lower B", exercise_name: "Deadlift", sets: 3, reps: "5", rest_seconds: 180 },
        { day_label: "Lower B", exercise_name: "Hip bridge", sets: 4, reps: "10", rest_seconds: 60 },
        { day_label: "Lower B", exercise_name: "Leg curl", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Lower B", exercise_name: "Walking lunge", sets: 3, reps: "10 each leg", rest_seconds: 60 },
      ],
    },
    diet: {
      calorieApproach: "A surplus of about 300–500 kcal above maintenance.",
      proteinPerKg: "1.6–2.2 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "8:00",
          veg: ["Paratha with curd", "2", "Banana", "1"],
          nonVeg: ["Egg bhurji", "3 eggs", "Roti", "2"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Dal", "1 bowl", "Rice", "1.5 cups", "Paneer sabzi", "1 bowl"],
          nonVeg: ["Chicken curry", "150 g", "Rice", "1.5 cups", "Salad", "1 plate"],
        },
        {
          name: "Snack",
          timing: "17:00",
          veg: ["Peanut butter toast", "2 slices", "Milk", "1 glass"],
          nonVeg: ["Boiled eggs", "2", "Fruit", "1"],
        },
        {
          name: "Dinner",
          timing: "21:00",
          veg: ["Roti", "3", "Paneer bhurji", "100 g", "Salad", "1 plate"],
          nonVeg: ["Grilled chicken", "150 g", "Roti", "2", "Vegetables", "1 bowl"],
        },
        {
          name: "Before bed",
          timing: "22:30",
          veg: ["Milk", "1 glass"],
          nonVeg: ["Greek yoghurt", "1 cup"],
        },
      ],
    },
  },
  {
    id: "senior",
    label: "Senior / mobility",
    blurb: "Gentle strength, balance and mobility, with plenty of rest.",
    plan: {
      name: "Senior / mobility · 3 day gentle strength",
      daysPerWeek: 3,
      split: "Strength / Balance / Mobility",
      exercises: [
        { day_label: "Day A · Strength", exercise_name: "Chair stand", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day A · Strength", exercise_name: "Wall push-up", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day A · Strength", exercise_name: "Band pull-apart", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Day A · Strength", exercise_name: "Single-leg balance", sets: 3, reps: "20 seconds each side", rest_seconds: 30 },
        { day_label: "Day A · Strength", exercise_name: "Cat-cow", sets: 2, reps: "8", rest_seconds: 30 },
        { day_label: "Day B · Balance", exercise_name: "Box squat", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day B · Balance", exercise_name: "Seated row", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day B · Balance", exercise_name: "Step-up", sets: 3, reps: "8 each leg", rest_seconds: 60 },
        { day_label: "Day B · Balance", exercise_name: "Shoulder external rotation", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Day B · Balance", exercise_name: "Incline treadmill walk", sets: 1, reps: "20 minutes", rest_seconds: 0 },
        { day_label: "Day C · Mobility", exercise_name: "Hip bridge", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day C · Mobility", exercise_name: "Seated overhead press", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day C · Mobility", exercise_name: "Wall sit", sets: 3, reps: "20 seconds", rest_seconds: 45 },
        { day_label: "Day C · Mobility", exercise_name: "Dead bug", sets: 3, reps: "8", rest_seconds: 45 },
        { day_label: "Day C · Mobility", exercise_name: "Stationary bike", sets: 1, reps: "15 minutes", rest_seconds: 0 },
      ],
    },
    diet: {
      calorieApproach: "Maintenance, with protein spread across the day.",
      proteinPerKg: "1.2–1.6 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "8:00",
          veg: ["Upma with vegetables", "1 bowl", "Curd", "1 bowl"],
          nonVeg: ["Boiled eggs", "2", "Toast", "1 slice"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Dal", "1 bowl", "Rice", "1 small cup", "Cooked vegetables", "1 bowl"],
          nonVeg: ["Fish curry", "120 g", "Rice", "1 small cup", "Vegetables", "1 bowl"],
        },
        {
          name: "Snack",
          timing: "16:30",
          veg: ["Fruit", "1", "Milk", "1 glass"],
          nonVeg: ["Greek yoghurt", "1 cup"],
        },
        {
          name: "Dinner",
          timing: "20:00",
          veg: ["Roti", "2", "Paneer sabzi", "1 bowl", "Dal", "1 bowl"],
          nonVeg: ["Grilled chicken", "120 g", "Roti", "2", "Vegetables", "1 bowl"],
        },
      ],
    },
  },
  {
    id: "rehab",
    label: "Post-injury rehab (light)",
    blurb: "Low-load movement to rebuild confidence. Follow your physio first.",
    plan: {
      name: "Post-injury rehab · 3 day light movement",
      daysPerWeek: 3,
      split: "Core / Upper / Lower",
      exercises: [
        { day_label: "Day A · Core", exercise_name: "Hip bridge", sets: 3, reps: "12", rest_seconds: 60 },
        { day_label: "Day A · Core", exercise_name: "Dead bug", sets: 3, reps: "8", rest_seconds: 45 },
        { day_label: "Day A · Core", exercise_name: "Wall sit", sets: 3, reps: "20 seconds", rest_seconds: 45 },
        { day_label: "Day A · Core", exercise_name: "Shoulder external rotation", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Day A · Core", exercise_name: "Cat-cow", sets: 2, reps: "8", rest_seconds: 30 },
        { day_label: "Day B · Upper", exercise_name: "Box squat", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day B · Upper", exercise_name: "Incline push-up", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day B · Upper", exercise_name: "Band pull-apart", sets: 3, reps: "12", rest_seconds: 45 },
        { day_label: "Day B · Upper", exercise_name: "Single-leg balance", sets: 3, reps: "20 seconds each side", rest_seconds: 30 },
        { day_label: "Day B · Upper", exercise_name: "Incline treadmill walk", sets: 1, reps: "15 minutes", rest_seconds: 0 },
        { day_label: "Day C · Lower", exercise_name: "Step-up", sets: 3, reps: "8 each leg", rest_seconds: 60 },
        { day_label: "Day C · Lower", exercise_name: "Seated row", sets: 3, reps: "10", rest_seconds: 60 },
        { day_label: "Day C · Lower", exercise_name: "Pallof press", sets: 3, reps: "10", rest_seconds: 45 },
        { day_label: "Day C · Lower", exercise_name: "Bird dog", sets: 3, reps: "8", rest_seconds: 45 },
        { day_label: "Day C · Lower", exercise_name: "Stationary bike", sets: 1, reps: "10 minutes", rest_seconds: 0 },
      ],
    },
    diet: {
      calorieApproach: "Maintenance, with protein at every meal to support repair.",
      proteinPerKg: "1.4–1.8 g/kg",
      sampleDay: [
        {
          name: "Breakfast",
          timing: "8:00",
          veg: ["Besan chilla", "2", "Curd", "1 bowl"],
          nonVeg: ["Egg bhurji", "2 eggs", "Toast", "1 slice"],
        },
        {
          name: "Lunch",
          timing: "13:00",
          veg: ["Dal", "1 bowl", "Roti", "2", "Sabzi", "1 bowl"],
          nonVeg: ["Grilled chicken", "120 g", "Rice", "1 cup", "Salad", "1 plate"],
        },
        {
          name: "Snack",
          timing: "17:00",
          veg: ["Fruit", "1", "Milk", "1 glass"],
          nonVeg: ["Boiled egg", "1"],
        },
        {
          name: "Dinner",
          timing: "20:30",
          veg: ["Dal khichdi", "1 bowl", "Curd", "1 bowl"],
          nonVeg: ["Fish curry", "120 g", "Rice", "1 small cup", "Vegetables", "1 bowl"],
        },
      ],
    },
  },
];

export const GOAL_LABELS: Record<GoalId, string> = GOALS.reduce(
  (map, goal) => ({ ...map, [goal.id]: goal.label }),
  {} as Record<GoalId, string>,
);

export function goalById(id: string | null | undefined): GoalPreset | undefined {
  return GOALS.find((goal) => goal.id === id);
}

export function goalLabel(id: string | null | undefined): string | null {
  return id ? (GOAL_LABELS[id as GoalId] ?? id) : null;
}
