import { Router, type Request } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { auth, dateSchema, HttpError, me, parse } from "../http";
import { ACTIVITIES, ACTIVITY_BY_ID, cardioKcal } from "../data/activities";
import { CardioLog, FoodLog, NUTRIENT_KEYS, PhotoScan, RecoveryLog, StepLog, WaterLog, WeightLog, User, type Nutrients } from "../models";
import { config } from "../config";
import { scaleNutrients } from "../services/nutrition";
import { coachConsent } from "../services/consent";
import { analyzeDay, transcribe } from "../services/photo";
import { readinessFor, targetsFor } from "../services/snapshot";
import { speak } from "../services/speech";
import { matchFood, photoStatus } from "./nutrition";

const r = Router();
r.use(auth);

const RATING_WORDS = { sleepQuality: "Sleep quality", soreness: "Soreness", energy: "Energy", stress: "Stress", motivation: "Motivation" } as const;
/** Step sources the phone fills in by itself; what it counted is kept over what was said. */
const MEASURED = ["android", "iphone", "health_connect", "apple_health"];

/** Saves everything that was said, and reports it with what's needed to undo the entries that add up. */
export async function saveDay(req: Request, date: string, day: Awaited<ReturnType<typeof analyzeDay>>) {
  const user = me(req);
  const key = { user: user._id, date: date };
  const saved: { icon: string; text: string }[] = [];
  const undo = { food: [] as string[], cardio: [] as string[], waterMl: 0 };
  const within = (n: number | null | undefined, min: number, max: number) => (n != null && n >= min && n <= max ? n : undefined);

  // ---------- Sleep and how they feel ----------
  const sleepHours = within(day.sleepHours, 1, 16);
  const ratings = Object.fromEntries(
    (Object.keys(RATING_WORDS) as (keyof typeof RATING_WORDS)[]).flatMap((k) => {
      const v = within(day[k], 1, 5);
      return v ? [[k, Math.round(v)]] : [];
    }),
  );
  if (sleepHours || Object.keys(ratings).length) {
    await RecoveryLog.updateOne(key, { ...ratings, ...(sleepHours ? { sleepHours, sleepSource: "manual" } : {}) }, { upsert: true });
    if (sleepHours) saved.push({ icon: "moon", text: `Sleep: ${sleepHours} hours` });
    const felt = Object.entries(ratings).map(([k, v]) => `${RATING_WORDS[k as keyof typeof RATING_WORDS].toLowerCase()} ${v}/5`);
    if (felt.length) saved.push({ icon: "happy", text: `How you feel: ${felt.join(", ")}` });
  }

  // ---------- Food ----------
  for (const it of day.foods.slice(0, 12)) {
    const grams = Math.round(Math.min(3000, Math.max(1, it.grams)));
    const food = await matchFood(req, [it.name, ...it.searchTerms]);
    const per100g = (food?.per100g ?? Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, (it.per100g as Record<string, number>)[k] ?? 0]))) as Nutrients;
    const entry = await FoodLog.create({
      ...key, meal: it.meal, ...(food ? { food: food._id } : {}),
      foodName: food ? food.name : `${it.name} (AI estimate)`, grams, servingLabel: "grams", quantity: grams,
      nutrients: scaleNutrients(per100g, grams),
    });
    undo.food.push(String(entry._id));
    saved.push({ icon: "restaurant", text: `${it.meal[0].toUpperCase()}${it.meal.slice(1)}: ${entry.foodName}, ${grams} g` });
  }

  // ---------- Water, weight, steps ----------
  const water = within(day.waterMl, 1, 5000);
  if (water) {
    undo.waterMl = Math.round(water);
    await WaterLog.updateOne(key, { $inc: { ml: undo.waterMl } }, { upsert: true });
    saved.push({ icon: "water", text: `Water: ${undo.waterMl} ml` });
  }
  const kg = within(day.weightKg, 30, 250);
  if (kg) {
    await WeightLog.updateOne(key, { kg }, { upsert: true });
    saved.push({ icon: "scale", text: `Weight: ${kg} kg` });
  }
  const steps = within(day.steps, 1, 150000);
  if (steps && !MEASURED.includes((await StepLog.findOne(key).lean())?.source ?? "")) {
    await StepLog.updateOne(key, { steps: Math.round(steps), source: "voice" }, { upsert: true });
    saved.push({ icon: "footsteps", text: `Steps: ${Math.round(steps).toLocaleString("en-US")}` });
  }

  // ---------- Cardio and sports ----------
  const bodyKg = kg ?? (await WeightLog.findOne({ user: user._id }).sort({ date: -1 }).lean())?.kg ?? user.profile?.weightKg ?? 70;
  for (const a of day.activities.slice(0, 5)) {
    const activity = ACTIVITY_BY_ID.get(a.activity);
    const minutes = within(a.minutes, 1, 600);
    if (!activity || !minutes) continue;
    const session = await CardioLog.create({ ...key, activity: a.activity, minutes: Math.round(minutes), intensity: a.intensity, kcal: cardioKcal(a.activity, a.intensity, minutes, bodyKg) });
    undo.cardio.push(String(session._id));
    saved.push({ icon: "heart", text: `${activity.name}: ${Math.round(minutes)} min` });
  }

  // ---------- Illness or injury ----------
  if (day.health && day.health !== "none") {
    const health = day.health === "better" ? undefined : { status: day.health, detail: (day.healthDetail ?? "").slice(0, 80), date };
    const had = !!user.health?.status;
    await User.updateOne({ _id: user._id }, health ? { health } : { $unset: { health: 1 } });
    user.health = health; // so the recovery worked out next already allows for it
    if (health) saved.push({ icon: "medkit", text: `Health: ${health.detail || health.status}. Your plan is adjusted` });
    else if (had) saved.push({ icon: "happy", text: "Glad you're better. Your plan is back to normal" });
  }
  return { saved, undo };
}

