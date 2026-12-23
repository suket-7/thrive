import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Plumbing for the guided tour: screens register the things worth pointing at, and anything can ask for the
 * tour to start. The overlay itself is components/CoachTour.
 */

/** Anything that can report where it is on screen (every View can). */
interface Measurable { measureInWindow(callback: (x: number, y: number, width: number, height: number) => void): void }
const targets = new Map<string, Measurable>();
/** Ref callback: `<View ref={tourTarget("tab-food")} collapsable={false}>`. */
export const tourTarget = (id: string) => (node: Measurable | null) => { if (node) targets.set(id, node); else targets.delete(id); };

export function measureTarget(id: string): Promise<{ x: number; y: number; width: number; height: number } | null> {
  const node = targets.get(id);
  if (!node) return Promise.resolve(null);
  return new Promise((resolve) => node.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null)));
}

export type TourKind = "first" | "returning" | "replay";
const listeners = new Set<(kind: TourKind) => void>();
export const onTourRequested = (fn: (kind: TourKind) => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
/** Starts the tour on whichever tab screen is showing. */
export const requestTour = (kind: TourKind = "replay") => listeners.forEach((l) => l(kind));

const LAST_OPEN = "thrive_last_open";
/** Away this long counts as "a long time": the tour is offered again as a refresher. */
export const LONG_ABSENCE_DAYS = 30;

/** Records that the app is open now, and returns how many whole days it had been since the time before (null: first time on this phone). */
export async function daysSinceLastOpen(): Promise<number | null> {
  const last = Number(await AsyncStorage.getItem(LAST_OPEN)) || null;
  await AsyncStorage.setItem(LAST_OPEN, String(Date.now()));
  return last ? Math.floor((Date.now() - last) / 86_400_000) : null;
}
