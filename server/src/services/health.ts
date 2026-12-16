import type { UserDoc } from "../models";
import { daysBetween } from "./dates";
import type { Readiness } from "./readiness";

/** Illness or injury the user told the coach or Speak about. */
export type HealthStatus = "mild" | "sick" | "injured";
export interface Health { status: HealthStatus; detail: string; date: string }

/** How many days it is assumed to last unless the user mentions it again. */
const LASTS: Record<HealthStatus, number> = { mild: 3, sick: 4, injured: 7 };

export function activeHealth(user: UserDoc, date: string): Health | null {
  const h = user.health;
  if (!h?.status || !h.date) return null;
  const days = daysBetween(h.date, date);
  return days >= 0 && days < LASTS[h.status] ? { status: h.status, detail: h.detail ?? "", date: h.date } : null;
}

const EFFECT: Record<HealthStatus, { cap: number; headline: string; advice: string }> = {
  mild: { cap: 49, headline: "Take it easy", advice: "A light session is fine if it is only a head cold. Stop if you feel worse, and rest if you get a fever, chest symptoms or body ache." },
  sick: { cap: 30, headline: "Rest and recover", advice: "Skip training while you have a fever or feel ill. Drink plenty of fluids, eat what you can and sleep. See a doctor if it gets worse." },
  injured: { cap: 45, headline: "Protect the injury", advice: "Don't train through pain. Leave the injured part alone, and get it checked if it is swollen, very painful or not improving." },
};

/** Being ill or hurt limits how recovered you can be, whatever the sleep and check-in say. */
export function withHealth(r: Readiness, health: Health | null): Readiness {
  if (!health) return r;
  const e = EFFECT[health.status];
  const score = Math.min(r.score, e.cap);
  // Always the low band, so the workout itself drops a set from each exercise.
  return { ...r, score, band: "low", headline: e.headline, advice: e.advice };
}
