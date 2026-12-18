/**
 * Works out when someone slept from sleep readings, or from when their phone's screen was on. Pure TypeScript, so it can be tested
 * without a phone. All times are epoch milliseconds.
 */

const MIN = 60_000;
/** The screen lighting up for a notification or a glance at the clock isn't waking up. */
const GLANCE = 20_000;
/** A phone check in the middle of the night, up to this long, is part of the same night. */
const NIGHT_CHECK = 25 * MIN;
/** Both sides of a night-time check must be at least this long to be joined. */
const SIDE = 45 * MIN;
const MIN_NIGHT = 3 * 60 * MIN;
const MAX_NIGHT = 14 * 60 * MIN;

/**
 * The night's sleep between `from` and `to`, or null if none is clear: the longest stretch without the phone.
 * Short checks between `deepFrom` and `deepTo` (the small hours) don't end it. Before that, a short use is
 * more likely the last look before bed, and after it, the first look in the morning.
 */
export function findNight(screenOn: [number, number][], from: number, to: number, deepFrom: number, deepTo: number): { start: number; end: number } | null {
  const uses = screenOn.filter(([a, b]) => b - a >= GLANCE).sort((x, y) => x[0] - y[0]);
  const quiet: { start: number; end: number }[] = [];
  let cursor = from;
  for (const [a, b] of [...uses, [to, to] as [number, number]]) {
    if (a > cursor) quiet.push({ start: cursor, end: a });
    cursor = Math.max(cursor, b);
  }
  const nights: { start: number; end: number }[] = [];
  for (const q of quiet) {
    // Several looks in a row are one interruption: scraps of quiet between them aren't sleep.
    if (q.end - q.start < SIDE) continue;
    const last = nights[nights.length - 1];
    if (last && q.start - last.end <= NIGHT_CHECK && last.end >= deepFrom && q.start <= deepTo) last.end = q.end;
    else nights.push({ ...q });
  }
  const best = nights.sort((a, b) => b.end - b.start - (a.end - a.start))[0];
  if (!best || best.end - best.start < MIN_NIGHT || best.end - best.start > MAX_NIGHT) return null;
  return best;
}

/** At or above this, a reading counts as asleep. Google leaves the choice to the app; this is the midpoint. */
const ASLEEP = 50;
/** Readings come about every 10 minutes. A longer silence than this says nothing about sleep, so it counts as awake. */
const READING = 10 * MIN;
const SILENCE = 35 * MIN;

/** The times that don't look like sleep, from the Sleep API's readings ([time, confidence 0-100]), in the form findNight takes. */
export function awakeFrom(readings: [number, number][], from: number, to: number): [number, number][] {
  const list = readings.filter(([t]) => t >= from && t <= to).sort((a, b) => a[0] - b[0]);
  const awake: [number, number][] = [];
  let last = from;
  for (const [t, confidence] of list) {
    if (t - last > SILENCE) awake.push([last, t - READING]);
    if (confidence < ASLEEP) awake.push([Math.max(last, t - READING), t]);
    last = t;
  }
  if (to - last > SILENCE) awake.push([last, to]);
  return awake;
}

/** The longest believable night among the Sleep API's own results that ended between `from` and `to`. */
export function pickNight(nights: [number, number][], from: number, to: number): { start: number; end: number } | null {
  const ok = nights.filter(([a, b]) => b >= from && b < to && b - a >= 2 * 60 * MIN && b - a <= 16 * 60 * MIN);
  const best = ok.sort((x, y) => y[1] - y[0] - (x[1] - x[0]))[0];
  return best ? { start: best[0], end: best[1] } : null;
}
