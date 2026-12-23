import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, FlatList, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardSpace } from "@/components/KeyboardSpace";
import { MicOrb } from "@/components/MicOrb";
import { useSpeechRecorder, voiceSupported } from "@/components/VoiceRecorder";
import { Backdrop } from "@/components/Backdrop";
import { GlassSurface } from "@/components/GlassSurface";
import { CoachFace } from "@/components/FloatingTabBar";
import { Button, Card, Chips, FadeIn, T, Tap } from "@/components/ui";
import { api, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { openUrl, PRIVACY_URL } from "@/lib/legal";
import { localDate } from "@/lib/date";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors, fonts, glass, pastel } from "@/lib/theme";

/** Three dots that bounce while the coach is writing. */
function Typing() {
  const reduced = useReducedMotion();
  const dots = useState(() => [0, 1, 2].map(() => new Animated.Value(0)))[0];
  useEffect(() => {
    if (reduced) return;
    const loops = dots.map((d, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 140),
      Animated.timing(d, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(d, { toValue: 0, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.delay((2 - i) * 140),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots, reduced]);
  return (
    <View accessibilityLabel="Coach is typing" style={{ alignSelf: "flex-start", flexDirection: "row", gap: 5, padding: 14, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, marginTop: 4 }}>
      {dots.map((d, i) => (
        <Animated.View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.muted, transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }} />
      ))}
    </View>
  );
}

interface Logged { saved: { icon: string; text: string }[]; undo: { food: string[]; cardio: string[]; waterMl: number } }
interface Msg { _id: string; role: "user" | "assistant"; content: string; logged?: Logged; undone?: boolean }

const STARTERS = [
  "How much protein should I eat?",
  "Veg dinner ideas to hit my protein",
  "Why is my bench stuck?",
  "Should I train today?",
  "Am I losing weight at a good rate?",
  "What should I eat for the rest of today?",
  "Plan my next workout",
];

export default function Coach() {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [provider, setProvider] = useState<string>("");
  const [sharedWith, setSharedWith] = useState("");
  const [sharesForTraining, setSharesForTraining] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<Msg>>(null);
  const { user, setUser } = useAuth();
  const [consenting, setConsenting] = useState(false);
  const needsConsent = provider !== "" && provider !== "mock" && !user?.aiConsent;

  async function setConsent(consent: boolean) {
    setConsenting(true);
    try {
      const r = await api<{ user: User }>("PUT", "/me/ai-consent", { consent });
      setUser(r.user);
    } catch (e) {
      Alert.alert("Couldn't save", (e as Error).message);
    } finally {
      setConsenting(false);
    }
  }

  useEffect(() => {
    api<{ messages: Msg[]; provider: string; sharedWith?: string; sharesForTraining?: boolean }>("GET", "/coach/messages")
      .then((r) => { setMessages(r.messages); setProvider(r.provider); setSharedWith(r.sharedWith ?? ""); setSharesForTraining(Boolean(r.sharesForTraining)); })
      .catch(() => {});
  }, []);

  // Speaking: the recording is written down, then sent like a typed question.
  const [writing, setWriting] = useState(false);
  const mic = useSpeechRecorder({ onRecorded: (audio) => void ask(audio) });
  async function ask(audio: string) {
    setWriting(true);
    try {
      const { text: heard } = await api<{ text: string }>("POST", "/coach/transcribe", { audio, mimeType: "audio/mp4" }, { timeoutMs: 90_000 });
      if (heard) void send(heard);
      else Alert.alert("Didn't catch that", "Try again a little closer to the phone, or type your question.");
    } catch (e) {
      Alert.alert("Couldn't use voice", (e as Error).message);
    } finally {
      setWriting(false);
    }
  }

  /** Takes back the food, exercise and water saved from one message. */
  async function undo(id: string, logged: Logged) {
    try {
      await Promise.all([
        ...logged.undo.food.map((x) => api("DELETE", `/nutrition/log/${x}`)),
        ...logged.undo.cardio.map((x) => api("DELETE", `/cardio/${x}`)),
        ...(logged.undo.waterMl ? [api("POST", "/water/add", { date: localDate(), ml: -logged.undo.waterMl })] : []),
      ]);
      setMessages((prev) => prev.map((m) => (m._id === id ? { ...m, undone: true } : m)));
    } catch (e) {
      Alert.alert("Couldn't undo", (e as Error).message);
    }
  }

  async function send(message: string) {
    const m = message.trim();
    if (!m || sending) return;
    haptic.tap();
    setText("");
    setSending(true);
    setMessages((prev) => [...prev, { _id: `tmp-${Date.now()}`, role: "user", content: m }]);
    try {
      const r = await api<{ reply: Msg; logged?: Logged }>("POST", "/coach/messages", { message: m, date: localDate(), hour: new Date().getHours() }, { timeoutMs: 120_000 });
      setMessages((prev) => [...prev, { ...r.reply, logged: r.logged }]);
    } catch (e) {
      setMessages((prev) => [...prev, { _id: `err-${Date.now()}`, role: "assistant", content: (e as Error).message }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardSpace style={{ flex: 1, backgroundColor: colors.bg }} onCovered={() => list.current?.scrollToEnd({ animated: true })}>
      <Backdrop belowHeader />
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => m._id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 8 }}>
            {messages.length === 0 ? <View style={{ alignItems: "center", paddingVertical: 14 }}><CoachFace size={84} /></View> : null}
            <T color={colors.muted}>Ask anything, or just tell me what you ate, how you slept or if you feel ill, and I will log it.</T>
            <T variant="small" color={colors.faint}>Not medical advice. For pain, injury or health conditions, see a doctor or physiotherapist.</T>
            {provider === "mock" ? <T variant="small" color={colors.warn}>Basic mode: answers are rule-based until an AI key is added on the server.</T> : null}
            {needsConsent ? (
              <Card>
                <T variant="h3">Allow the AI coach?</T>
                <T variant="small">
                  To answer and to log what you tell it, Thrive sends your messages and a summary of your data (profile, workouts, food, sleep, steps and weight) to {sharedWith || "an outside AI provider"}.
                  {sharesForTraining ? " Google may use these chats to improve its products, and its human reviewers may read them, so don't share anything you want kept private." : ""}
                  {" "}You can turn this off any time in Progress → Account & settings.
                </T>
                <Button title="Allow and continue" onPress={() => void setConsent(true)} loading={consenting} />
                {PRIVACY_URL ? <Button title="Read the privacy policy" variant="ghost" onPress={() => openUrl(PRIVACY_URL)} /> : null}
              </Card>
            ) : null}
            {messages.length === 0 && !needsConsent ? <Chips options={STARTERS.map((s) => ({ label: s, value: s }))} value={null} onChange={send} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <FadeIn style={{ alignSelf: item.role === "user" ? "flex-end" : "flex-start", maxWidth: "88%" }}>
          <View style={{
            paddingHorizontal: 16, paddingVertical: 12, borderRadius: 22, borderBottomRightRadius: item.role === "user" ? 6 : 22, borderBottomLeftRadius: item.role === "user" ? 22 : 6, boxShadow: glass.card,
            backgroundColor: item.role === "user" ? pastel.peach : colors.card, borderWidth: 1, borderColor: colors.cardBorder,
          }}>
            <T>{item.content}</T>
          </View>
          {item.logged?.saved.length ? (
            <View style={{ marginTop: 6, padding: 12, borderRadius: 16, gap: 6, backgroundColor: pastel.sage }}>
              <T variant="label" color={colors.text}>{item.undone ? "Food, water and exercise removed" : "Saved to your app"}</T>
              {item.logged.saved.map((s, i) => <T key={`${i}-${s.text}`} variant="small" color={colors.text}>{s.text}</T>)}
              {!item.undone && (item.logged.undo.food.length || item.logged.undo.cardio.length || item.logged.undo.waterMl) ? (
                <T variant="small" color={colors.primary} style={{ fontWeight: "700" }} onPress={() => void undo(item._id, item.logged!)}>Undo</T>
              ) : null}
            </View>
          ) : null}
          </FadeIn>
        )}
        ListFooterComponent={sending ? <Typing /> : undefined}
      />
      {!needsConsent && (mic.recording || writing || mic.hint) ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <T variant="small" color={mic.hint ? colors.warn : undefined}>{mic.recording ? `Listening… tap the mic to send · 0:${String(mic.seconds).padStart(2, "0")}` : writing ? "Writing down what you said…" : mic.hint}</T>
          {mic.recording ? <T variant="small" color={colors.danger} onPress={mic.cancel}>Cancel</T> : null}
        </View>
      ) : null}
      {needsConsent ? null : <View style={{ padding: 12, paddingBottom: 12 + insets.bottom }}><GlassSurface radius={30} style={{ flexDirection: "row", gap: 8, padding: 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Ask your coach..."
          accessibilityLabel="Message to your coach"
          placeholderTextColor={colors.faint}
          multiline
          style={{ flex: 1, maxHeight: 120, minHeight: 44, borderRadius: 22, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, color: colors.text, fontFamily: fonts.body, fontSize: 16 }}
        />
        {voiceSupported && provider === "gemini" ? (
          <View style={{ alignSelf: "flex-end" }}>
            <MicOrb size={44} state={mic.recording ? "listening" : mic.busy || writing || sending ? "busy" : "idle"} level={mic.level}
              label={mic.recording ? "Stop and send" : "Ask by voice"} onPress={mic.toggle} />
          </View>
        ) : null}
        <Tap onPress={() => send(text)} disabled={!text.trim() || sending} accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{ disabled: !text.trim() || sending }} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: text.trim() ? colors.primary : colors.cardAlt, alignItems: "center", justifyContent: "center", alignSelf: "flex-end" }}>
          <Ionicons name="arrow-up" size={22} color={text.trim() ? colors.onPrimary : colors.faint} />
        </Tap>
      </GlassSurface></View>}
    </KeyboardSpace>
  );
}
