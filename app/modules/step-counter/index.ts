import { requireOptionalNativeModule } from "expo-modules-core";

interface StepCounterNative {
  /** False when Google Play services is missing or too old. */
  isAvailable(): boolean;
  /** Starts counting (safe to repeat). Needs the physical activity permission. */
  start(): Promise<boolean>;
  /** Daily totals for the last `days` days (at most 10), oldest first. Days before counting started are left out. */
  dailySteps(days: number): Promise<{ date: string; steps: number }[]>;
}

/** Null on iPhone, on the web and in Expo Go: the module exists only in Android builds of LiftIQ. */
export default requireOptionalNativeModule<StepCounterNative>("StepCounter");
