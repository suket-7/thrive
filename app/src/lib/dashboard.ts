import { router } from "expo-router";
import type { Insight, Nutrients, Plan, PlanStep, Readiness, Targets, TodayPlan, WeightPoint } from "./api";

/** What GET /dashboard returns: the data behind Home and Today's plan. */
export interface Dashboard {
  date: string;
  name: string;
  health?: { status: "mild" | "sick" | "injured"; detail: string } | null;
  readiness: Readiness;
  targets: Targets;
  today: Nutrients;
  steps: { today: number | null; goal: number; kcal: number };
  sleep: { lastNight: number | null; avg7: number | null };
  weight: { latest: WeightPoint | null; weeklyRate: number | null };
  water?: { ml: number; goal: number };
  nextWorkout: Plan;
  plan?: TodayPlan;
  trainerNotes?: { id: string; text: string; from: string }[];
  insights: Insight[];
}

/** Where a plan step leads, and what its button says. Rest and walking have nowhere to go. */
export function stepAction(id: PlanStep["id"]): { label: string; open: () => void } | null {
  if (id === "train") return { label: "Start training", open: () => router.push("/(tabs)/train") };
  if (id === "eat") return { label: "Log food", open: () => router.push("/food/add") };
  if (id === "checkin") return { label: "Check in", open: () => router.push("/checkin") };
  if (id === "sleep") return { label: "Open check-in", open: () => router.push("/checkin") };
  return null;
}
