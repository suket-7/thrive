import { Router, type Request } from "express";
import { z } from "zod";
import { config } from "../config";
import { auth, dateSchema, HttpError, me, parse } from "../http";
import { CoachMessage, CoachUse, FoodLog, RecoveryLog, StepLog, TrainerNote, User, WaterLog, WeightLog, type UserDoc } from "../models";
import { waterGoalFor } from "./habits";
import { photoStatus } from "./nutrition";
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
import { speechEnabled } from "../services/speech";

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

type Logged = Awaited<ReturnType<typeof saveDay>>;

/** What a day's log can lack, in the order the talking coach asks about it. `from` is the hour it starts to matter. */
const GAPS = [
  { id: "sleep", from: 0, label: "last night's sleep", ask: "How did you sleep last night?" },
  { id: "breakfast", from: 9, label: "breakfast", ask: "What did you have for breakfast?" },
  { id: "lunch", from: 14, label: "lunch", ask: "What did you have for lunch?" },
  { id: "dinner", from: 21, label: "dinner", ask: "What did you have for dinner?" },
  { id: "feeling", from: 0, label: "how they feel today (energy, soreness)", ask: "How are you feeling today? Any soreness, and how is your energy?" },
  { id: "water", from: 11, label: "how much water they have drunk", ask: "How much water have you had so far?" },
] as const;

/** What today's log still lacks at this hour. The talking coach asks about these one at a time. */
async function notLoggedYet(user: UserDoc, date: string, hour: number) {
  const key = { user: user._id, date };
  const [recovery, meals, water] = await Promise.all([
    RecoveryLog.findOne(key).lean(),
    FoodLog.distinct("meal", key),
    WaterLog.findOne(key).lean(),
  ]);
  const have: Record<(typeof GAPS)[number]["id"], boolean> = {
    sleep: !!recovery?.sleepHours,
    breakfast: meals.includes("breakfast"), lunch: meals.includes("lunch"), dinner: meals.includes("dinner"),
    feeling: recovery?.energy != null || recovery?.soreness != null,
    water: !!water?.ml,
  };
  return GAPS.filter((g) => hour >= g.from && !have[g.id]);
}

/**
 * One turn with the coach, typed or spoken. What the user reports (food, water, sleep, illness...) is saved first,
 * so the answer allows for it. Questions alone log nothing. `spoken` asks for a short reply that reads well aloud
 * and ends by asking about something not logged yet.
 */
async function coachTurn(req: Request, input: { date: string; hour?: number; message?: string; audio?: { audio: string; mimeType: string }; spoken?: boolean }) {
  const user = me(req);
  const hour = input.hour ?? 12;
  // App Store rule 5.1.2: ask before sending personal data to a third-party AI.
  const coach = getCoach();
  const paid = coach.name !== "mock";
  if (paid && !coachConsent(user)) throw new HttpError(403, "Please allow the AI coach to read your data first");
  if (input.audio) {
    if (!voiceEnabled()) throw new HttpError(503, "Voice isn't set up on the server yet. You can type instead.");
    if (!(await photoStatus(req)).consent) throw new HttpError(403, "Please allow voice logging first");
  }
  // Reserve a slot before counting, so parallel requests can't slip past the limit.
  const use = paid ? await CoachUse.create({ user: user._id }) : null;
  const release = async () => { if (use) await CoachUse.deleteOne({ _id: use._id }); }; // failed turns don't count toward the daily limit
  if (use) {
    const used = await CoachUse.countDocuments({ user: user._id, createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
    if (used > config.coachDailyLimit) {
      await release();
      throw new HttpError(429, `You've used all ${config.coachDailyLimit} coach messages for today. Please try again tomorrow.`);
    }
  }

  // What the coach said last, if it was just now: "about 7 hours" only means sleep after "how did you sleep?".
  const last = await CoachMessage.findOne({ user: user._id }).sort({ createdAt: -1 }).lean();
  const asked = last?.role === "assistant" && Date.now() - new Date(last.createdAt).getTime() < 30 * 60 * 1000 ? last.content : undefined;

  let logged: Logged = { saved: [], undo: { food: [], cardio: [], waterMl: 0 } };
  /** The step that reads the message for things to save didn't run, so the coach must not talk as if it had. */
  let logFailed = false;
  let message = input.message ?? "";
  const activities = ACTIVITIES.map((a) => a.id);
  if (input.audio) {
    // One step both writes down the recording and works out what to log. Without it there is nothing to answer.
    try {
      const said = await analyzeDay(input.audio, hour, activities, asked);
      message = (said.heard ?? "").trim().slice(0, 2000);
      if (!message) throw new HttpError(422, "I didn't catch that. Try again a little closer to the phone, or type instead.");
      logged = await saveDay(req, input.date, said);
    } catch (e) {
      await release();
      throw e;
    }
  } else if ((coach.name === "gemini" || coach.name === "openrouter") && voiceEnabled()) {
    // If this step fails the coach still answers, and is told nothing was saved.
    try {
      logged = await saveDay(req, input.date, await analyzeDay({ text: message }, hour, activities, asked));
    } catch (e) {
      logFailed = true;
      console.warn("[coach] couldn't read the message for logging:", (e as Error).message);
    }
  }

  await CoachMessage.create({ user: user._id, role: "user", content: message });
  const history = (await CoachMessage.find({ user: user._id }).sort({ createdAt: -1 }).limit(20).lean()).reverse();
  // Read the data only now, so it includes what was just saved.
  const snap = await buildSnapshot(user, input.date);
  const data = {
    ...snap, justLogged: logged.saved.map((s) => s.text), ...(logFailed ? { logFailed: true } : {}),
    // The planned session, so the coach names the user's real exercises instead of making some up.
    nextWorkout: await nextWorkout(user, input.date, snap.readiness.band),
    ...(input.spoken ? { spoken: true, notLoggedYet: (await notLoggedYet(user, input.date, hour)).map((g) => g.label) } : {}),
  };
  const provider = appName(coach.name);
  let content: string;
  try {
    content = await coach.reply(history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })), data);
  } catch (e) {
    console.error("[coach] provider error:", e);
    await release();
    // Not saved: an error notice in the history would be sent back to the AI as if the coach had said it.
    const notice = { _id: `error-${Date.now()}`, role: "assistant", content: "The coach is unavailable right now. Please try again in a minute." };
    return { heard: message, reply: notice, provider, logged };
  }
  const reply = await CoachMessage.create({ user: user._id, role: "assistant", content });
  return { heard: message, reply: reply.toObject(), provider, logged };
}

