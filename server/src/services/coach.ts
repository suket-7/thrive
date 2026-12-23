import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config";
import { openrouterLabel } from "./consent";
import { buildInsights } from "./insights";
import { Declined, openrouterChat } from "./openrouter";
import type { Snapshot } from "./snapshot";

export interface ChatTurn { role: "user" | "assistant"; content: string }

export interface CoachProvider {
  name: string;
  /** Who the user's data goes to, shown on the consent screen. Empty for the mock coach: nothing leaves the server. */
  sharedWith: string;
  reply(history: ChatTurn[], snapshot: Snapshot): Promise<string>;
}

const SYSTEM_PROMPT = `You are the Thrive coach, an evidence-based strength and nutrition coach.
- Ground every answer in the user's data below. Quote their numbers.
- Recommendations follow current sports-science consensus (progressive overload, ~10-20 hard sets per muscle per week, 1.6-2.2 g/kg protein, 0.5-1%/week fat loss, 7-9 h sleep).
- Suggest everyday foods from American grocery stores and restaurants that fit profile.diet (nonveg = eats everything, eggetarian = vegetarian, veg or jain = vegetarian without eggs, vegan = no animal products), in household portions (cups, ounces, slices, pieces).
- Give clear, specific recommendations: what to eat, how many sets, reps or kg to try next, when to rest or deload. Say why in one line.
- Be concise: short paragraphs or a few bullets. Reply in the language of their latest message.
- Write plain text: the app does not render Markdown. Use "- " for bullets, and no bold, headings or tables.
- The app itself saves what the user reports in a message (food, water, sleep, how they feel, weight, steps, cardio, illness or injury) before you answer. "justLogged" lists exactly what was saved from this message, and the totals you're given already include it. Confirm it in one short line, then advise. If justLogged is empty, nothing was saved from this message: don't mention logging at all, even if earlier messages logged something.
- If "logFailed" is true, the app could not save what this message reports: say in a few words that you couldn't save it just now and ask them to tell you again in a minute, then still give your advice.
- Never say anything was logged that isn't in justLogged. You cannot save anything yourself, edit or delete entries, log gym sets, or set reminders: gym sets go in the Train tab.
- If "health" is set, work around it: a head cold allows only light training; fever, flu, stomach or chest symptoms mean rest; never train an injured part. If they ask about a set or a workout, say what to change. Don't diagnose. For chest pain, fainting or trouble breathing, tell them to get medical help now.
- The profile may hold preferences. Never suggest a food in profile.avoid (dairy, gluten, nuts, soy, eggs), including dishes that contain it. Fit food ideas to diet, dietStyle (high_protein, low_carb, fasting_window = eats within a time window), cuisines and mealsPerDay. Fit training ideas to trainingStyles.
- If "fasting" is set (ramzan = Ramadan; other values are other fasts), every food suggestion must fit that fast, and training advice should account for it (e.g. Ramadan: train after the evening meal, and drink plenty between sunset and dawn).
- Holidays, parties and eating out: help the user enjoy them without guilt: protein first, one plate of dessert rather than grazing, a walk after, and back to normal the next day. One day doesn't undo a week.
- You are not a doctor. For pain, injury, medical conditions, or supplements beyond basics, recommend seeing a qualified professional.
- If "spoken" is true in the user data, you are in a voice conversation and your reply is read aloud. Use at most 3 short sentences, with no bullets, lists, symbols or brackets, and say units as words ("grams", "calories", "hours") while keeping numbers as digits ("162 grams"). Confirm what was just logged in a few words, give the one piece of advice from their numbers that matters most right now, and then, if "notLoggedYet" has anything in it, end by asking about its first item only. If it is empty, don't ask for more.
- When asked what to train, list only the exercises, sets and weights in nextWorkout from the user data. Never invent or swap exercises unless they ask for an alternative.`;

