import { CardioLog, StepLog } from "../models";
import type { Types } from "mongoose";

/**
 * Calories earned back from activity beyond what the daily plan already assumes.
 *
 * The plan's maintenance number already includes ordinary daily movement (at the chosen activity level), the
 * step goal's worth of walking, and the user's usual lifting. So only the extra counts:
 *  - Logged cardio and sports: the calories above resting (a MET value includes 1 MET of just being alive).
 *  - Steps beyond the step goal, after taking out steps that a logged walk or run already covers.
 * Both are credited at half. Activity estimates run high (watches and MET tables overstate by 20-50%), and
 * eating back the full number is the classic way a cut stalls.
 */
export const EAT_BACK = 0.5;
const KCAL_PER_STEP_70KG = 0.04;
const STEPS_PER_MIN: Record<string, number> = { walking: 100, hiking: 100, running: 160 };

export async function earnedFromActivity(user: Types.ObjectId | string, date: string, kg: number, stepGoal: number) {
  const [cardio, steps] = await Promise.all([
    CardioLog.find({ user, date }, { activity: 1, minutes: 1, kcal: 1 }).lean(),
    StepLog.findOne({ user, date }, { steps: 1 }).lean(),
  ]);
  const resting = (minutes: number) => kg * (minutes / 60);
  const cardioNet = cardio.reduce((n, c) => n + Math.max(0, c.kcal - resting(c.minutes)), 0);
  // Steps from a recorded walk or run are already in that session's calories.
  const covered = cardio.reduce((n, c) => n + (STEPS_PER_MIN[c.activity] ?? 0) * c.minutes, 0);
  const extraSteps = Math.max(0, Math.max(0, (steps?.steps ?? 0) - covered) - stepGoal);
  const stepKcal = extraSteps * KCAL_PER_STEP_70KG * (kg / 70);
  return { cardio: cardioNet * EAT_BACK, steps: stepKcal * EAT_BACK, sessions: cardio.length, extraSteps };
}
