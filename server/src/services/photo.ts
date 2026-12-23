import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { config } from "../config";
import { HttpError } from "../http";
import { openrouterLabel } from "./consent";
import { openrouterChat, type Part } from "./openrouter";

/**
 * Food photo recognition. Only the image is sent to the provider - no name, profile or logs.
 * Switch providers with PHOTO_PROVIDER=gemini|openrouter|anthropic in server/.env.
 */

export const PhotoResult = z.object({
  items: z.array(z.object({
    name: z.string().describe("Common name of the dish or food, e.g. 'grilled chicken breast', 'scrambled eggs', 'white rice'"),
    searchTerms: z.array(z.string()).describe("Other names for it, e.g. ['chicken', 'chicken breast']"),
    grams: z.number().describe("Estimated edible weight on the plate in grams"),
    confidence: z.enum(["high", "medium", "low"]),
    per100g: z.object({
      kcal: z.number(), protein: z.number(), carbs: z.number(), fat: z.number(), fiber: z.number(),
    }).describe("Estimated nutrition per 100 g as served (including oil/ghee used in cooking)"),
  })),
  notes: z.string().describe("One short sentence for the user, e.g. what was hard to see. Empty if nothing to add."),
});
export type PhotoResult = z.infer<typeof PhotoResult>;

/** A spoken meal: the same foods, plus what the AI heard so the user can spot a mishearing. */
export const VoiceResult = PhotoResult.extend({ heard: z.string() });
export type VoiceResult = z.infer<typeof VoiceResult>;

const PROMPT = `You are a nutrition assistant for a fitness app. Identify every distinct food and drink in this photo.
- Use the everyday name of each food (e.g. "grilled chicken breast", "scrambled eggs", "white rice", "caesar salad", "pepperoni pizza").
- List each item separately: a plate with chicken, rice and broccoli is three items. Count pieces where you can (e.g. 3 pancakes = one item, grams for all 3).
- Estimate grams from the plate, bowl, cup and utensils for scale. A cup of cooked rice or pasta is ~160 g; a slice of bread is ~30 g; a chicken breast is ~170 g.
- Nutrition per 100 g should reflect how the food is usually cooked, including oil or butter.
- If the photo has no food, return an empty items list and say so in notes.`;

export const providerLabel = () => (config.photoProvider === "openrouter" ? openrouterLabel() : config.photoProvider === "gemini" ? "Google Gemini" : "Anthropic Claude");
export const photoEnabled = () => voiceEnabled() || (config.photoProvider === "anthropic" && !!config.anthropicKey);
/** Spoken meals need a model that accepts audio: Gemini does (also through OpenRouter), Claude doesn't. */
export const voiceEnabled = () =>
  (config.photoProvider === "gemini" && !!config.geminiKey) || (config.photoProvider === "openrouter" && !!config.openrouterKey);
/** True when the provider's terms let it use the photos to improve its own products (Gemini free tier, also as a backup). */
export const sharesForTraining = () => ["gemini", "openrouter"].includes(config.photoProvider) && !!config.geminiKey && config.geminiFreeTier;

const MEAL_RULES = `List every distinct food and drink they mention.
- Use the everyday name of each food (e.g. "scrambled eggs", "whole wheat toast", "grilled chicken breast"). Put the user's own words and other names in searchTerms.
- Convert household amounts to grams: 1 cup cooked rice, pasta or oatmeal ~160 g, 1 slice of bread ~30 g, 1 tortilla ~45 g, 1 egg ~50 g, 1 chicken breast ~170 g,
  1 oz = 28 g, 1 tbsp ~15 g, 1 cup of milk, juice or coffee ~240 ml, 1 can of soda 355 ml, 1 slice of pizza ~110 g, 1 scoop of protein powder ~30 g. "A little" means about half a normal portion.
- If no amount is given, assume one normal portion and set confidence to "medium".
- For restaurant or packaged items, estimate from the typical recipe or label.
- Nutrition per 100 g should reflect how the food is usually cooked, including oil or butter.
- If they name no food, return an empty items list and say so in notes.`;

const TEXT_PROMPT = `You are a nutrition assistant for a fitness app. The user describes what they ate, typed or dictated.
${MEAL_RULES}

What they ate:
`;

