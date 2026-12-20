import { Router } from "express";
import { z } from "zod";
import { config } from "../config";
import { auth, dateSchema, HttpError, me, parse } from "../http";
import { CoachMessage, CoachUse, RecoveryLog, StepLog, TrainerNote, User, WaterLog, WeightLog } from "../models";
import { waterGoalFor } from "./habits";
import { saveDay } from "./voice";
import { ACTIVITIES } from "../data/activities";
import { analyzeDay, voiceEnabled } from "../services/photo";
import { coachSharesForTraining, getCoach } from "../services/coach";
import { coachConsent } from "../services/consent";
import { addDays, dateParam } from "../services/dates";
import { buildInsights } from "../services/insights";
import { buildSnapshot, nextWorkout, programFor, readinessFor, targetsFor, weightData } from "../services/snapshot";
import { getWeeklyReview } from "../services/review";
import { buildTodayPlan } from "../services/today";
import { summarizeSleep } from "../services/sleep";

const r = Router();
r.use(auth);

// ---------- Recovery: sleep + morning check-in ----------
const rating = z.number().int().min(1).max(5).nullable().optional();
const time = z.string().regex(/^\d{2}:\d{2}$/).nullable().optional();

r.put("/recovery", async (req, res) => {
  const body = parse(z.object({
    date: dateSchema, sleepHours: z.number().min(0).max(16).nullable().optional(), sleepQuality: rating,
    bedtime: time, wakeTime: time, soreness: rating, energy: rating, stress: rating, motivation: rating,
  }), req.body);
  const { date, ...fields } = body;
  const log = await RecoveryLog.findOneAndUpdate({ user: me(req)._id, date }, { ...fields, ...(fields.sleepHours != null ? { sleepSource: "manual" } : {}) }, { upsert: true, returnDocument: "after" }).lean();
  res.json({ log });
});

/**
 * Sleep worked out by the phone itself (the longest stretch it was left alone overnight). Only fills in a night
 * that has nothing better: a check-in the user typed, or hours from a health app, are never overwritten.
 */
r.put("/recovery/auto", async (req, res) => {
  const body = parse(z.object({
    date: dateSchema, sleepHours: z.number().min(1).max(16), bedtime: z.string().regex(/^\d{2}:\d{2}$/), wakeTime: z.string().regex(/^\d{2}:\d{2}$/),
  }), req.body);
  const user = me(req)._id;
  const existing = await RecoveryLog.findOne({ user, date: body.date }, { sleepHours: 1, sleepSource: 1 }).lean();
  if (existing?.sleepHours && existing.sleepSource !== "phone") return res.json({ ok: true, kept: true });
  await RecoveryLog.updateOne({ user, date: body.date }, { sleepHours: Math.round(body.sleepHours * 100) / 100, bedtime: body.bedtime, wakeTime: body.wakeTime, sleepSource: "phone" }, { upsert: true });
  res.json({ ok: true, kept: false });
});

/** Night-time phone use (Android, read on the phone). Totals only: no app names. */
r.put("/recovery/phone", async (req, res) => {
  const body = parse(z.object({
    date: dateSchema,
    screenMinutes: z.number().int().min(0).max(960),
    pickups: z.number().int().min(0).max(500),
    longestDarkMinutes: z.number().int().min(0).max(960),
  }), req.body);
  await RecoveryLog.updateOne(
    { user: me(req)._id, date: body.date },
    { phoneScreenMinutes: body.screenMinutes, phonePickups: body.pickups, phoneLongestDarkMinutes: body.longestDarkMinutes },
    { upsert: true },
  );
  res.json({ ok: true });
});

/** Turning the feature off removes what was stored. */
r.delete("/recovery/phone", async (req, res) => {
  await RecoveryLog.updateMany({ user: me(req)._id }, { $unset: { phoneScreenMinutes: 1, phonePickups: 1, phoneLongestDarkMinutes: 1 } });
  res.json({ ok: true });
});