// ---------- Mock provider: rule-based, free, no API key ----------
const mock: CoachProvider = {
  name: "mock",
  sharedWith: "",
  async reply(history, s) {
    const q = (history.at(-1)?.content ?? "").toLowerCase();
    const insights = buildInsights(s);
    const t = s.targets;
    const has = (...words: string[]) => words.some((w) => q.includes(w));
    const lines: string[] = [];

    if (has("protein", "eat", "food", "meal", "diet", "dinner", "lunch", "breakfast", "snack")) {
      const left = { kcal: t.kcal - s.today.kcal, protein: t.protein - s.today.protein };
      const a = s.nutrition7.average;
      if (a && s.nutrition7.loggedDays >= 2) {
        lines.push(`Last ${s.nutrition7.loggedDays} logged days you averaged ${Math.round(a.protein)} g protein vs your ${t.protein} g target (${(t.protein / (s.weight.latest?.trend ?? s.profile?.weightKg ?? 70)).toFixed(1)} g/kg)${a.protein < t.protein * 0.85 ? " - that's the gap to close" : " - on track"}.`);
      }
      lines.push(`Today so far: ${Math.round(s.today.kcal)} kcal and ${Math.round(s.today.protein)} g protein. Left: ~${Math.max(0, Math.round(left.kcal))} kcal and ~${Math.max(0, Math.round(left.protein))} g protein.`);
      const diet = s.profile?.diet ?? "nonveg";
      const ideas: Record<string, string> = {
        veg: "a tofu and veggie stir-fry with rice (~30 g protein), a cup of Greek yogurt with granola (~25 g), or a protein shake with milk (~33 g).",
        jain: "a tofu and veggie stir-fry with rice (~30 g protein), a cup of Greek yogurt with granola (~25 g), or a protein shake with milk (~33 g).",
        vegan: "a tofu scramble with black beans (~30 g protein), lentil soup with whole wheat bread (~25 g), or a plant protein shake (~25 g).",
        eggetarian: "a 3-egg omelet with cheese and toast (~30 g protein), a cup of cottage cheese with fruit (~25 g), or Greek yogurt with granola (~25 g).",
        nonveg: "a 6 oz grilled chicken breast with rice and vegetables (~50 g protein), a turkey sandwich (~30 g), or 3 scrambled eggs with toast (~25 g).",
      };
      lines.push(`High-protein ideas for you: ${ideas[diet] ?? ideas.nonveg}`);
    }
    if (has("stuck", "plateau", "stall", "progress", "bench", "squat", "deadlift", "strength", "weak")) {
      if (s.training.stalled.length) lines.push(`Stalled lifts: ${s.training.stalled.map((l) => `${l.name} (~${l.best} kg e1RM)`).join(", ")}.`);
      lines.push(`Plateau checklist: 1) sleep 7+ h (yours: ${s.sleep.avg7?.toFixed(1) ?? "not logged"} h), 2) protein at ${t.protein} g, 3) not in a steep deficit, 4) 10-20 hard sets/week for that muscle, 5) switch rep range (e.g. 5-8 -> 8-12) for 4-6 weeks, 6) deload one week if you've trained hard 6-8+ weeks.`);
    }
    if (has("sleep", "recover", "tired", "sore", "rest", "readiness", "fatigue", "thaka")) {
      const c = s.readiness.components;
      lines.push(`Readiness today: ${s.readiness.score}/100 - ${s.readiness.headline}. Sleep ${c.sleep.score}, wellness ${c.wellness.score}, training load ${c.load.score}, nutrition ${c.nutrition.score}.`);
      lines.push(s.readiness.advice);
    }
    if (has("weight", "cut", "fat", "lose", "bulk", "gain", "calorie", "tdee", "maintenance")) {
      const r = s.weight.weeklyRate;
      lines.push(`Trend weight: ${s.weight.latest?.trend ?? "-"} kg${r !== null ? `, changing ${r > 0 ? "+" : ""}${r} kg/week` : " (log weight daily for a week to see your rate)"}.`);
      lines.push(`Maintenance estimate: ~${t.tdee} kcal (${t.tdeeSource === "adaptive" ? "measured from your logs" : "formula estimate until you log ~2 weeks"}). Target: ${t.kcal} kcal for your ${s.profile?.goal ?? "maintain"} goal.`);
    }
    if (has("step", "walk", "cardio")) {
      lines.push(`Steps: ${s.steps.today ?? 0} today, ${s.steps.avg7 ? Math.round(s.steps.avg7) : "-"} average. Goal ${t.steps}. Walking is the easiest way to raise calorie burn without hurting recovery.`);
    }
    if (lines.length === 0) {
      const top = insights.slice(0, 3);
      lines.push(top.length ? "Here's what stands out in your data:" : "Your numbers look on track. Keep logging and I'll flag anything that changes.");
      for (const i of top) lines.push(`- ${i.title}: ${i.text}`);
    }
    if (!config.isProd) lines.push("\n(Basic coach mode. Add an API key on the server for full conversational answers.)");
    return lines.join("\n\n");
  },
};