const VOICE_PROMPT = `You are a nutrition assistant for a fitness app. In this recording the user says what they ate. There may be background noise.
${MEAL_RULES}
- If they correct themselves ("two eggs, no, three eggs"), use the correction.
- Put the words you heard in "heard". If there is no clear speech, leave it empty. Never guess foods that weren't said.`;

export async function analyzePhoto(base64: string, mimeType: "image/jpeg" | "image/png" | "image/webp"): Promise<PhotoResult> {
  if (!photoEnabled()) throw new HttpError(503, "Photo logging isn't set up on the server yet.");
  return config.photoProvider === "anthropic"
    ? claude([{ type: "image", source: { type: "base64", media_type: mimeType, data: base64 } }, { type: "text", text: PROMPT }])
    : ask([{ inline_data: { mime_type: mimeType, data: base64 } }, { text: PROMPT }], PhotoResult, GEMINI_SCHEMA);
}

/** Turns a typed or dictated meal ("2 eggs, toast and a coffee") into foods with grams. */
export async function analyzeText(text: string): Promise<PhotoResult> {
  if (!photoEnabled()) throw new HttpError(503, "AI food logging isn't set up on the server yet.");
  return config.photoProvider === "anthropic"
    ? claude([{ type: "text", text: TEXT_PROMPT + text }])
    : ask([{ text: TEXT_PROMPT + text }], PhotoResult, GEMINI_SCHEMA);
}

/** Turns a recording of someone saying what they ate into foods with grams. The audio is never stored. */
export async function analyzeVoice(base64: string, mimeType: string): Promise<VoiceResult> {
  if (!voiceEnabled()) throw new HttpError(503, "Voice logging isn't set up on the server yet. You can type what you ate instead.");
  return ask([{ inline_data: { mime_type: mimeType, data: base64 } }, { text: VOICE_PROMPT }], VoiceResult, VOICE_SCHEMA);
}

// ---------- A whole day in one go ----------
const said = z.number().nullish();
export const DayResult = z.object({
  heard: z.string().nullish(),
  sleepHours: said, sleepQuality: said, soreness: said, energy: said, stress: said, motivation: said,
  waterMl: said, weightKg: said, steps: said,
  liftedWeights: z.boolean().nullish(),
  health: z.enum(["none", "mild", "sick", "injured", "better"]).nullish(),
  healthDetail: z.string().nullish(),
  foods: z.array(z.object({
    meal: z.enum(["breakfast", "lunch", "snacks", "dinner"]),
    name: z.string(), searchTerms: z.array(z.string()), grams: z.number(),
    per100g: z.object({ kcal: z.number(), protein: z.number(), carbs: z.number(), fat: z.number(), fiber: z.number() }),
  })),
  activities: z.array(z.object({ activity: z.string(), minutes: z.number(), intensity: z.enum(["easy", "moderate", "hard"]) })),
});