r.get("/recovery", async (req, res) => {
  const date = dateParam(req.query.date);
  const { targets } = await targetsFor(me(req), date);
  const [log, readiness, history] = await Promise.all([
    RecoveryLog.findOne({ user: me(req)._id, date }).lean(),
    readinessFor(me(req), date, targets),
    RecoveryLog.find({ user: me(req)._id, date: { $gt: addDays(date, -14), $lte: date } }).sort({ date: 1 }).lean(),
  ]);
  const sleep = summarizeSleep(history.map((h) => ({ date: h.date, sleepHours: h.sleepHours, bedtime: h.bedtime, wakeTime: h.wakeTime, phonePickups: h.phonePickups, phoneLongestDarkMinutes: h.phoneLongestDarkMinutes })), targets.sleepHours);
  res.json({ log, readiness, sleep, sleepGoal: targets.sleepHours, history: history.map((h) => ({ date: h.date, sleepHours: h.sleepHours, sleepQuality: h.sleepQuality })) });
});

// ---------- Body weight ----------
r.put("/weight", async (req, res) => {
  const body = parse(z.object({ date: dateSchema, kg: z.number().min(30).max(250) }), req.body);
  await WeightLog.updateOne({ user: me(req)._id, date: body.date }, { kg: body.kg }, { upsert: true });
  res.json({ ok: true });
});

r.get("/weight", async (req, res) => {
  const date = dateParam(req.query.date);
  const days = Math.min(365, Math.max(7, Number(req.query.days) || 90));
  const data = await weightData(me(req)._id, date, days);
  res.json({ points: data.points, weeklyRate: data.rate, latest: data.latest, goal: me(req).profile?.goal });
});

// ---------- Steps ----------
r.put("/steps", async (req, res) => {
  const body = parse(z.object({ days: z.array(z.object({ date: dateSchema, steps: z.number().int().min(0).max(150000) })).min(1).max(31), source: z.string().max(20).default("phone") }), req.body);
  await StepLog.bulkWrite(body.days.map((d) => ({
    updateOne: { filter: { user: me(req)._id, date: d.date }, update: { steps: d.steps, source: body.source }, upsert: true },
  })));
  res.json({ ok: true });
});

r.get("/steps", async (req, res) => {
  const date = dateParam(req.query.date);
  const logs = await StepLog.find({ user: me(req)._id, date: { $gt: addDays(date, -7), $lte: date } }).sort({ date: 1 }).lean();
  res.json({ days: logs.map((l) => ({ date: l.date, steps: l.steps })) });
});

// ---------- Dashboard ----------
r.get("/dashboard", async (req, res) => {
  const date = dateParam(req.query.date);
  const snap = await buildSnapshot(me(req), date);
  const [plan, water, notes] = await Promise.all([
    nextWorkout(me(req), date, snap.readiness.band),
    WaterLog.findOne({ user: me(req)._id, date }).lean(),
    TrainerNote.find({ client: me(req)._id, readAt: { $exists: false } }).sort({ createdAt: -1 }).limit(3).lean(),
  ]);
  const trainerNames = notes.length ? await User.find({ _id: { $in: notes.map((n) => n.trainer) } }, { name: 1 }).lean() : [];
  const kgForSteps = snap.weight.latest?.trend ?? snap.profile?.weightKg ?? 70;
  res.json({
    date,
    name: snap.name,
    health: snap.health,
    readiness: snap.readiness,
    targets: snap.targets,
    today: snap.today,
    steps: { today: snap.steps.today, goal: snap.targets.steps, kcal: Math.round((snap.steps.today ?? 0) * 0.04 * (kgForSteps / 70)) },
    sleep: snap.sleep,
    water: { ml: water?.ml ?? 0, goal: waterGoalFor(me(req)) },
    weight: snap.weight,
    nextWorkout: plan,
    plan: buildTodayPlan(snap, plan, me(req).profile?.trainingDaysPerWeek || programFor(me(req)).daysPerWeek),
    insights: buildInsights(snap).slice(0, 4),
    trainerNotes: notes.map((n) => ({ id: String(n._id), text: n.text, from: trainerNames.find((t) => String(t._id) === String(n.trainer))?.name ?? "Your trainer" })),
  });
});

