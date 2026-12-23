import { AudioQuality, IOSOutputFormat, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState, type RecordingOptions } from "expo-audio";
import { File } from "expo-file-system";
import { useEffect, useRef, useState } from "react";
import { Alert, AppState, Linking, Platform, View } from "react-native";
import { Button, T } from "@/components/ui";
import { MicOrb } from "@/components/MicOrb";
import { haptic } from "@/lib/haptics";
import { colors } from "@/lib/theme";

export const voiceSupported = Platform.OS !== "web";

const MAX_SECONDS = 45;

/** Mono speech at 48 kbit/s: clear enough for recognition, and about 0.4 MB to upload at the longest. */
const SPEECH: RecordingOptions = {
  extension: ".m4a",
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 48000,
  isMeteringEnabled: true,
  android: { outputFormat: "mpeg4", audioEncoder: "aac" },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: "audio/webm", bitsPerSecond: 48000 },
};

function discard(uri: string | null) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch { /* it's in the cache folder, so the phone clears it anyway */ }
}

/** Records speech and hands over the audio (base64 m4a). The file is deleted straight after. */
export function useSpeechRecorder({ autoStart, onStart, onRecorded }: {
  /** Start listening as soon as this appears (the user tapped a mic to get here). */
  autoStart?: boolean;
  onStart?: () => void;
  onRecorded: (audio: string) => void;
}) {
  const recorder = useAudioRecorder(SPEECH);
  const state = useAudioRecorderState(recorder, 150);
  const [phase, setPhase] = useState<"idle" | "starting" | "recording" | "stopping">("idle");
  const [hint, setHint] = useState<string | null>(null);
  const busy = useRef(false);
  const seconds = Math.floor(state.durationMillis / 1000);

  async function start() {
    if (busy.current || phase !== "idle") return;
    busy.current = true;
    setHint(null);
    setPhase("starting");
    onStart?.();
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setPhase("idle");
        Alert.alert("Microphone is off", "Allow microphone access for Thrive in Settings to log by voice. You can also type instead.", [
          { text: "Not now", style: "cancel" },
          { text: "Open Settings", onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      haptic.heavy();
      setPhase("recording");
    } catch {
      setPhase("idle");
      setHint("Couldn't start the microphone. Another app may be using it. Try again, or type instead.");
    } finally {
      busy.current = false;
    }
  }

  async function finish(send: boolean) {
    if (busy.current || phase !== "recording") return;
    busy.current = true;
    setPhase("stopping");
    const tooShort = state.durationMillis < 800;
    let audio: string | null = null;
    try {
      await recorder.stop();
      if (send && !tooShort && recorder.uri) audio = await new File(recorder.uri).base64();
      if (send && !audio) setHint(tooShort ? "That was too short. Tap the mic, speak, then tap stop." : "The recording didn't save. Please try again.");
    } catch {
      setHint("The recording didn't save. Please try again.");
    } finally {
      discard(recorder.uri);
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      busy.current = false;
      setPhase("idle");
    }
    if (audio) {
      haptic.success();
      onRecorded(audio);
    }
  }

  // The latest versions, for the effects below.
  const actions = useRef({ start, finish });
  useEffect(() => { actions.current = { start, finish }; });

  useEffect(() => {
    if (!autoStart) return;
    const t = setTimeout(() => void actions.current.start(), 350); // let the screen finish sliding in
    return () => clearTimeout(t);
    // Only when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const timeUp = phase === "recording" && seconds >= MAX_SECONDS;
  useEffect(() => { if (timeUp) void actions.current.finish(true); }, [timeUp]);

  // Never keep listening after the user leaves the app.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "background") void actions.current.finish(false); });
    return () => sub.remove();
  }, []);

  const recording = phase === "recording";
  // Loudness runs from about -60 dB (quiet) to 0 (loud).
  const level = recording ? Math.min(1, Math.max(0, ((state.metering ?? -60) + 50) / 45)) : 0;

  return {
    recording, level, seconds, hint,
    busy: phase === "starting" || phase === "stopping",
    toggle: () => void (recording ? finish(true) : start()),
    cancel: () => void finish(false),
  };
}

export function VoiceRecorder({ prompt = "Say what you ate", example = "do roti, ek katori dal, thoda chawal", ...options }: {
  prompt?: string;
  example?: string;
  autoStart?: boolean;
  onStart?: () => void;
  onRecorded: (audio: string) => void;
}) {
  const { recording, busy, level, seconds, hint, toggle, cancel } = useSpeechRecorder(options);

  return (
    <View style={{ alignItems: "center", gap: 6, paddingVertical: 8 }}>
      <MicOrb
        state={recording ? "listening" : busy ? "busy" : "idle"} level={level}
        label={recording ? "Stop and send" : prompt}
        onPress={toggle}
      />
      <T variant="h2" style={{ textAlign: "center" }}>{recording ? "Listening…" : prompt}</T>
      <T variant="small" style={{ textAlign: "center" }}>
        {recording ? `Tap to finish · 0:${String(seconds).padStart(2, "0")}` : `Try: "${example}"`}
      </T>
      {hint ? <T variant="small" color={colors.warn} style={{ textAlign: "center" }}>{hint}</T> : null}
      {recording ? <Button title="Cancel" variant="ghost" onPress={cancel} /> : null}
    </View>
  );
}
