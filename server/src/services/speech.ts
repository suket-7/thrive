import { config } from "../config";
import { HttpError } from "../http";
import { coachCompanies } from "./consent";

/**
 * The coach's voice: its reply read aloud by Google's speech model, which sounds like a person rather than a phone's
 * built-in reader. Only the coach's own words are sent. When this isn't available the app reads with the phone's voice.
 */

export type CoachVoice = "female" | "male";
/** One warm voice of each kind, from the model's built-in set. */
const VOICES: Record<CoachVoice, string> = { female: "Sulafat", male: "Achird" };
/** The lighter model is tried when the main one is busy or out of free requests. */
const BACKUP_MODEL = "gemini-3.8-flash-lite-tts";
const STYLE = "Read this aloud as a warm, upbeat American personal trainer talking to a client they like, at a natural conversational pace:";

/** Needs a Gemini key, and users to have agreed to Google receiving their coach chats. */
export const speechEnabled = () => !!config.geminiKey && coachCompanies().includes("google");

interface SpeechResponse { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] }

/** Raw sound samples (16-bit, one channel) with the header that makes them a playable .wav file. */
function wav(pcm: Buffer, rate: number) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + pcm.length, 4); header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/** The text spoken in the chosen voice, as a base64 .wav file. */
export async function speak(text: string, voice: CoachVoice): Promise<{ audio: string; mimeType: "audio/wav" }> {
  if (!speechEnabled()) throw new HttpError(503, "The coach's voice isn't set up on the server.");
  const body = JSON.stringify({
    contents: [{ parts: [{ text: `${STYLE} ${text}` }] }],
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICES[voice] } } } },
  });
  for (const model of new Set([config.ttsModel, BACKUP_MODEL])) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": config.geminiKey }, body,
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
      const part = ((await res.json()) as SpeechResponse).candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (!part?.data) throw new Error("no audio in the answer");
      const mime = part.mimeType ?? "";
      if (mime.includes("wav")) return { audio: part.data, mimeType: "audio/wav" };
      // Otherwise it is raw samples, e.g. "audio/L16;rate=24000".
      const rate = Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000);
      return { audio: wav(Buffer.from(part.data, "base64"), rate).toString("base64"), mimeType: "audio/wav" };
    } catch (e) {
      console.warn(`[speech] ${model} failed: ${(e as Error).message}`);
    }
  }
  throw new HttpError(502, "The coach's voice isn't available right now.");
}