// ---------- Weekly review ----------
r.get("/review/weekly", async (req, res) => {
  const review = await getWeeklyReview(me(req), dateParam(req.query.date));
  res.json({ review });
});

// ---------- AI coach ----------
/** The app shows the coach's mic only for "gemini", so installed versions are told that for OpenRouter too. */
const appName = (provider: string) => (provider === "openrouter" ? "gemini" : provider);

r.get("/coach/messages", async (req, res) => {
  const msgs = await CoachMessage.find({ user: me(req)._id }).sort({ createdAt: -1 }).limit(50).lean();
  const coach = getCoach();
  res.json({ messages: msgs.reverse(), provider: appName(coach.name), sharedWith: coach.sharedWith, sharesForTraining: coachSharesForTraining() });
});

r.post("/coach/messages", async (req, res) => {
  const body = parse(z.object({ message: z.string().trim().min(1).max(2000), date: dateSchema, hour: z.number().int().min(0).max(23).optional() }), req.body);
  const user = me(req);
  // App Store rule 5.1.2: ask before sending personal data to a third-party AI.
  const coach = getCoach();
  const paid = coach.name !== "mock";
  if (paid && !coachConsent(user)) throw new HttpError(403, "Please allow the AI coach to read your data first");
  // Reserve a slot before counting, so parallel requests can't slip past the limit.
  const use = paid ? await CoachUse.create({ user: user._id }) : null;
  if (use) {
    const used = await CoachUse.countDocuments({ user: user._id, createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
    if (used > config.coachDailyLimit) {
      await CoachUse.deleteOne({ _id: use._id });
      throw new HttpError(429, `You've used all ${config.coachDailyLimit} coach messages for today. Please try again tomorrow.`);
    }
  }
  await CoachMessage.create({ user: user._id, role: "user", content: body.message });
  const history = (await CoachMessage.find({ user: user._id }).sort({ createdAt: -1 }).limit(20).lean()).reverse();
  // What the message reports (food, water, sleep, illness...) is saved first, so the answer allows for it.
  // Questions alone log nothing. If this step fails the coach still answers, and is told nothing was saved.
  let logged: Awaited<ReturnType<typeof saveDay>> = { saved: [], undo: { food: [], cardio: [], waterMl: 0 } };
  if ((coach.name === "gemini" || coach.name === "openrouter") && voiceEnabled()) {
    try {
      const said = await analyzeDay({ text: body.message }, body.hour ?? 12, ACTIVITIES.map((a) => a.id));
      logged = await saveDay(req, body.date, said);
    } catch (e) {
      console.warn("[coach] couldn't read the message for logging:", (e as Error).message);
    }
  }
  // Read the data only now, so it includes what was just saved.
  const snap = await buildSnapshot(user, body.date);
  // The planned session, so the coach names the user's real exercises instead of making some up.
  const data = { ...snap, justLogged: logged.saved.map((s) => s.text), nextWorkout: await nextWorkout(user, body.date, snap.readiness.band) };
  let content: string;
  try {
    content = await coach.reply(history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })), data);
  } catch (e) {
    console.error("[coach] provider error:", e);
    if (use) await CoachUse.deleteOne({ _id: use._id }); // failed replies don't count toward the daily limit
    // Not saved: an error notice in the history would be sent back to the AI as if the coach had said it.
    const notice = { _id: `error-${Date.now()}`, role: "assistant", content: "The coach is unavailable right now. Please try again in a minute." };
    return res.json({ reply: notice, provider: appName(coach.name), logged });
  }
  const reply = await CoachMessage.create({ user: user._id, role: "assistant", content });
  res.json({ reply: reply.toObject(), provider: appName(coach.name), logged });
});

r.delete("/coach/messages", async (req, res) => {
  await CoachMessage.deleteMany({ user: me(req)._id });
  res.json({ ok: true });
});

export default r;
