import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { File, Paths } from "expo-file-system";
import * as Speech from "expo-speech";
import { Platform } from "react-native";
import { api } from "./api";

/** The coach's voice in a spoken conversation, or "off" to read the replies instead. */
export type VoiceChoice = "female" | "male" | "off";
export const VOICE_LABEL: Record<VoiceChoice, string> = { female: "Female voice", male: "Male voice", off: "Voice off" };

const KEY = "coachVoice";
export async function loadVoice(): Promise<VoiceChoice> {
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  return saved === "male" || saved === "off" ? saved : "female";
}
export const saveVoice = (voice: VoiceChoice) => void AsyncStorage.setItem(KEY, voice).catch(() => {});

/** The coach's words as the phone's own reader should say them: no bullet dashes, and units as words. */
function forReader(text: string) {
  return text
    .replace(/^\s*-\s+/gm, "")
    .replace(/\bkcal\b/gi, "calories")
    .replace(/(\d)\s?kg\b/g, "$1 kilos")
    .replace(/(\d)\s?ml\b/g, "$1 millilitres")
    .replace(/(\d)\s?g\b/g, "$1 grams")
    .replace(/\n+/g, ". ")
    .slice(0, Speech.maxSpeechInputLength);
}

let player: AudioPlayer | null = null;
/** Goes up each time something new is said or speech is stopped, so an older line can't finish over a newer one. */
let turn = 0;

/** Stops the coach mid-sentence. Whatever was being said does not call its `onDone`. */
export function stopSpeaking() {
  turn++;
  void Speech.stop();
  if (player) {
    try { player.pause(); player.remove(); } catch { /* already gone */ }
    player = null;
  }
}

/**
 * Says one line aloud. With `human`, the server turns it into a person-like voice (a few seconds' wait); if that
 * fails, or without it, the phone's own reader says it. `onStart` fires when sound begins, `onDone` when the line
 * has been said in full.
 */
export async function sayAloud(text: string, voice: "female" | "male", human: boolean, on: { start?: () => void; done: () => void }) {
  stopSpeaking();
  const mine = turn;
  const done = () => { if (mine === turn) on.done(); };
  if (human) {
    try {
      const r = await api<{ audio: string }>("POST", "/coach/speak", { text: text.slice(0, 900), voice }, { timeoutMs: 25_000 });
      if (mine !== turn) return;
      let uri = `data:audio/wav;base64,${r.audio}`;
      if (Platform.OS !== "web") {
        const file = new File(Paths.cache, "coach-voice.wav");
        if (file.exists) file.delete();
        file.create();
        file.write(r.audio, { encoding: "base64" });
        uri = file.uri;
      }
      const p = createAudioPlayer({ uri });
      player = p;
      p.addListener("playbackStatusUpdate", (s) => {
        if (!s.didJustFinish || player !== p) return;
        p.remove();
        player = null;
        done();
      });
      p.play();
      on.start?.();
      return;
    } catch {
      if (mine !== turn) return; // stopped while waiting
    }
  }
  on.start?.();
  Speech.speak(forReader(text), { language: "en-US", onDone: done, onError: done });
}
