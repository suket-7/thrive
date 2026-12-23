import type { UserDoc } from "../models";

type Profile = NonNullable<UserDoc["profile"]>;

/** Daily life without exercise (job, walking, chores) as a multiple of BMR. Training is added separately. */
const ACTIVITY: Record<string, number> = { sedentary: 1.3, light: 1.45, moderate: 1.6, very: 1.75 };

/** Default change per week, as a percentage of body weight. */
const DEFAULT_PACE = { cut: 0.5, bulk: 0.2 };
const KCAL_PER_KG = 7700;

/** How a micronutrient target should be read: reach at least, or stay under. */
export interface MicroTarget { amount: number; unit: string; kind: "min" | "max"; label: string }

/** Where the body-fat figure behind the calorie estimate came from, best first. */
export type BodyFatSource = "measured" | "tape" | "picked" | "estimated";
export interface BodyFat { pct: number; source: BodyFatSource }

/** How much of the BMR comes from Katch-McArdle (lean mass) rather than Mifflin-St Jeor, by how trustworthy the body fat is. */
const KATCH_WEIGHT: Record<BodyFatSource, number> = { measured: 0.8, tape: 0.7, picked: 0.5, estimated: 0.25 };

/** What the calorie target is built from, in plain words, for the "Your numbers" screen. */
export interface Explain { bodyFat: BodyFat; katchShare: number; leanMassKg: number; mifflin: number; katch: number; dailyLife: number; training: number; goalAdjust: number }

/**
 * Body fat from tape measurements, US Navy method (cm). Needs waist and neck, and hips for women.
 * Usually within 3-4 points: better than guessing from a photo.
 */
export function navyBodyFat(sex: "male" | "female", heightCm: number, waist?: number | null, neck?: number | null, hips?: number | null): number | null {
  if (!waist || !neck || (sex === "female" && !hips)) return null;
  const girth = sex === "male" ? waist - neck : waist + (hips ?? 0) - neck;
  if (girth <= 0) return null;
  const pct = sex === "male"
    ? 86.01 * Math.log10(girth) - 70.041 * Math.log10(heightCm) + 36.76
    : 163.205 * Math.log10(girth) - 97.684 * Math.log10(heightCm) - 78.387;
  return Number.isFinite(pct) && pct >= 3 && pct <= 60 ? Math.round(pct * 10) / 10 : null;
}

/** Last resort when nothing was measured or picked: from BMI, age and sex (Deurenberg). Rough, so it counts for little. */
function estimateBodyFat(bmi: number, age: number, male: boolean): number {
  return Math.min(50, Math.max(6, Math.round((1.2 * bmi + 0.23 * age - (male ? 16.2 : 5.4)) * 10) / 10));
}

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
  /** The goal before extra activity was added. */
  baseKcal: number;
  /** Calories added today from activity beyond what the plan already assumes (see services/activity). Already inside `kcal`. */
  earnedKcal: number;
  earned: { cardio: number; steps: number };
  bodyFat: BodyFat;
  explain: Explain;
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
 * - Micros: US Dietary Reference Intakes for adults (NIH); sodium is the upper limit from the Dietary Guidelines for Americans.
 * - Training vs rest days: with `day`, carbs move up on training days and down on rest days. The sizes are
 *   set so that training `daysPerWeek` times a week still averages the plain target over the week
 *   (T x up = (7 - T) x down). Protein and fat stay the same every day.
 */
export function computeTargets(p: Profile, adaptiveTdee?: number | null, day?: DayInfo, extra?: { bodyFat?: BodyFat | null; earned?: { cardio: number; steps: number } }): Targets {
  const weight = p.weightKg ?? 70;
  const height = p.heightCm ?? 170;
  const age = p.birthYear ? new Date().getFullYear() - p.birthYear : 25;
  const male = p.sex !== "female";

  const mifflin = 10 * weight + 6.25 * height - 5 * age + (male ? 5 : -161);
  const bodyFat: BodyFat = extra?.bodyFat ?? (p.bodyFatPct ? { pct: p.bodyFatPct, source: "picked" } : { pct: estimateBodyFat(weight / (height / 100) ** 2, age, male), source: "estimated" });
  const leanMass = weight * (1 - bodyFat.pct / 100);
  const katch = 370 + 21.6 * leanMass;
  const katchShare = KATCH_WEIGHT[bodyFat.source];
  const bmr = mifflin * (1 - katchShare) + katch * katchShare;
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
  const earnedKcal = extra?.earned ? Math.max(0, Math.min(1000, Math.round(extra.earned.cardio + extra.earned.steps), Math.round(base * 0.35))) : 0;
  const kcal = base + kcalShift + earnedKcal;

  const refWeight = Math.min(weight, 25 * (height / 100) ** 2);
  // A guessed body fat isn't trusted for protein: that falls back to body weight.
  const protein = (bodyFat.source !== "estimated" ? leanMass * (goal === "cut" ? 2.4 : 2.0) : refWeight * (goal === "cut" ? 2.0 : 1.8)) * (p.dietStyle === "high_protein" ? 1.15 : 1);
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
    fiber: Math.max(25, Math.round((base / 1000) * 14)),
    micros: {
      iron: { amount: male ? 8 : 18, unit: "mg", kind: "min", label: "Iron" },
      calcium: { amount: 1000, unit: "mg", kind: "min", label: "Calcium" },
      b12: { amount: 2.4, unit: "µg", kind: "min", label: "Vitamin B12" },
      vitD: { amount: 15, unit: "µg", kind: "min", label: "Vitamin D" },
      potassium: { amount: male ? 3400 : 2600, unit: "mg", kind: "min", label: "Potassium" },
      magnesium: { amount: male ? 420 : 320, unit: "mg", kind: "min", label: "Magnesium" },
      zinc: { amount: male ? 11 : 8, unit: "mg", kind: "min", label: "Zinc" },
      sodium: { amount: 2300, unit: "mg", kind: "max", label: "Sodium" },
    },
    steps: p.stepGoal ?? 8000,
    sleepHours: p.sleepGoalHours ?? 8,
    dayType: day ? (day.trained ? "training" : "rest") : null,
    kcalShift: Math.round(kcalShift / 10) * 10,
    baseKcal: Math.round((base + kcalShift) / 10) * 10,
    earnedKcal,
    earned: { cardio: Math.round(extra?.earned?.cardio ?? 0), steps: Math.round(extra?.earned?.steps ?? 0) },
    bodyFat,
    explain: {
      bodyFat, katchShare, leanMassKg: Math.round(leanMass * 10) / 10, mifflin: Math.round(mifflin), katch: Math.round(katch),
      dailyLife: Math.round(bmr * (ACTIVITY[p.activityLevel ?? "light"] ?? ACTIVITY.light) - bmr), training: Math.round(training),
      goalAdjust: Math.round(base - tdee),
    },
  };
}
