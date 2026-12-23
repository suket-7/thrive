/**
 * Cardio and sports, with energy cost in METs (multiples of resting metabolism) at easy, moderate and
 * hard effort. Values follow the 2011/2024 Compendium of Physical Activities (Ainsworth et al.).
 * Calories burned ≈ MET × body weight (kg) × hours. These are estimates; individuals vary.
 */
export interface Activity {
  id: string;
  name: string;
  icon: string;
  /** MET for easy, moderate and hard effort. */
  met: [number, number, number];
  /** Whether a distance makes sense to log. */
  distance?: boolean;
  /** No longer offered, but kept so sessions already logged still show their name and calories. */
  retired?: boolean;
}

const ALL: Activity[] = [
  { id: "walking", name: "Walking", icon: "walk", met: [3, 3.8, 5], distance: true },
  { id: "running", name: "Running", icon: "fitness", met: [7, 9.8, 11.5], distance: true },
  { id: "cycling", name: "Cycling", icon: "bicycle", met: [4, 6.8, 10], distance: true },
  { id: "swimming", name: "Swimming", icon: "water", met: [5.8, 8, 10], distance: true },
  { id: "hiking", name: "Hiking", icon: "trail-sign", met: [5.3, 6, 7.8], distance: true },
  { id: "stairs", name: "Stair climbing", icon: "trending-up", met: [4, 8.8, 9] },
  { id: "elliptical", name: "Elliptical / cross trainer", icon: "sync", met: [4.6, 5, 6] },
  { id: "rowing", name: "Rowing machine", icon: "boat", met: [4.8, 7, 8.5] },
  { id: "skipping", name: "Jump rope", icon: "infinite", met: [8.8, 11.8, 12.3] },
  { id: "hiit", name: "HIIT / circuit", icon: "flash", met: [6, 8, 9.5] },
  { id: "yoga", name: "Yoga", icon: "body", met: [2.3, 3, 4] },
  { id: "pilates", name: "Pilates", icon: "body", met: [2.8, 3, 3.8] },
  { id: "dance", name: "Dance / Zumba", icon: "musical-notes", met: [4.5, 5.5, 7.3] },
  { id: "basketball", name: "Basketball", icon: "basketball", met: [4.5, 6.5, 8] },
  { id: "football", name: "Soccer", icon: "football", met: [6, 7, 10] },
  { id: "american_football", name: "Football", icon: "american-football", met: [4, 8, 9] },
  { id: "baseball", name: "Baseball / softball", icon: "baseball", met: [4, 5, 6] },
  { id: "pickleball", name: "Pickleball", icon: "tennisball", met: [3.5, 4.5, 6] },
  { id: "golf", name: "Golf", icon: "golf", met: [3.5, 4.8, 5.3] },
  { id: "cricket", name: "Cricket", icon: "baseball", met: [4, 4.8, 6], retired: true },
  { id: "badminton", name: "Badminton", icon: "tennisball", met: [4.5, 5.5, 7] },
  { id: "tennis", name: "Tennis", icon: "tennisball", met: [5, 7.3, 8] },
  { id: "table_tennis", name: "Table tennis", icon: "tennisball", met: [3, 4, 5] },
  { id: "volleyball", name: "Volleyball", icon: "basketball", met: [3, 4, 6] },
  { id: "kabaddi", name: "Kabaddi", icon: "people", met: [5.5, 7, 9], retired: true },
  { id: "martial_arts", name: "Martial arts / boxing", icon: "hand-left", met: [5.5, 7.8, 10.3] },
  { id: "sports_other", name: "Other sport", icon: "trophy", met: [4, 6, 8] },
];

/** What the app offers to log. */
export const ACTIVITIES = ALL.filter((a) => !a.retired);
export const ACTIVITY_BY_ID = new Map(ALL.map((a) => [a.id, a]));
export type Intensity = "easy" | "moderate" | "hard";
const LEVEL: Record<Intensity, 0 | 1 | 2> = { easy: 0, moderate: 1, hard: 2 };

/** Estimated calories for an activity session. */
export function cardioKcal(activityId: string, intensity: Intensity, minutes: number, kg: number) {
  const a = ACTIVITY_BY_ID.get(activityId);
  if (!a) return 0;
  return Math.round(a.met[LEVEL[intensity]] * kg * (minutes / 60));
}
