/**
 * Sleep score, sleep debt and consistency: the three things sleep apps (Sleep Cycle, Fitbit, Oura, Whoop,
 * Apple Health) agree matter. Worked out from the nights already logged, so it needs no extra hardware.
 */
export interface Night { date: string; sleepHours?: number | null; bedtime?: string | null; wakeTime?: string | null; phonePickups?: number | null; phoneLongestDarkMinutes?: number | null; phoneScreenMinutes?: number | null }

export interface SleepSummary {
  /** 0-100 for the latest night, or null when there is none. */
  score: number | null;
  band: "good" | "ok" | "poor" | null;
  nights: number;
  avgHours: number | null;
  /** Hours short of the goal over the last 7 nights with data. */
  debtHours: number;
  /** Typical bedtime and wake time ("23:15"), and how far they wander in minutes. */
  bedtime: string | null;
  wakeTime: string | null;
  bedSpreadMin: number | null;
  wakeSpreadMin: number | null;
  /** Tips in priority order, each tied to the user's own numbers. */
  tips: string[];
}

const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toClock = (min: number) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

/** Minutes after 6 pm, so a bedtime of 00:30 sits next to 23:30 instead of 23 hours away. */
const bedAxis = (t: string) => (toMin(t) - 18 * 60 + 1440) % 1440;
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

function spread(values: number[]) {
  if (values.length < 3) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.round(Math.sqrt(values.reduce((n, v) => n + (v - mean) ** 2, 0) / values.length));
}

export function summarizeSleep(logs: Night[], goalHours: number): SleepSummary {
  const nights = logs.filter((l) => l.sleepHours && l.sleepHours > 0).sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
  const empty: SleepSummary = { score: null, band: null, nights: 0, avgHours: null, debtHours: 0, bedtime: null, wakeTime: null, bedSpreadMin: null, wakeSpreadMin: null, tips: [] };
  if (!nights.length) return empty;

  const hours = nights.map((n) => n.sleepHours!);
  const avgHours = hours.reduce((a, b) => a + b, 0) / hours.length;
  const debtHours = hours.reduce((n, h) => n + Math.max(0, goalHours - h), 0);

  const beds = nights.filter((n) => n.bedtime).map((n) => bedAxis(n.bedtime!));
  const wakes = nights.filter((n) => n.wakeTime).map((n) => toMin(n.wakeTime!));
  const bedSpreadMin = spread(beds), wakeSpreadMin = spread(wakes);
  const bedMean = beds.length ? beds.reduce((a, b) => a + b, 0) / beds.length : null;
  const wakeMean = wakes.length ? wakes.reduce((a, b) => a + b, 0) / wakes.length : null;

  // Latest night: how much of the goal, how steady the timing, how unbroken.
  const last = nights[nights.length - 1];
  const durationScore = clamp((last.sleepHours! / goalHours) * 100) - (last.sleepHours! > goalHours + 2 ? 10 : 0);
  const parts: { score: number; weight: number }[] = [{ score: durationScore, weight: 0.55 }];
  const timing = [bedSpreadMin, wakeSpreadMin].filter((v): v is number => v != null);
  if (timing.length) parts.push({ score: clamp(100 - (Math.max(...timing) - 20) * (100 / 100)), weight: 0.25 }); // 20 min wander is perfect, 2 h is zero
  if (last.phoneLongestDarkMinutes != null) parts.push({ score: clamp(((last.phoneLongestDarkMinutes - 90) / (360 - 90)) * 100), weight: 0.2 });
  const totalWeight = parts.reduce((n, p) => n + p.weight, 0);
  const score = Math.round(parts.reduce((n, p) => n + p.score * p.weight, 0) / totalWeight);

  const tips: string[] = [];
  if (debtHours >= 3) tips.push(`You're ${debtHours.toFixed(1)} h short of your ${goalHours} h goal this week. Going to bed 30 minutes earlier for a few nights pays most of it back.`);
  if (bedSpreadMin != null && bedSpreadMin > 45) tips.push(`Your bedtime wanders by about ${bedSpreadMin} minutes. A steady time helps you fall asleep faster and wake up fresher.`);
  if (wakeSpreadMin != null && wakeSpreadMin > 45) tips.push(`Your wake-up time varies by about ${wakeSpreadMin} minutes. Waking at the same time, even on weekends, steadies your body clock.`);
  if ((last.phonePickups ?? 0) >= 3) tips.push(`You picked up your phone ${last.phonePickups} times in the night. Leave it charging out of reach.`);
  if (last.phoneLongestDarkMinutes != null && last.phoneLongestDarkMinutes < 240) tips.push("Your longest unbroken stretch was under 4 hours. Cut caffeine after 2 pm and keep the room dark and cool.");

  return {
    score, band: score >= 80 ? "good" : score >= 60 ? "ok" : "poor", nights: nights.length,
    avgHours: Math.round(avgHours * 10) / 10, debtHours: Math.round(debtHours * 10) / 10,
    bedtime: bedMean != null ? toClock(bedMean + 18 * 60) : null, wakeTime: wakeMean != null ? toClock(wakeMean) : null,
    bedSpreadMin, wakeSpreadMin, tips: tips.slice(0, 3),
  };
}
