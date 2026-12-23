import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState, type ComponentProps } from "react";
import { View } from "react-native";
import { MicOrb } from "@/components/MicOrb";
import { Button, Card, CountUp, FadeIn, IconBadge, Input, Loading, Ring, Row, Screen, T } from "@/components/ui";
import { VoiceRecorder, voiceSupported } from "@/components/VoiceRecorder";
import { api, type PhotoStatus, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { localDate } from "@/lib/date";
import { haptic } from "@/lib/haptics";
import { bandColor, colors, fonts } from "@/lib/theme";

interface DayReply {
  heard: string;
  saved: { icon: string; text: string }[];
  undo: { food: string[]; cardio: string[]; waterMl: number };
  liftedWeights: boolean;
  readiness: { score: number; band: string; headline: string; advice: string };
}

/** "Tell me about your day": speak, and it is logged and answered with how recovered you are. */
export default function Talk() {
  const { setUser } = useAuth();
  const [status, setStatus] = useState<PhotoStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<DayReply | null>(null);
  const [typing, setTyping] = useState(!voiceSupported);
  const [text, setText] = useState("");
  const [undone, setUndone] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    api<PhotoStatus>("GET", "/foods/photo/status").then(setStatus).catch((e: Error) => setError(e.message));
  }, []);

  async function allow() {
    setBusy(true);
    try {
      const r = await api<{ user: User }>("PUT", "/me/photo-consent", { consent: true });
      setUser(r.user);
      setStatus((s) => (s ? { ...s, consent: true } : s));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function send(input: { audio: string } | { text: string }) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<DayReply>("POST", "/voice/day", { date: localDate(), hour: new Date().getHours(), ...input }, { timeoutMs: 90_000 });
      haptic.success();
      setUndone(false);
      setText("");
      setReply(r);
    } catch (e) {
      haptic.error();
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /** Takes back what adds up if said twice: food, exercise and water. Sleep and weight are simply replaced next time. */
  async function undo() {
    if (!reply) return;
    try {
      await Promise.all([
        ...reply.undo.food.map((id) => api("DELETE", `/nutrition/log/${id}`)),
        ...reply.undo.cardio.map((id) => api("DELETE", `/cardio/${id}`)),
        ...(reply.undo.waterMl ? [api("POST", "/water/add", { date: localDate(), ml: -reply.undo.waterMl })] : []),
      ]);
      setUndone(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!status) return <Loading error={error} />;
  if (!status.enabled) return <Screen><T>Voice logging isn&apos;t available right now.</T></Screen>;
  if (!status.consent) {
    return (
      <Screen>
        <Card>
          <T variant="h3">Before you talk to Thrive</T>
          <T>{`What you say (your food, sleep, how you feel and so on) is sent to ${status.provider} to write it down. Your name and past logs are not sent, and Thrive doesn't keep the recording.`}</T>
          {status.sharesForTraining ? <T variant="small" color={colors.warn}>Google may use recordings to improve its AI, and its reviewers may hear them. Don&apos;t say anything private.</T> : null}
          <Button title="Allow and continue" onPress={allow} loading={busy} />
        </Card>
      </Screen>
    );
  }

  const canUndo = reply && (reply.undo.food.length || reply.undo.cardio.length || reply.undo.waterMl);

  return (
    <Screen animate={false}>
      {busy ? (
        <View style={{ alignItems: "center", gap: 6, paddingVertical: 8 }}>
          <MicOrb state="busy" label="Working" />
          <T variant="h2">Logging your day…</T>
        </View>
      ) : reply ? (
        <FadeIn style={{ gap: 14 }}>
          <View style={{ alignItems: "center", gap: 6 }}>
            <Ring value={reply.readiness.score} max={100} size={160} stroke={13} color={bandColor(reply.readiness.band)}>
              <CountUp value={reply.readiness.score} style={{ fontSize: 52, lineHeight: 60, fontFamily: fonts.display }} />
              <T variant="label">recovery</T>
            </Ring>
            <T variant="h1" style={{ textAlign: "center" }}>{reply.readiness.headline}</T>
            <T color={colors.muted} style={{ textAlign: "center" }}>{reply.readiness.advice}</T>
          </View>
          <Card>
            <T variant="label">{reply.saved.length ? (undone ? "Food, water and exercise removed" : "Logged for you") : "Nothing to log"}</T>
            {reply.saved.map((s, i) => (
              <Row key={`${i}-${s.text}`} style={{ gap: 12 }}>
                <IconBadge icon={s.icon as ComponentProps<typeof IconBadge>["icon"]} size={34} />
                <T style={{ flex: 1 }}>{s.text}</T>
              </Row>
            ))}
            {!reply.saved.length ? <T variant="small">Try saying how long you slept, or what you ate.</T> : null}
            {reply.heard ? <T variant="small" color={colors.faint}>{`I heard: "${reply.heard}"`}</T> : null}
            {canUndo && !undone ? <Button title="Undo food, water and exercise" variant="ghost" style={{ height: 40 }} onPress={undo} /> : null}
          </Card>
          {reply.liftedWeights ? (
            <Card onPress={() => router.replace("/(tabs)/train")} accessibilityLabel="Add your lifting session">
              <Row>
                <Ionicons name="barbell" size={20} color={colors.primary} />
                <T style={{ flex: 1 }}>Your lifting isn&apos;t logged yet. Add the sets in Train.</T>
              </Row>
            </Card>
          ) : null}
          <Button title="Done" onPress={() => router.back()} />
          <Button title="Say something else" icon="mic" variant="secondary" onPress={() => { setReply(null); setRound((n) => n + 1); }} />
        </FadeIn>
      ) : (
        <View style={{ gap: 14 }}>
          {voiceSupported && !typing ? (
            <VoiceRecorder key={round} autoStart onRecorded={(audio) => void send({ audio })} prompt="Tell me about your day" example="6 ghante soya, 2 roti aur dal khaya, 2 glass paani" />
          ) : (
            <Card>
              <Input value={text} onChangeText={setText} multiline maxLength={800} placeholder="I slept 6 hours, had 2 roti and dal, drank 2 glasses of water" style={{ height: 100, textAlignVertical: "top", paddingTop: 12 }} />
              <Button title="Log it" onPress={() => void send({ text: text.trim() })} disabled={text.trim().length < 2} />
            </Card>
          )}
          {voiceSupported ? <Button title={typing ? "Use the mic" : "Can't talk now? Type it"} variant="ghost" onPress={() => setTyping((t) => !t)} /> : null}
        </View>
      )}
      {error ? <T color={colors.danger} style={{ textAlign: "center" }}>{error}</T> : null}
    </Screen>
  );
}
