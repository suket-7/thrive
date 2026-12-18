import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Platform } from "react-native";
import NightUsage, { type NightUsageResult } from "../../modules/night-usage";
import { api } from "./api";
import { localDate } from "./date";

/**
 * "Phone at night" (Android only): how much the phone was used between going to bed and waking up.
 * Read on the phone from Android's usage access. Only totals go to the server (screen minutes, pickups,
 * longest phone-free stretch), which counts the time as sleep lost. Which apps were used stays on the phone.
 * Not possible on iPhone: iOS doesn't let apps read other apps' usage.
 */

const ENABLED = "liftiq_night_phone";
const LAST = "liftiq_night_phone_last";
/** Set while the user is off in Android's settings turning usage access on. */
const ASKED = "liftiq_night_phone_asked";
const DEFAULT_BED = "23:00";
const DEFAULT_WAKE = "07:00";

/** True in Android builds of LiftIQ (not in Expo Go, not on iPhone). */
export const nightPhoneSupported = Platform.OS === "android" && NightUsage != null;

export interface NightPhone extends NightUsageResult { date: string; from: number; to: number; syncedAt: number }

export async function isNightPhoneOn() {
  return nightPhoneSupported && (await AsyncStorage.getItem(ENABLED)) === "1" && NightUsage!.hasAccess();
}

/** Explains what is read, then opens Android's Usage access screen. Optional: sleep is tracked without it on most phones. */
export function askForNightPhone() {
  if (!nightPhoneSupported) return;
  const turnOn = async () => {
    if (NightUsage!.hasAccess()) return void (await setNightPhone(true));
    await AsyncStorage.setItem(ASKED, "1");
    NightUsage!.openAccessSettings();
  };
  Alert.alert(
    "Count phone use at night?",
    "LiftIQ reads when your screen was on and which apps you used overnight, and takes that time off your sleep.\n\n"
      + "App names stay on this phone. Only the totals are saved to your account.\n\n"
      + "Next, Android opens Usage access: find LiftIQ and switch it on. You only do this once.",
    [{ text: "Not now", style: "cancel" }, { text: "Continue", onPress: () => void turnOn() }],
  );
}

/** Call when the app comes back to the front: finishes turning it on if access was just given. Returns true if so. */
export async function finishNightPhoneSetup(): Promise<boolean> {
  if (!nightPhoneSupported || (await AsyncStorage.getItem(ASKED)) !== "1" || !NightUsage!.hasAccess()) return false;
  await AsyncStorage.removeItem(ASKED);
  await setNightPhone(true);
  return true;
}

export async function setNightPhone(on: boolean) {
  await AsyncStorage.setItem(ENABLED, on ? "1" : "0");
  if (!on) {
    await AsyncStorage.removeItem(LAST);
    await api("DELETE", "/recovery/phone").catch(() => {});
  }
}

/** Last night's result, as kept on this phone (with app names). */
export async function lastNightPhone(): Promise<NightPhone | null> {
  const raw = await AsyncStorage.getItem(LAST);
  const v = raw ? (JSON.parse(raw) as NightPhone) : null;
  return v && v.date === localDate() ? v : null;
}

/** Local time "HH:MM" on a given date, as epoch ms. */
function at(date: string, hhmm: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = hhmm.split(":").map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
}

/** Last night's sleep window: from the check-in or health-app times when known, else 11 pm to 7 am. */
function windowFor(today: string, bedtime?: string | null, wakeTime?: string | null) {
  const wake = wakeTime || DEFAULT_WAKE;
  const bed = bedtime || DEFAULT_BED;
  const to = at(today, wake);
  let from = at(today, bed);
  if (from >= to) from -= 24 * 60 * 60 * 1000; // went to bed the evening before
  return { from, to: Math.min(to, Date.now()) };
}

/** Reads last night's phone use and sends the totals. Does nothing unless the user turned it on. */
export async function syncNightPhone(): Promise<NightPhone | null> {
  if (!(await isNightPhoneOn())) return null;
  const date = localDate();
  const { log } = await api<{ log: { bedtime?: string | null; wakeTime?: string | null } | null }>("GET", `/recovery?date=${date}`);
  const { from, to } = windowFor(date, log?.bedtime, log?.wakeTime);
  if (to - from < 3 * 60 * 60 * 1000) return null; // too early in the night to say anything
  const r = await NightUsage!.nightUsage(from, to);
  await api("PUT", "/recovery/phone", { date, screenMinutes: r.screenMinutes, pickups: r.pickups, longestDarkMinutes: r.longestDarkMinutes });
  const result: NightPhone = { ...r, date, from, to, syncedAt: Date.now() };
  await AsyncStorage.setItem(LAST, JSON.stringify(result));
  return result;
}
