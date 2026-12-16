import type { UserDoc } from "../models";

type Profile = NonNullable<UserDoc["profile"]>;

/** Daily life without exercise (job, walking, chores) as a multiple of BMR. Training is added separately. */
const ACTIVITY: Record<string, number> = { sedentary: 1.3, light: 1.45, moderate: 1.6, very: 1.75 };

/** Default change per week, as a percentage of body weight. */
const DEFAULT_PACE = { cut: 0.5, bulk: 0.2 };
const KCAL_PER_KG = 7700;

/** How a micronutrient target should be read: reach at least, or stay under. */
export interface MicroTarget { amount: number; unit: string; kind: "min" | "max"; label: string }

export interface Targets {
  bmr: number;
  formulaTdee: number;
  tdee: number;
  tdeeSource: "formula" | "adaptive";
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  micros: Record<string, MicroTarget>;
  steps: number;
  sleepHours: number;
  /** "training" when a workout is logged that day, else "rest". Null when it wasn't asked for. */
  dayType: "training" | "rest" | null;
  /** Why the target differs from what the chosen goal would give, when it does. */
  note: string | null;
  /** Calories added (training) or taken away (rest) from carbs, so the week still averages the plain target. */
  kcalShift: number;
}

/** What day-type calorie cycling needs: whether the user trained that day, and how often they train. */
export interface DayInfo { trained: boolean; daysPerWeek: number }

/**
 * Daily targets.
 * - BMR: Mifflin-St Jeor. When body fat is known, it is averaged with Katch-McArdle (from lean mass), so muscle
 *   counts for more than fat. Averaged, because self-estimated body fat is rough.
 * - TDEE = BMR x daily-life factor + calories burned in training, unless a measured TDEE is available from
 *   intake + weight trend. The measured value may move the estimate by 20% at most: missed food logs would
 *   otherwise drag it far too low.
 * - Cut and bulk: set by the chosen weekly pace, capped at a 25% deficit or a 15% surplus. No cut when
 *   underweight or pregnant/breastfeeding.
 * - Protein: by lean mass when body fat is known, otherwise by body weight up to the top of the healthy range
 *   (BMI 25), so a heavier person isn't given an unreachable target.
 * - Fat: 25% of calories. Carbs: the rest.
 * - Micros: ICMR-NIN 2020 RDAs for Indian adults; sodium is an upper limit (WHO).
 * - Training vs rest days: with `day`, carbs move up on training days and down on rest days. The sizes are
 *   set so that training `daysPerWeek` times a week still averages the plain target over the week
 *   (T x up = (7 - T) x down). Protein and fat stay the same every day.
 */
export function computeTargets(p: Profile, adaptiveTdee?: number | null, day?: DayInfo): Targets {
  const weight = p.weightKg ?? 70;
  const height = p.heightCm ?? 170;
  const age = p.birthYear ? new Date().getFullYear() - p.birthYear : 25;
  const male = p.sex !== "female";

  const mifflin = 10 * weight + 6.25 * height - 5 * age + (male ? 5 : -161);
  const leanMass = p.bodyFatPct ? weight * (1 - p.bodyFatPct / 100) : null;
  const bmr = leanMass ? (mifflin + 370 + 21.6 * leanMass) / 2 : mifflin;
  // Lifting costs about 4 kcal per kg per hour on top of what you'd burn anyway.
  const training = (4 * weight * ((p.sessionMinutes ?? 60) / 60) * (p.trainingDaysPerWeek ?? 3)) / 7;
  const formulaTdee = bmr * (ACTIVITY[p.activityLevel ?? "light"] ?? ACTIVITY.light) + training;
  const tdee = adaptiveTdee ? Math.min(formulaTdee * 1.2, Math.max(formulaTdee * 0.8, adaptiveTdee)) : formulaTdee;

  const bmi = weight / (height / 100) ** 2;
  let goal = p.goal ?? "maintain";
  let note: string | null = null;
  if (goal === "cut" && (p.pregnant || bmi < 18.5)) {
    goal = "maintain";
    note = p.pregnant
      ? "No calorie cut while pregnant or breastfeeding. Please check your food needs with your doctor."
      : "Your weight is below the healthy range for your height, so there is no calorie cut.";
  }
  const pace = goal === "maintain" ? 0 : p.weeklyPacePct ?? DEFAULT_PACE[goal];
  const change = ((pace / 100) * weight * KCAL_PER_KG) / 7;
  const goalKcal = goal === "cut" ? tdee - Math.min(change, tdee * 0.25) : goal === "bulk" ? tdee + Math.min(change, tdee * 0.15) : tdee;
  const floor = Math.min(male ? 1500 : 1200, tdee);
  const base = Math.max(floor, goalKcal);

  let kcalShift = 0;
  const days = day ? Math.min(6, Math.max(1, Math.round(day.daysPerWeek))) : 0;
  if (day) {
    const swing = base * 0.15; // spread across the week
    kcalShift = day.trained ? (swing * (7 - days)) / 7 : -Math.min((swing * days) / 7, base - floor);
  }
  const kcal = base + kcalShift;

  const refWeight = Math.min(weight, 25 * (height / 100) ** 2);
  const protein = (leanMass ? leanMass * (goal === "cut" ? 2.4 : 2.0) : refWeight * (goal === "cut" ? 2.0 : 1.8)) * (p.dietStyle === "high_protein" ? 1.15 : 1);
  // A low-carb eater gets more of their calories from fat; a high-protein one a bigger protein share.
  const fat = Math.max((base * (p.dietStyle === "low_carb" ? 0.4 : 0.25)) / 9, refWeight * 0.6);
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);

  return {
    bmr: Math.round(bmr),
    formulaTdee: Math.round(formulaTdee),
    tdee: Math.round(tdee),
    tdeeSource: adaptiveTdee ? "adaptive" : "formula",
    note,
    kcal: Math.round(kcal / 10) * 10,
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
    fiber: Math.max(25, Math.round((base / 1000) * 15)),
    micros: {
      iron: { amount: male ? 19 : 29, unit: "mg", kind: "min", label: "Iron" },
      calcium: { amount: 1000, unit: "mg", kind: "min", label: "Calcium" },
      b12: { amount: 2.5, unit: "µg", kind: "min", label: "Vitamin B12" },
      vitD: { amount: 15, unit: "µg", kind: "min", label: "Vitamin D" },
      potassium: { amount: 3500, unit: "mg", kind: "min", label: "Potassium" },
      magnesium: { amount: male ? 440 : 370, unit: "mg", kind: "min", label: "Magnesium" },
      zinc: { amount: male ? 17 : 13.2, unit: "mg", kind: "min", label: "Zinc" },
      sodium: { amount: 2000, unit: "mg", kind: "max", label: "Sodium" },
    },
    steps: p.stepGoal ?? 8000,
    sleepHours: p.sleepGoalHours ?? 8,
    dayType: day ? (day.trained ? "training" : "rest") : null,
    kcalShift: Math.round(kcalShift / 10) * 10,
  };
}
