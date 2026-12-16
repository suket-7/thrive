import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { api, type Workout } from "./api";
import { localDate } from "./date";

/** Starts a workout (from the plan, a saved routine or empty) and opens it. `busy` names the one starting. */
export function useStartWorkout() {
  const [busy, setBusy] = useState<string | null>(null);
  async function start(fromPlan: boolean, routineId?: string) {
    setBusy(routineId ?? (fromPlan ? "plan" : "empty"));
    try {
      const { workout } = await api<{ workout: Workout }>("POST", "/workouts", { date: localDate(), fromPlan, routineId });
      router.push(`/workout/${workout._id}`);
    } catch (e) {
      Alert.alert("Couldn't start workout", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  return { busy, start };
}