/** Turns "I slept 6 hours, had eggs and toast, feeling sore" into what to log. Needs Gemini or OpenRouter. */
/** `asked` is the coach's last line, so a bare answer ("about 7 hours", "just chicken and rice") is understood. */
export async function analyzeDay(input: { audio: string; mimeType: string } | { text: string }, hour: number, activityIds: string[], asked?: string) {
  if (!voiceEnabled()) throw new HttpError(503, "Voice logging isn't set up on the server yet.");
  const prompt = `The user of a fitness app tells you about their day. It is now ${hour}:00 for them.
Extract only what they actually say. Never guess or fill in anything they did not mention: leave it out.
- sleepHours: last night's sleep. Work it out if they give bed and wake times.
- sleepQuality, soreness, energy, stress, motivation: 1 to 5, only if they describe it (soreness 1 none, 5 very sore; stress 1 calm, 5 very stressed; the others 5 is best).
- foods: what they ate or drank today, not plain water. 1 cup cooked rice, pasta or oatmeal ~160 g, 1 slice of bread ~30 g, 1 egg ~50 g, 1 chicken breast ~170 g, 1 oz = 28 g, 1 cup of milk, juice or coffee ~240 g, 1 slice of pizza ~110 g. No amount given means one normal portion. meal: what they say, else judge from the food and the time.
- waterMl: plain water only, 1 glass or cup = 240 ml, 1 bottle = 500 ml, 1 fl oz = 30 ml.
- weightKg and steps: only if they state the number. A weight in pounds is converted to kg (1 lb = 0.4536 kg).
- activities: cardio or sport done today. activity must be one of: ${activityIds.join(", ")}. If no duration is said, leave the activity out. Intensity is moderate unless they say otherwise.
- liftedWeights: true if they say they did a gym or strength session.
- Ignore food, water and exercise from earlier days, and things they only plan to do.
- health: "mild" for a head cold or slight headache; "sick" for fever, flu, stomach trouble, chest symptoms or body ache; "injured" for pain or injury beyond normal muscle soreness; "better" if they say they have recovered; otherwise "none". healthDetail: a few words, e.g. "a cold".
- Questions, plans and "what if" are not facts: "should I have pizza tonight?" logs no food.
- heard: what they said. If there is no clear speech, leave it empty.${asked ? `
- They are answering their coach, who just said: "${asked.replace(/\s+/g, " ").replace(/"/g, "'").slice(0, 500)}". Use that only to understand a short answer: "7 hours" after a question about sleep is sleepHours 7. Log nothing from the coach's own words.` : ""}`;
  // Every field must be answered (null when not said): optional ones get skipped by the model.
  const num = { type: "NUMBER", nullable: true };
  const food = {
    type: "OBJECT",
    properties: { meal: { type: "STRING", enum: ["breakfast", "lunch", "snacks", "dinner"] }, ...GEMINI_SCHEMA.properties.items.items.properties },
    required: ["meal", "name", "searchTerms", "grams", "per100g"],
  };
  const activity = {
    type: "OBJECT",
    properties: { activity: { type: "STRING", enum: activityIds }, minutes: { type: "NUMBER" }, intensity: { type: "STRING", enum: ["easy", "moderate", "hard"] } },
    required: ["activity", "minutes", "intensity"],
  };
  const schema = {
    type: "OBJECT",
    properties: {
      heard: { type: "STRING" }, sleepHours: num, sleepQuality: num, soreness: num, energy: num, stress: num, motivation: num,
      waterMl: num, weightKg: num, steps: num, liftedWeights: { type: "BOOLEAN" },
      health: { type: "STRING", enum: ["none", "mild", "sick", "injured", "better"] }, healthDetail: { type: "STRING" },
      foods: { type: "ARRAY", items: food }, activities: { type: "ARRAY", items: activity },
    },
    required: ["heard", "sleepHours", "sleepQuality", "soreness", "energy", "stress", "motivation", "waterMl", "weightKg", "steps", "liftedWeights", "health", "healthDetail", "foods", "activities"],
  };
  const parts: GeminiPart[] = "audio" in input
    ? [{ inline_data: { mime_type: input.mimeType, data: input.audio } }, { text: prompt }]
    : [{ text: `${prompt}\n\nWhat they said:\n${input.text}` }];
  return ask(parts, DayResult, schema);
}

// ---------- Speech to text, for asking the coach ----------
export async function transcribe(audio: string, mimeType: string) {
  if (!voiceEnabled()) throw new HttpError(503, "Voice isn't set up on the server yet. You can type instead.");
  const prompt = "Write down what is said in this recording, in the language spoken. It is a question to a fitness coach. If there is no clear speech, return an empty string. Never guess.";
  const result = await ask([{ inline_data: { mime_type: mimeType, data: audio } }, { text: prompt }], z.object({ heard: z.string() }),
    { type: "OBJECT", properties: { heard: { type: "STRING" } }, required: ["heard"] });
  return result.heard.trim();
}

// ---------- Claude ----------
type ClaudeContent = Anthropic.Beta.BetaContentBlockParam[];

async function claude(content: ClaudeContent): Promise<PhotoResult> {
  const client = new Anthropic({ apiKey: config.anthropicKey });
  const response = await client.beta.messages.parse({
    model: config.photoClaudeModel,
    max_tokens: 16000,
    output_config: { effort: "low", format: betaZodOutputFormat(PhotoResult) },
    // If the model declines a request, the API retries it on a fallback model automatically.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new HttpError(422, "Couldn't work out the food. Try again, or search for it instead.");
  }
  return response.parsed_output;
}

// ---------- Gemini (REST) ----------
const NUM = { type: "NUMBER" };
const GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          searchTerms: { type: "ARRAY", items: { type: "STRING" } },
          grams: NUM,
          confidence: { type: "STRING", enum: ["high", "medium", "low"] },
          per100g: {
            type: "OBJECT",
            properties: { kcal: NUM, protein: NUM, carbs: NUM, fat: NUM, fiber: NUM },
            required: ["kcal", "protein", "carbs", "fat", "fiber"],
          },
        },
        required: ["name", "searchTerms", "grams", "confidence", "per100g"],
      },
    },
    notes: { type: "STRING" },
  },
  required: ["items", "notes"],
};