/**
 * "Tell me about your day": one recording (or sentence) is turned into sleep, how they feel, food, water,
 * weight, steps and exercise, saved straight away, and answered with today's recovery. Only what was said is
 * saved. The reply says what was saved, with what's needed to undo the entries that add up.
 */
r.post("/voice/day", async (req, res) => {
  const body = parse(z.object({
    date: dateSchema,
    hour: z.number().int().min(0).max(23),
    audio: z.string().min(100).max(950_000).optional(),
    mimeType: z.enum(["audio/mp4", "audio/webm"]).default("audio/mp4"),
    text: z.string().trim().min(2).max(800).optional(),
  }).refine((b) => b.audio || b.text, "Say or type something first"), req.body);
  const user = me(req);
  const status = await photoStatus(req);
  if (!status.enabled) throw new HttpError(503, "Voice logging isn't set up on the server yet.");
  if (!status.consent) throw new HttpError(403, "Please allow AI logging first");
  if (status.remaining <= 0) throw new HttpError(429, `You've used all ${status.dailyLimit} AI logs for today. Please try again tomorrow.`);

  const scan = await PhotoScan.create({ user: user._id, provider: config.photoProvider });
  let day;
  try {
    day = await analyzeDay(body.audio ? { audio: body.audio, mimeType: body.mimeType } : { text: body.text! }, body.hour, ACTIVITIES.map((a) => a.id));
  } catch (e) {
    await PhotoScan.deleteOne({ _id: scan._id }); // failed tries don't count
    throw e;
  }

  const { saved, undo } = await saveDay(req, body.date, day);

  const { targets } = await targetsFor(user, body.date);
  const readiness = await readinessFor(user, body.date, targets);
  res.json({
    heard: day.heard ?? body.text ?? "",
    saved, undo,
    liftedWeights: !!day.liftedWeights,
    readiness: { score: readiness.score, band: readiness.band, headline: readiness.headline, advice: readiness.advice },
  });
});

/** A spoken question for the coach, turned into text. Needs the same consent as the chat itself. */
const transcribeLimit = rateLimit({ windowMs: 24 * 60 * 60 * 1000, limit: 40, keyGenerator: (req) => String(me(req)._id), message: { error: "You've used voice a lot today. Please type instead." } });
r.post("/coach/transcribe", transcribeLimit, async (req, res) => {
  const body = parse(z.object({ audio: z.string().min(100).max(950_000), mimeType: z.enum(["audio/mp4", "audio/webm"]).default("audio/mp4") }), req.body);
  if (!coachConsent(me(req))) throw new HttpError(403, "Please allow the AI coach to read your data first");
  res.json({ text: (await transcribe(body.audio, body.mimeType)).slice(0, 2000) });
});

/** The coach's reply read aloud in a human voice. Sends only the coach's own words, and needs the same consent as the chat. */
const speakLimit = rateLimit({ windowMs: 24 * 60 * 60 * 1000, limit: 80, keyGenerator: (req) => String(me(req)._id), message: { error: "The coach's voice has been used a lot today." } });
r.post("/coach/speak", speakLimit, async (req, res) => {
  const body = parse(z.object({ text: z.string().trim().min(1).max(900), voice: z.enum(["female", "male"]).default("female") }), req.body);
  if (!coachConsent(me(req))) throw new HttpError(403, "Please allow the AI coach to read your data first");
  res.json(await speak(body.text, body.voice));
});

/** "I'm better now": forget the illness or injury. */
r.delete("/health-status", async (req, res) => {
  await User.updateOne({ _id: me(req)._id }, { $unset: { health: 1 } });
  res.json({ ok: true });
});

export default r;
