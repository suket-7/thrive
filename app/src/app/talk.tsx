import Ionicons from "@expo/vector-icons/Ionicons";
import { setAudioModeAsync } from "expo-audio";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Backdrop } from "@/components/Backdrop";
import { GlassSurface } from "@/components/GlassSurface";
import { KeyboardSpace } from "@/components/KeyboardSpace";
import { MicOrb } from "@/components/MicOrb";
import { Button, Card, FadeIn, Loading, Row, Screen, T, Tap } from "@/components/ui";
import { useSpeechRecorder, voiceSupported } from "@/components/VoiceRecorder";
import { api, type PhotoStatus, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { loadVoice, saveVoice, sayAloud, stopSpeaking, VOICE_LABEL, type VoiceChoice } from "@/lib/coachVoice";
import { localDate } from "@/lib/date";
import { haptic } from "@/lib/haptics";
import { colors, fonts, glass, pastel } from "@/lib/theme";

interface Logged { saved: { icon: string; text: string }[]; undo: { food: string[]; cardio: string[]; waterMl: number } }
interface Turn { id: string; role: "user" | "assistant"; content: string; logged?: Logged; undone?: boolean }
interface CoachInfo { provider: string; sharedWith?: string; sharesForTraining?: boolean }
interface TalkReply { heard: string; reply: { _id: string; content: string }; logged: Logged }

/** Loudness (0-1) that counts as the user talking, and how long a pause means they have finished. */
const TALKING = 0.3;
const PAUSE_MS = 1800;
/** With the mic open and nobody talking, stop listening after this long. */
const NO_SPEECH_MS = 10_000;

/**
 * Talking with the coach. It speaks first, asking about whatever today's log still lacks. You answer out loud,
 * what you said is logged, and it replies out loud with advice from your numbers, then listens again.
 */
export default function Talk() {
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuth();
  const [status, setStatus] = useState<PhotoStatus | null>(null);
  const [coach, setCoach] = useState<CoachInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [allowing, setAllowing] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [stage, setStage] = useState<"idle" | "starting" | "speaking" | "thinking">("idle");
  const [voice, setVoice] = useState<VoiceChoice>("female");
  /** The server can read replies in a person-like voice. Without it the phone's own reader is used. */
  const [humanVoice, setHumanVoice] = useState(false);
  /** Sound has started: a person-like voice takes a few seconds to arrive. */
  const [talking, setTalking] = useState(false);
  const [typing, setTyping] = useState(!voiceSupported);
  const [text, setText] = useState("");
  const list = useRef<ScrollViewInstance>(null);

  const mic = useSpeechRecorder({ onRecorded: (audio) => void send({ audio }) });

  // The latest values, for callbacks that fire later (speech ending, a reply arriving).
  const live = useRef({ mounted: true, voice, humanVoice, typing, mic });
  useEffect(() => { Object.assign(live.current, { voice, humanVoice, typing, mic }); });
  useEffect(() => { void loadVoice().then(setVoice); }, []);

  useEffect(() => {
    api<PhotoStatus>("GET", "/foods/photo/status").then(setStatus).catch((e: Error) => setError(e.message));
    api<CoachInfo>("GET", "/coach/messages").then((r) => setCoach({ provider: r.provider, sharedWith: r.sharedWith, sharesForTraining: r.sharesForTraining })).catch((e: Error) => setError(e.message));
  }, []);

  const needsCoachConsent = !!coach && coach.provider !== "mock" && !user?.aiConsent;
  const needsConsent = !!status && !!coach && (!status.consent || needsCoachConsent);
  const ready = !!status?.enabled && !!coach && !needsConsent;

  async function allow() {
    setAllowing(true);
    try {
      if (!status?.consent) {
        const r = await api<{ user: User }>("PUT", "/me/photo-consent", { consent: true });
        setUser(r.user);
        setStatus((s) => (s ? { ...s, consent: true } : s));
      }
      if (needsCoachConsent) setUser((await api<{ user: User }>("PUT", "/me/ai-consent", { consent: true })).user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAllowing(false);
    }
  }

  /** Opens the mic, unless the user is typing or has left. */
  function listen() {
    const now = live.current;
    if (!now.mounted || now.typing || now.mic.recording || now.mic.busy) return;
    now.mic.toggle();
  }

  /** Stops the coach mid-sentence. */
  function hush() {
    stopSpeaking(); // whatever was being said no longer opens the mic when it ends
    setStage((s) => (s === "speaking" ? "idle" : s));
  }

  /** Says the coach's line, then listens for the answer. */
  function say(content: string) {
    const now = live.current;
    if (now.voice === "off") { stopSpeaking(); return setStage("idle"); }
    setTalking(false);
    setStage("speaking");
    void sayAloud(content, now.voice, now.humanVoice, {
      start: () => { if (live.current.mounted) setTalking(true); },
      done: () => {
        if (!live.current.mounted) return;
        setStage("idle");
        setTimeout(listen, 250); // let the phone switch from speaker to mic
      },
    });
  }

  async function send(input: { audio: string } | { text: string }) {
    hush();
    setError(null);
    setText("");
    setStage("thinking");
    if ("text" in input) setTurns((prev) => [...prev, { id: `me-${Date.now()}`, role: "user", content: input.text }]);
    try {
      const r = await api<TalkReply>("POST", "/coach/talk", { date: localDate(), hour: new Date().getHours(), ...input }, { timeoutMs: 120_000 });
      if (!live.current.mounted) return;
      haptic.success();
      setTurns((prev) => [
        ...prev,
        ...("audio" in input ? [{ id: `me-${r.reply._id}`, role: "user" as const, content: r.heard }] : []),
        { id: r.reply._id, role: "assistant", content: r.reply.content, logged: r.logged },
      ]);
      say(r.reply.content);
    } catch (e) {
      if (!live.current.mounted) return;
      haptic.error();
      setError((e as Error).message);
      setStage("idle");
    }
  }

  // The coach speaks first.
  const opened = useRef(false);
  useEffect(() => {
    if (!ready || opened.current) return;
    opened.current = true;
    setStage("starting");
    // So the coach is heard with the phone's ringer switched off.
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    api<{ reply: { _id: string; content: string }; humanVoice?: boolean }>("POST", "/coach/talk/start", { date: localDate(), hour: new Date().getHours() })
      .then((r) => {
        if (!live.current.mounted) return;
        setTurns([{ id: r.reply._id, role: "assistant", content: r.reply.content }]);
        live.current.humanVoice = !!r.humanVoice;
        setHumanVoice(!!r.humanVoice);
        say(r.reply.content);
      })
      .catch((e: Error) => { setError(e.message); setStage("idle"); });
    // Only once, when everything is allowed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Never keep talking after the user leaves the screen or the app.
  useEffect(() => {
    const now = live.current;
    const sub = AppState.addEventListener("change", (s) => { if (s === "background") hush(); });
    return () => { now.mounted = false; sub.remove(); stopSpeaking(); };
  }, []);

  // Hands-free: a pause after talking sends the recording, and a mic nobody talks to closes itself.
  const ear = useRef({ since: 0, spoke: false, quietAt: 0, peak: 0 });
  useEffect(() => {
    const e = ear.current;
    const now = Date.now();
    if (!mic.recording) { e.since = 0; return; }
    if (!e.since) Object.assign(e, { since: now, spoke: false, quietAt: 0, peak: 0 });
    e.peak = Math.max(e.peak, mic.level);
    if (mic.level > TALKING) { e.spoke = true; e.quietAt = 0; }
    else if (!e.quietAt) e.quietAt = now;
    if (e.spoke && e.quietAt && now - e.quietAt > PAUSE_MS) mic.toggle();
    // Only when the phone is reporting loudness at all: some don't, and then it's tap to send.
    else if (!e.spoke && e.peak > 0.02 && now - e.since > NO_SPEECH_MS) mic.cancel();
  });

  /** Takes back the food, exercise and water saved from one thing the user said. */
  async function undo(turn: Turn) {
    if (!turn.logged) return;
    try {
      await Promise.all([
        ...turn.logged.undo.food.map((id) => api("DELETE", `/nutrition/log/${id}`)),
        ...turn.logged.undo.cardio.map((id) => api("DELETE", `/cardio/${id}`)),
        ...(turn.logged.undo.waterMl ? [api("POST", "/water/add", { date: localDate(), ml: -turn.logged.undo.waterMl })] : []),
      ]);
      setTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, undone: true } : t)));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!status || !coach) return <Loading error={error} />;
  if (!status.enabled) return <Screen><T>Talking with your coach isn&apos;t available right now.</T></Screen>;
  if (needsConsent) {
    const sharesForTraining = status.sharesForTraining || coach.sharesForTraining;
    return (
      <Screen>
        <Card>
          <T variant="h3">Before you talk with your coach</T>
          <T>{`What you say, and a summary of your data (profile, workouts, food, sleep, steps and weight), is sent to ${coach.sharedWith || status.provider} so the coach can log your day and answer you. Thrive doesn't keep the recording.`}</T>
          {sharesForTraining ? <T variant="small" color={colors.warn}>Google may use recordings and chats to improve its AI, and its reviewers may hear or read them. Don&apos;t say anything private.</T> : null}
          <T variant="small">You can turn this off any time in Progress → Account &amp; settings.</T>
          <Button title="Allow and continue" onPress={allow} loading={allowing} />
          {error ? <T color={colors.danger}>{error}</T> : null}
        </Card>
      </Screen>
    );
  }

  const waiting = stage === "thinking" || stage === "starting";
  const headline = mic.recording ? "Listening…"
    : stage === "thinking" ? "Logging that…"
    : stage === "starting" ? "One moment…"
    : stage === "speaking" ? (talking ? "Your coach is talking" : "Your coach is about to speak…")
    : "Tap to answer";
  const detail = mic.recording ? `I'll send it when you pause, or tap to send now · 0:${String(mic.seconds).padStart(2, "0")}`
    : stage === "speaking" ? "Tap the mic to answer straight away"
    : waiting ? "" : "Say how you slept, what you ate, or ask what to do next";

  function toggleTyping() {
    if (!typing) { hush(); if (mic.recording) mic.cancel(); }
    setTyping((t) => !t);
  }

  const controls = (
    <Row style={{ alignSelf: "stretch" }}>
      <Button title={VOICE_LABEL[voice]} icon={voice === "off" ? "volume-mute-outline" : "volume-high-outline"} variant="ghost" style={{ flex: 1.3, height: 40 }}
        accessibilityHint="Changes the coach's voice: female, male or off"
        onPress={() => {
          const next: VoiceChoice = voice === "female" ? "male" : voice === "male" ? "off" : "female";
          hush();
          live.current.voice = next;
          setVoice(next);
          saveVoice(next);
        }} />
      {voiceSupported ? <Button title={typing ? "Use the mic" : "Type"} icon={typing ? "mic-outline" : "create-outline"} variant="ghost" style={{ flex: 1, height: 40 }} onPress={toggleTyping} /> : null}
      <Button title="Done" icon="checkmark" variant="ghost" style={{ flex: 1, height: 40 }} onPress={() => router.back()} />
    </Row>
  );

  return (
    <KeyboardSpace style={{ flex: 1, backgroundColor: colors.bg }} onCovered={() => list.current?.scrollToEnd({ animated: true })}>
      <Backdrop belowHeader />
      <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}>
        {turns.map((turn) => (
          <FadeIn key={turn.id} style={{ alignSelf: turn.role === "user" ? "flex-end" : "flex-start", maxWidth: "88%" }}>
            <View style={{
              paddingHorizontal: 16, paddingVertical: 12, borderRadius: 22, borderBottomRightRadius: turn.role === "user" ? 6 : 22, borderBottomLeftRadius: turn.role === "user" ? 22 : 6, boxShadow: glass.card,
              backgroundColor: turn.role === "user" ? pastel.peach : colors.card, borderWidth: 1, borderColor: colors.cardBorder,
            }}>
              <T>{turn.content}</T>
            </View>
            {turn.logged?.saved.length ? (
              <View style={{ marginTop: 6, padding: 12, borderRadius: 16, gap: 6, backgroundColor: pastel.sage }}>
                <T variant="label" color={colors.text}>{turn.undone ? "Food, water and exercise removed" : "Saved to your app"}</T>
                {turn.logged.saved.map((s, i) => <T key={`${i}-${s.text}`} variant="small" color={colors.text}>{s.text}</T>)}
                {!turn.undone && (turn.logged.undo.food.length || turn.logged.undo.cardio.length || turn.logged.undo.waterMl) ? (
                  <T variant="small" color={colors.primary} style={{ fontWeight: "700" }} onPress={() => void undo(turn)}>Undo</T>
                ) : null}
              </View>
            ) : null}
          </FadeIn>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 + insets.bottom, alignItems: "center", gap: 4 }}>
        {error || mic.hint ? <T variant="small" color={error ? colors.danger : colors.warn} style={{ textAlign: "center" }}>{error ?? mic.hint}</T> : null}
        {typing ? (
          <GlassSurface radius={30} style={{ alignSelf: "stretch", flexDirection: "row", gap: 8, padding: 8 }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={waiting ? "Logging that…" : "Slept 6 hours, had eggs and toast…"}
              accessibilityLabel="Message to your coach"
              placeholderTextColor={colors.faint}
              multiline
              maxLength={2000}
              style={{ flex: 1, maxHeight: 120, minHeight: 44, borderRadius: 22, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, color: colors.text, fontFamily: fonts.body, fontSize: 16 }}
            />
            <Tap onPress={() => void send({ text: text.trim() })} disabled={!text.trim() || waiting} accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{ disabled: !text.trim() || waiting }}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: text.trim() && !waiting ? colors.primary : colors.cardAlt, alignItems: "center", justifyContent: "center", alignSelf: "flex-end" }}>
              <Ionicons name="arrow-up" size={22} color={text.trim() && !waiting ? colors.onPrimary : colors.faint} />
            </Tap>
          </GlassSurface>
        ) : (
          <>
            <MicOrb
              state={mic.recording ? "listening" : waiting || mic.busy ? "busy" : "idle"} level={mic.level}
              label={mic.recording ? "Stop and send" : stage === "speaking" ? "Interrupt and answer" : "Answer your coach"}
              onPress={() => { if (mic.recording) return mic.toggle(); hush(); listen(); }}
            />
            <T variant="h3" style={{ textAlign: "center" }}>{headline}</T>
            <T variant="small" style={{ textAlign: "center", minHeight: 18 }}>{detail}</T>
          </>
        )}
        {controls}
      </View>
    </KeyboardSpace>
  );
}
