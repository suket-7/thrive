import AsyncStorage from "@react-native-async-storage/async-storage";
import NightUsage from "../../modules/night-usage";
import { api } from "./api";
import { localDate } from "./date";
import { isNightPhoneOn, nightPhoneSupported } from "./nightPhone";

/**
 * Sleep without a watch, the way phone-only sleep apps do it: the longest stretch overnight when the phone was
 * left alone (screen off) is taken as the night's sleep. It starts at the last use before bed and ends at the
 * first use in the morning. That is an estimate: it can't tell lying awake from sleeping, so it never overwrites
 * hours the user typed in or a watch reported, and the user can correct it in the check-in.
 *
 * Also here: a "Good night / I'm up" timer for people who want exact times (works on iPhone too).
 */

const BED_KEY = "liftiq_sleep_started";
const SENT_KEY = "liftiq_sleep_auto_sent";
/** Looks from 8 pm yesterday to noon today, then needs at least this long a stretch to call it a night's sleep. */
const MIN_NIGHT_MIN = 3 * 60;

const hhmm = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
/** Rounds to the nearest 5 minutes: more honest than a time to the minute. */
const round5 = (ms: number) => Math.round(ms / 300_000) * 300_000;

export interface DetectedSleep { date: string; hours: number; bedtime: string; wakeTime: string; from: number; to: number }

/** Android only, and only once "Phone at night" is on (it shares that permission). Returns null when not possible. */
export async function detectSleep(): Promise<DetectedSleep | null> {
  if (!nightPhoneSupported || !NightUsage || !(await isNightPhoneOn())) return null;
  const now = new Date();
  // Too early to say anything before the morning.
  if (now.getHours() < 5) return null;
  const date = localDate(now);
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime();
  const to = Math.min(Date.now(), noon);
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 20).getTime();
  const r = await NightUsage.nightUsage(from, to);
  if (r.longestDarkStart == null || r.longestDarkEnd == null || r.longestDarkMinutes < MIN_NIGHT_MIN) return null;
  // Still dark right now (phone untouched since waking): the person may be asleep, so don't call it yet.
  if (to - r.longestDarkEnd < 2 * 60_000 && Date.now() < noon) return null;
  const a = round5(r.longestDarkStart), b = round5(r.longestDarkEnd);
  const hours = Math.round(((b - a) / 3_600_000) * 100) / 100;
  if (hours < 3 || hours > 14) return null;
  return { date, hours, bedtime: hhmm(a), wakeTime: hhmm(b), from: a, to: b };
}

/** Detects last night and saves it, unless a better record exists. Returns what was found. */
export async function syncDetectedSleep(): Promise<DetectedSleep | null> {
  const found = await detectSleep();
  if (!found) return null;
  // Same answer as last time: nothing to send.
  const stamp = `${found.date}|${found.bedtime}|${found.wakeTime}`;
  if ((await AsyncStorage.getItem(SENT_KEY)) === stamp) return null;
  await AsyncStorage.setItem(SENT_KEY, stamp);
  await api("PUT", "/recovery/auto", { date: found.date, sleepHours: found.hours, bedtime: found.bedtime, wakeTime: found.wakeTime });
  return found;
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