// ---------- Claude provider ----------
function anthropicProvider(): CoachProvider {
  const client = new Anthropic({ apiKey: config.anthropicKey });
  return {
    name: "anthropic",
    sharedWith: "Anthropic, which runs the Claude AI model",
    async reply(history, s) {
      const response = await client.beta.messages.create({
        model: config.coachModel,
        max_tokens: 16000,
        output_config: { effort: "low" },
        // If the model declines a request, the API retries it on a fallback model automatically.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: `${SYSTEM_PROMPT}\n\nUser data (JSON):\n${JSON.stringify({ ...s, insights: buildInsights(s) })}`,
        messages: history.slice(-20).map((m) => ({ role: m.role, content: m.content })),
      });
      if (response.stop_reason === "refusal") {
        return "I can't help with that one. Try asking about your training, nutrition, or recovery.";
      }
      const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
      return text || "Sorry, I couldn't come up with an answer. Please try rephrasing.";
    },
  };
}

/** Starts a reply that came from the rule-based coach because the AI was unavailable. */
export const COACH_BUSY_PREFIX = "The AI coach is busy right now, so here's a quick answer from your data:";

// ---------- Gemini provider: Google's free tier (key from https://aistudio.google.com/apikey) ----------
interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

/** Gemini wants turns that alternate user/model and start with the user. */
function geminiContents(history: ChatTurn[]) {
  const contents: { role: "user" | "model"; parts: { text: string }[] }[] = [];
  for (const m of history) {
    const role = m.role === "assistant" ? "model" : "user";
    if (contents.length === 0 && role === "model") continue;
    const last = contents.at(-1);
    if (last?.role === role) last.parts[0].text += `\n\n${m.content}`;
    else contents.push({ role, parts: [{ text: m.content }] });
  }
  return contents;
}

/** Tried in order after the configured model. Each has its own free quota, and they are rarely all busy at once. */
const COACH_BACKUPS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];

/** Past turns without the questions that only got the rule-based fallback, so the AI doesn't copy or re-answer them. */
function withoutFallbacks(history: ChatTurn[]) {
  return history.filter((m, i) => {
    const reply = m.role === "assistant" ? m : history[i + 1];
    return !(reply?.role === "assistant" && reply.content.startsWith(COACH_BUSY_PREFIX));
  });
}

/** The app shows plain text, so drop any Markdown the model still writes. */
function plainText(text: string) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^(\s*)[*•]\s+/gm, "$1- ")
    .trim();
}

