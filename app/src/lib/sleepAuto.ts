import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking, PermissionsAndroid, Platform } from "react-native";
import NightUsage from "../../modules/night-usage";
import SleepApi from "../../modules/sleep-api";
import { api } from "./api";
import { localDate, shiftDate } from "./date";
import { isHealthConnected } from "./health";
import { askForNightPhone, finishNightPhoneSetup, isNightPhoneOn, nightPhoneSupported, syncNightPhone } from "./nightPhone";
import { awakeFrom, findNight, pickNight } from "./sleepDetect";

/**
 * Sleep without a watch and without logging, the way Android sleep apps do it: Google's Sleep API
 * (modules/sleep-api) infers it from the phone's movement and the light in the room. For each recent night, in order:
 *  1. the Sleep API's own start and end, which arrive some time after waking;
 *  2. until then, its readings every 10 minutes;
 *  3. when the screen was on, if the user allowed "Phone at night" (also for phones without the Sleep API).
 * All are estimates, and none overwrites hours the user corrected or a watch reported.
 *
 * Also here: a "Good night / I'm up" timer for phones that can't do it by themselves.
 */

const BED_KEY = "thrive_sleep_started";
const SENT_KEY = "thrive_sleep_auto_nights";
/** Nights to look back over, so days when Thrive wasn't opened are filled in too. */
const NIGHTS = 4;
/** Set when the user turns automatic sleep off. It is on by default once physical activity access is given. */
const OFF_KEY = "thrive_sleep_auto_off";
const ACTIVITY = "android.permission.ACTIVITY_RECOGNITION" as const;

const sleepApiSupported = () => Platform.OS === "android" && !!SleepApi?.isAvailable();
async function sleepApiOn() {
  return sleepApiSupported() && (await AsyncStorage.getItem(OFF_KEY)) !== "1" && (await PermissionsAndroid.check(ACTIVITY));
}

const hhmm = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
/** Rounds to the nearest 5 minutes: more honest than a time to the minute. */
const round5 = (ms: number) => Math.round(ms / 300_000) * 300_000;

export interface DetectedSleep { date: string; hours: number; bedtime: string; wakeTime: string }

type Span = { start: number; end: number };
const noReadings = { nights: [] as [number, number][], readings: [] as [number, number][] };

/** The night that ended on `date`. */
async function detectNight(date: string, sleepApi: typeof noReadings, screen: boolean): Promise<DetectedSleep | null> {
  const [y, m, d] = date.split("-").map(Number);
  const at = (hour: number, minute = 0, day = d) => new Date(y, m - 1, day, hour, minute).getTime();
  // The readings and the screen are judged from 8 pm the evening before to 2 pm; the Sleep API's own result may be any time.
  const from = at(20, 0, d - 1), to = Math.min(Date.now(), at(14));
  const between = (awake: [number, number][]): Span | null => findNight(awake, from, to, at(0, 30), at(6, 30));

  let night = pickNight(sleepApi.nights, at(0), at(0, 0, d + 1));
  if (!night && sleepApi.readings.some(([t]) => t >= from && t <= to)) night = between(awakeFrom(sleepApi.readings, from, to));
  if (!night && screen) {
    const r = await NightUsage!.nightUsage(from, to);
    // Android 8 and older don't record the screen, so there is nothing to go on. Nor is there if a day has no use at all.
    if (r.screenEvents && r.screenOn?.length) {
      const on: [number, number][] = [];
      for (let i = 0; i + 1 < r.screenOn.length; i += 2) on.push([r.screenOn[i], r.screenOn[i + 1]]);
      night = between(on);
    }
  }
  if (!night) return null;
  const a = round5(night.start), b = round5(night.end);
  return { date, hours: Math.round(((b - a) / 3_600_000) * 100) / 100, bedtime: hhmm(a), wakeTime: hhmm(b) };
}