const VOICE_SCHEMA = {
  ...GEMINI_SCHEMA,
  properties: { heard: { type: "STRING" }, ...GEMINI_SCHEMA.properties },
  required: ["heard", ...GEMINI_SCHEMA.required],
};

type GeminiPart = { text: string } | { inline_data: { mime_type: string; data: string } };

/** Tried in order when the configured model is out of free requests, overloaded, slow or retired. Each model has its own quota. */
const BACKUP_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];

/** Asks OpenRouter when it's the chosen provider, with Gemini as the backup if its key is set. Otherwise asks Gemini. */
async function ask<R>(parts: GeminiPart[], result: z.ZodType<R>, schema: object): Promise<R> {
  if (config.photoProvider !== "openrouter") return gemini(parts, result, schema);
  const started = Date.now();
  try {
    const text = await openrouterChat([{ role: "user", content: parts.map(openrouterPart) }], { maxTokens: 8000, timeoutMs: 35_000, schema });
    return result.parse(JSON.parse(text));
  } catch (e) {
    console.error(`[photo] ${(e as Error).message.slice(0, 500)}`);
    if (config.geminiKey) return gemini(parts, result, schema, started);
    throw new HttpError(502, "The food AI isn't available right now. Please try again in a minute.");
  }
}

function openrouterPart(p: GeminiPart): Part {
  if ("text" in p) return { type: "text", text: p.text };
  const { mime_type, data } = p.inline_data;
  if (mime_type.startsWith("image/")) return { type: "image_url", image_url: { url: `data:${mime_type};base64,${data}` } };
  return { type: "input_audio", input_audio: { data, format: mime_type === "audio/webm" ? "webm" : "m4a" } }; // audio/mp4 is an .m4a file
}

async function gemini<R>(parts: GeminiPart[], result: z.ZodType<R>, schema: object, started = Date.now()): Promise<R> {
  let error: unknown;
  for (const model of new Set([config.geminiModel, ...BACKUP_MODELS])) {
    if (Date.now() - started > 45_000) break; // the app stops waiting after 90 seconds
    try {
      return await geminiOnce(model, parts, result, schema);
    } catch (e) {
      error = e;
      if (e instanceof HttpError && e.status === 422) break; // the photo or recording is the problem, not the model
      console.warn(`[photo] ${model} failed: ${(e as Error).message}`);
    }
  }
  throw error;
}

async function geminiOnce<R>(model: string, parts: GeminiPart[], result: z.ZodType<R>, schema: object): Promise<R> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": config.geminiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.2 },
    }),
    signal: AbortSignal.timeout(40_000), // a slow try and a retry have to fit in the app's 90-second wait
  }).catch((e: Error) => {
    console.error(`[photo] ${model} didn't answer: ${e.message}`);
    throw new HttpError(502, "The food AI is slow right now. Please try again.");
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`[photo] Gemini ${res.status}: ${body.slice(0, 500)}`);
    if (res.status === 404) console.error(`[photo] Model "${model}" not found. Set GEMINI_MODEL in server/.env to a current model from https://ai.google.dev/gemini-api/docs/models`);
    if (res.status === 400) throw new HttpError(422, "Couldn't read that. Please try again, or type what you ate.");
    if (res.status === 429) throw new HttpError(429, "The food AI is busy right now. Please try again in a minute.");
    throw new HttpError(502, "Food recognition failed. Please try again.");
  }
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const text = json.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "";
  try {
    return result.parse(JSON.parse(text));
  } catch {
    console.error("[photo] Gemini returned unexpected output:", text.slice(0, 500));
    throw new HttpError(422, "Couldn't work out the food. Try again, or search for it instead.");
  }
}