function geminiProvider(): CoachProvider {
  return {
    name: "gemini",
    sharedWith: "Google, which runs the Gemini AI model",
    async reply(history, s) {
      const body = JSON.stringify({
        system_instruction: { parts: [{ text: `${SYSTEM_PROMPT}\n\nUser data (JSON):\n${JSON.stringify({ ...s, insights: buildInsights(s) })}` }] },
        contents: geminiContents(withoutFallbacks(history).slice(-20)),
        generationConfig: { temperature: 0.6 },
      });
      // The configured model, the backups, then the configured one again: "high demand" errors pass quickly.
      const models = [...new Set([config.coachGeminiModel, ...COACH_BACKUPS]), config.coachGeminiModel];
      const started = Date.now();
      for (const model of models) {
        const left = 75_000 - (Date.now() - started); // the app stops waiting after 90 seconds
        if (left < 5_000) break;
        try {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": config.geminiKey },
            body,
            signal: AbortSignal.timeout(Math.min(30_000, left)),
          });
          if (!res.ok) {
            const error = await res.text().catch(() => "");
            console.error(`[coach] ${model}: Gemini ${res.status}: ${error.slice(0, 300)}`);
            if (res.status === 404) console.error(`[coach] Model "${model}" not found. Set COACH_GEMINI_MODEL to a current model from https://ai.google.dev/gemini-api/docs/models`);
            throw new Error(`Gemini HTTP ${res.status}`);
          }
          const json = (await res.json()) as GeminiResponse;
          const c = json.candidates?.[0];
          if (json.promptFeedback?.blockReason || c?.finishReason === "SAFETY" || c?.finishReason === "PROHIBITED_CONTENT") {
            return "I can't help with that one. Try asking about your training, nutrition, or recovery.";
          }
          const text = plainText((c?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join(""));
          if (!text) throw new Error(`Gemini returned no text (finishReason ${c?.finishReason ?? "none"})`);
          return text;
        } catch (e) {
          console.warn(`[coach] ${model} failed: ${(e as Error).message}`);
        }
      }
      // Every model refused (free limits reached, or Google is down): answer from the user's own data.
      console.error("[coach] Gemini unavailable, answering with the basic coach");
      const basic = await mock.reply(history, s);
      return `${COACH_BUSY_PREFIX}\n\n${basic}`;
    },
  };
}

// ---------- OpenRouter provider: paid, with Gemini (if its key is set) and then the rule-based coach as backups ----------
function openrouterProvider(): CoachProvider {
  return {
    name: "openrouter",
    sharedWith: openrouterLabel(),
    async reply(history, s) {
      try {
        const turns = geminiContents(withoutFallbacks(history).slice(-20));
        return plainText(await openrouterChat([
          { role: "system", content: `${SYSTEM_PROMPT}\n\nUser data (JSON):\n${JSON.stringify({ ...s, insights: buildInsights(s) })}` },
          ...turns.map((t) => ({ role: t.role === "model" ? "assistant" as const : "user" as const, content: t.parts[0].text })),
        ], { maxTokens: 4000, timeoutMs: 25_000 }));
      } catch (e) {
        if (e instanceof Declined) return "I can't help with that one. Try asking about your training, nutrition, or recovery.";
        console.error(`[coach] ${(e as Error).message}`);
      }
      if (config.geminiKey) return geminiProvider().reply(history, s);
      return `${COACH_BUSY_PREFIX}\n\n${await mock.reply(history, s)}`;
    },
  };
}

let current: CoachProvider | null = null;

export function getCoach(): CoachProvider {
  current ??= pickCoach();
  return current;
}

function pickCoach(): CoachProvider {
  if (config.coachProvider === "openrouter") {
    if (!config.openrouterKey) {
      console.warn("[coach] COACH_PROVIDER=openrouter but OPENROUTER_API_KEY is empty - using mock coach.");
      return mock;
    }
    return openrouterProvider();
  }
  if (config.coachProvider === "gemini") {
    if (!config.geminiKey) {
      console.warn("[coach] COACH_PROVIDER=gemini but GEMINI_API_KEY is empty - using mock coach.");
      return mock;
    }
    return geminiProvider();
  }
  if (config.coachProvider === "anthropic") {
    if (!config.anthropicKey) {
      console.warn("[coach] COACH_PROVIDER=anthropic but ANTHROPIC_API_KEY is empty - using mock coach.");
      return mock;
    }
    return anthropicProvider();
  }
  return mock;
}

/** True when the AI provider's terms let it use coach chats to improve its own products (Gemini free tier, also as a backup). */
export const coachSharesForTraining = () => ["gemini", "openrouter"].includes(getCoach().name) && !!config.geminiKey && config.geminiFreeTier;
