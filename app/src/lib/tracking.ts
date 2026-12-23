import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

/**
 * Records a run, walk or ride from GPS. In the installed app it keeps going with the screen off (a visible
 * notification on Android); where that isn't possible (Expo Go) it records while the app is open.
 * Points are also written to the phone as they arrive, so a closed app doesn't lose the route.
 */

export type Sport = "running" | "walking" | "cycling" | "hiking";
export type Point = [lat: number, lng: number, seconds: number];

export interface Recording {
  sport: Sport;
  startedAt: number;
  points: Point[];
  metres: number;
  /** Time spent recording, not counting pauses. */
  movingMs: number;
  /** When the current stretch of recording began, or null while paused. */
  resumedAt: number | null;
}

const TASK = "thrive-route";
const KEY = "thrive_recording";
/** Faster than this is a GPS jump, or a bus: metres per second. */
const MAX_SPEED: Record<Sport, number> = { walking: 4, hiking: 4, running: 9, cycling: 25 };

let current: Recording | null = null;
let watcher: Location.LocationSubscription | null = null;
/** Set after a pause, so the gap isn't counted as distance. */
let broken = true;
/** Where the current stretch starts in the points. */
let stretch = 0;
const listeners = new Set<(r: Recording | null) => void>();

const announce = () => {
  const copy = current ? { ...current } : null;
  listeners.forEach((l) => l(copy));
  if (current) void AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
};

export function onRecording(listener: (r: Recording | null) => void) {
  listeners.add(listener);
  listener(current);
  return () => { listeners.delete(listener); };
}

export function metresBetween(a: readonly number[], b: readonly number[]) {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

export const movingMs = (r: Recording) => r.movingMs + (r.resumedAt ? Date.now() - r.resumedAt : 0);

function take(locations: Location.LocationObject[]) {
  if (!current?.resumedAt) return;
  for (const l of locations) {
    const { latitude, longitude, accuracy } = l.coords;
    if (accuracy != null && accuracy > 35) continue; // too vague to trust
    if (l.timestamp < current.resumedAt - 5000) continue; // an old position the phone had saved
    const point: Point = [Math.round(latitude * 1e6) / 1e6, Math.round(longitude * 1e6) / 1e6, Math.max(0, Math.round((l.timestamp - current.startedAt) / 1000))];
    // Nothing measured yet: whatever was there isn't worth joining up.
    if (broken && current.metres === 0) current.points = [];
    if (broken) stretch = current.points.length;
    const last = current.points.at(-1);
    if (last && !broken && point[2] <= last[2]) continue;
    if (last) {
      const d = metresBetween(last, point);
      const secs = Math.max(1, point[2] - last[2]);
      if (!broken) {
        if (d < 5) continue; // standing still: GPS wanders
        if (d / secs > MAX_SPEED[current.sport]) {
          // A jump straight after the first point means that first point was wrong.
          if (current.points.length - 1 === stretch) current.points[stretch] = point;
          continue;
        }
        current.metres += d;
      }
    }
    broken = false;
    current.points.push(point);
  }
  announce();
}

// Must be defined when the app loads, so Android can hand points to it with the screen off.
try {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
    if (!error && data?.locations) take(data.locations);
  });
} catch { /* not available in this app (Expo Go on Android) */ }

const OPTIONS = { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 2000 };

async function listen() {
  // While the app is open this delivers the points, everywhere.
  watcher = await Location.watchPositionAsync(OPTIONS, (l) => take([l]));
  // In the installed app this carries on with the screen off. Expo Go accepts it but never delivers.
  if (await TaskManager.isAvailableAsync().catch(() => false)) {
    await Location.startLocationUpdatesAsync(TASK, {
      ...OPTIONS,
      showsBackgroundLocationIndicator: true,
      activityType: Location.ActivityType.Fitness,
      foregroundService: { notificationTitle: "Recording your route", notificationBody: "Thrive is measuring your distance", notificationColor: "#FF9270" },
    }).catch(() => {});
  }
}

async function silence() {
  watcher?.remove();
  watcher = null;
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(TASK).catch(() => {});
}

/** Starts a new recording. Returns a reason when it can't. */
export async function startRecording(sport: Sport): Promise<string | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return "Allow location for Thrive in your phone's settings to record a route.";
  if (!(await Location.hasServicesEnabledAsync())) return "Turn on location on your phone, then try again.";
  current = { sport, startedAt: Date.now(), points: [], metres: 0, movingMs: 0, resumedAt: Date.now() };
  broken = true;
  announce();
  try {
    await listen();
  } catch (e) {
    current = null;
    announce();
    return (e as Error).message;
  }
  return null;
}

export async function pauseRecording() {
  if (!current?.resumedAt) return;
  current.movingMs = movingMs(current);
  current.resumedAt = null;
  announce();
  await silence();
}

export async function resumeRecording() {
  if (!current || current.resumedAt) return;
  current.resumedAt = Date.now();
  broken = true;
  announce();
  await listen();
}

/** Ends the recording and forgets it. Call after saving, or to throw it away. */
export async function clearRecording() {
  await silence();
  current = null;
  announce();
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

/** A recording left behind because the app was closed: brought back paused. */
export async function recoverRecording() {
  if (current) return;
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!saved || current) return;
  const r = JSON.parse(saved) as Recording;
  // It was still running when the app closed: count the time up to the last position recorded.
  const lastSeen = r.startedAt + (r.points.at(-1)?.[2] ?? 0) * 1000;
  current = { ...r, movingMs: r.movingMs + (r.resumedAt ? Math.max(0, lastSeen - r.resumedAt) : 0), resumedAt: null };
  announce();
}

/** "Indiranagar", or null when the phone can't name the place. */
export async function placeName(point: Point | undefined) {
  if (!point) return null;
  try {
    const [p] = await Location.reverseGeocodeAsync({ latitude: point[0], longitude: point[1] });
    return p ? p.district ?? p.street ?? p.name ?? p.city ?? null : null;
  } catch {
    return null;
  }
}

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
};

/** Minutes per km for feet, km/h for wheels. */
export function paceText(sport: string, metres: number, ms: number) {
  if (metres < 20 || ms < 5000) return "–";
  if (sport === "cycling") return `${(metres / 1000 / (ms / 3_600_000)).toFixed(1)} km/h`;
  const perKm = ms / (metres / 1000);
  return `${clock(perKm)} /km`;
}

/** Time for each full kilometre. */
export function splits(points: Point[]) {
  const out: number[] = [];
  let metres = 0, from = points[0]?.[2] ?? 0;
  for (let i = 1; i < points.length; i++) {
    metres += metresBetween(points[i - 1], points[i]);
    if (metres >= 1000) {
      out.push(points[i][2] - from);
      from = points[i][2];
      metres -= 1000;
    }
  }
  return out;
}