r.post("/coach/messages", async (req, res) => {
  const body = parse(z.object({ message: z.string().trim().min(1).max(2000), date: dateSchema, hour: z.number().int().min(0).max(23).optional() }), req.body);
  const { reply, provider, logged } = await coachTurn(req, body);
  res.json({ reply, provider, logged });
});

/**
 * Talking with the coach. Opening the conversation: the coach speaks first, asking about whatever today's log still
 * lacks. This line is written here from the user's own data, so nothing is sent to an AI until they answer.
 */
r.post("/coach/talk/start", async (req, res) => {
  const body = parse(z.object({ date: dateSchema, hour: z.number().int().min(0).max(23) }), req.body);
  const user = me(req);
  const gaps = await notLoggedYet(user, body.date, body.hour);
  const hello = `${body.hour < 5 ? "Hi" : body.hour < 12 ? "Good morning" : body.hour < 17 ? "Good afternoon" : "Good evening"}, ${user.name.trim().split(/\s+/)[0]}.`;
  let content: string;
  if (gaps.length >= 3) {
    content = `${hello} Tell me about your day so far: how you slept, what you've eaten and how you feel. I'll log it and tell you what to do next.`;
  } else if (gaps.length) {
    content = `${hello} ${gaps[0].ask}`;
  } else {
    const snap = await buildSnapshot(user, body.date);
    content = `${hello} Today is fully logged: ${Math.round(snap.today.kcal)} of ${snap.targets.kcal} calories and ${Math.round(snap.today.protein)} of ${snap.targets.protein} grams of protein so far. Tell me anything new, or ask me what to do next.`;
  }
  // An opening line nobody answered is replaced, so the chat doesn't fill with greetings.
  const last = await CoachMessage.findOne({ user: user._id }).sort({ createdAt: -1 }).lean();
  if (last?.opener) await CoachMessage.deleteOne({ _id: last._id });
  const reply = await CoachMessage.create({ user: user._id, role: "assistant", content, opener: true });
  res.json({ reply: reply.toObject(), humanVoice: speechEnabled() });
});

/** Talking with the coach: one thing the user said (a recording, or typed), logged and answered in a line or two to read aloud. */
r.post("/coach/talk", async (req, res) => {
  const body = parse(z.object({
    date: dateSchema,
    hour: z.number().int().min(0).max(23),
    audio: z.string().min(100).max(950_000).optional(),
    mimeType: z.enum(["audio/mp4", "audio/webm"]).default("audio/mp4"),
    text: z.string().trim().min(1).max(2000).optional(),
  }).refine((b) => b.audio || b.text, "Say or type something first"), req.body);
  const turn = await coachTurn(req, {
    date: body.date, hour: body.hour, spoken: true,
    ...(body.audio ? { audio: { audio: body.audio, mimeType: body.mimeType } } : { message: body.text }),
  });
  res.json(turn);
});

r.delete("/coach/messages", async (req, res) => {
  await CoachMessage.deleteMany({ user: me(req)._id });
  res.json({ ok: true });
});

export default r;