/** Works out recent nights and saves any that are new. Returns whether anything was saved. */
async function syncDetectedNights(): Promise<boolean> {
  const live = await sleepApiOn();
  const screen = await isNightPhoneOn();
  if (!live && !screen) return false;
  // Renewed each time, in case Android dropped it. Asking again changes nothing.
  if (live) await SleepApi!.start().catch(() => false);
  const readings = live ? await SleepApi!.read().catch(() => noReadings) : noReadings;
  const today = localDate();
  const sent: Record<string, string> = await AsyncStorage.getItem(SENT_KEY).then((v) => JSON.parse(v ?? "{}")).catch(() => ({}));
  const kept: Record<string, string> = {};
  let saved = false;
  for (let i = NIGHTS - 1; i >= 0; i--) {
    const date = shiftDate(today, -i);
    if (sent[date]) kept[date] = sent[date];
    // Before 5 am tonight isn't over, even if the user is up for a moment.
    if (i === 0 && new Date().getHours() < 5) continue;
    const found = await detectNight(date, readings, screen).catch(() => null);
    if (!found) continue;
    const times = `${found.bedtime}-${found.wakeTime}`;
    if (sent[date] === times) continue;
    await api("PUT", "/recovery/auto", { date, sleepHours: found.hours, bedtime: found.bedtime, wakeTime: found.wakeTime });
    // Noted only once it is saved, so a night that failed to send is tried again.
    kept[date] = times;
    await AsyncStorage.setItem(SENT_KEY, JSON.stringify({ ...sent, ...kept }));
    saved = true;
  }
  await AsyncStorage.setItem(SENT_KEY, JSON.stringify(kept));
  return saved;
}

/** Everything the phone can tell about recent nights. The sleep times come first: phone use is counted between them. */
export async function syncSleep(): Promise<boolean> {
  await finishNightPhoneSetup();
  const nights = await syncDetectedNights();
  const phone = await syncNightPhone();
  return nights || phone != null;
}

/** "on": sleep fills itself in. "off": this phone can do it once allowed. "health": only from a watch or health app. */
export type AutoSleep = "on" | "off" | "health";
export async function autoSleepStatus(): Promise<AutoSleep> {
  if ((await sleepApiOn()) || (await isNightPhoneOn()) || (await isHealthConnected())) return "on";
  return sleepApiSupported() || nightPhoneSupported ? "off" : "health";
}

/** Turns automatic sleep on, asking for physical activity access if it isn't there yet. */
export async function enableAutoSleep() {
  if (!sleepApiSupported()) return askForNightPhone();
  await AsyncStorage.removeItem(OFF_KEY);
  const answer = await PermissionsAndroid.request(ACTIVITY);
  // Refused before: Android won't show the question again, so the user has to allow it in settings.
  if (answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) await Linking.openSettings();
  else if (answer === PermissionsAndroid.RESULTS.GRANTED) await SleepApi!.start();
}

/** True when the Sleep API is what's tracking, so it can be turned off in Thrive. */
export const canStopAutoSleep = sleepApiOn;
export async function stopAutoSleep() {
  await AsyncStorage.setItem(OFF_KEY, "1");
  await SleepApi?.stop();
}

/** When "Good night" was tapped, if sleep is being timed right now. */
export async function sleepStartedAt(): Promise<number | null> {
  const v = await AsyncStorage.getItem(BED_KEY);
  return v ? Number(v) : null;
}
export async function startSleepTimer() { await AsyncStorage.setItem(BED_KEY, String(Date.now())); }
export async function cancelSleepTimer() { await AsyncStorage.removeItem(BED_KEY); }

/** Ends the timer and saves the night as a check-in (what the user did themselves counts as the truth). */
export async function finishSleepTimer(): Promise<{ hours: number; bedtime: string; wakeTime: string } | null> {
  const started = await sleepStartedAt();
  if (!started) return null;
  const end = Date.now();
  const hours = Math.round(((end - started) / 3_600_000) * 100) / 100;
  await AsyncStorage.removeItem(BED_KEY);
  // Under an hour is a nap or a mis-tap.
  if (hours < 1 || hours > 16) return null;
  const bedtime = hhmm(round5(started)), wakeTime = hhmm(round5(end));
  await api("PUT", "/recovery", { date: localDate(), sleepHours: hours, bedtime, wakeTime });
  return { hours, bedtime, wakeTime };
}
