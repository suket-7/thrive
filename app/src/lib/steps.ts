import AsyncStorage from "@react-native-async-storage/async-storage";
import { Pedometer } from "expo-sensors";
import { PermissionsAndroid, Platform } from "react-native";
import StepCounter from "../../modules/step-counter";
import { api } from "./api";
import { localDate } from "./date";
import { healthSteps } from "./health";

/**
 * Counts steps with the phone itself and uploads daily totals.
 * - Android app: Google's on-phone Recording API (modules/step-counter). Counts from the moment it is turned on.
 * - iPhone: the motion sensor, which already has the last 7 days.
 * - Expo Go on Android and the web can't count; steps are typed in there.
 */

const ASKED = "thrive_steps_asked";
const ACTIVITY = "android.permission.ACTIVITY_RECOGNITION" as const;

export const stepsSupported = () => (Platform.OS === "ios" ? true : Platform.OS === "android" && !!StepCounter?.isAvailable());

async function allowed() {
  if (Platform.OS === "ios") return (await Pedometer.getPermissionsAsync()).granted;
  // Android 9 and older have no such permission to ask for.
  return Number(Platform.Version) < 29 || PermissionsAndroid.check(ACTIVITY);
}

/** True when this phone can count steps but the user hasn't allowed it yet. */
export const stepsNeedPermission = async () => stepsSupported() && !(await allowed());

/** Asks for the permission. Returns whether steps can now be counted. */
export async function enableSteps() {
  if (!stepsSupported()) return false;
  await AsyncStorage.setItem(ASKED, "1");
  if (Platform.OS === "ios") return (await Pedometer.requestPermissionsAsync()).granted;
  return (await allowed()) || (await PermissionsAndroid.request(ACTIVITY)) === PermissionsAndroid.RESULTS.GRANTED;
}

/** Shows the permission question the first time only. */
export async function askForStepsOnce() {
  if ((await AsyncStorage.getItem(ASKED)) || !(await stepsNeedPermission())) return;
  await enableSteps();
}

export async function syncSteps(): Promise<{ ok: boolean; today?: number; reason?: string }> {
  if (!stepsSupported()) return { ok: false, reason: "This phone or app version can't count steps. Enter them by hand." };
  if (!(await allowed())) return { ok: false, reason: "Step counting is off. Allow physical activity access for Thrive." };

  let days: { date: string; steps: number }[] = [];
  if (Platform.OS === "android") {
    await StepCounter!.start();
    const phone = await StepCounter!.dailySteps(10);
    // A watch or another app in Health Connect may have seen more, so keep the larger number for each day.
    const health = await healthSteps(10);
    const merged = new Map(phone.map((d) => [d.date, d.steps]));
    for (const d of health) merged.set(d.date, Math.max(d.steps, merged.get(d.date) ?? 0));
    days = [...merged].map(([date, steps]) => ({ date, steps })).filter((d) => d.steps > 0);
  } else {
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const end = i === 0 ? now : new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
      try {
        const { steps } = await Pedometer.getStepCountAsync(start, end);
        days.push({ date: localDate(start), steps });
      } catch {
        // A day outside the stored window: skip it.
      }
    }
  }
  if (days.length) await api("PUT", "/steps", { days, source: Platform.OS === "ios" ? "iphone" : "android" });
  return { ok: true, today: days.find((d) => d.date === localDate())?.steps };
}
