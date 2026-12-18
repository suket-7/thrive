import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, View } from "react-native";
import { Button, Card, CardHeader, Ring, Row, T } from "@/components/ui";
import { cancelSleepTimer, finishSleepTimer, sleepStartedAt, startSleepTimer, autoSleepStatus, canStopAutoSleep, enableAutoSleep, stopAutoSleep, type AutoSleep } from "@/lib/sleepAuto";
import { colors, section } from "@/lib/theme";
import { useToast } from "@/lib/toast";

export interface SleepSummary {
  score: number | null; band: "good" | "ok" | "poor" | null; nights: number; avgHours: number | null; debtHours: number;
  bedtime: string | null; wakeTime: string | null; bedSpreadMin: number | null; wakeSpreadMin: number | null; tips: string[];
}

const hm = (h: number) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, "0")} min`;
const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const bandColor = (b: SleepSummary["band"]) => (b === "good" ? colors.good : b === "ok" ? colors.warn : colors.danger);

/**
 * Sleep on the Recovery screen: a score for last night, how much sleep you owe this week, how steady your
 * bed and wake times are. Nights come from the phone itself (Android) or a watch through Health Connect / Apple
 * Health. Only when neither is set up is there a "Good night" timer.
 */
export function SleepCard({ summary, goal, onChanged }: { summary: SleepSummary | null; goal: number; onChanged: () => void }) {
  const toast = useToast();
  const [since, setSince] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<AutoSleep | null>(null);
  const [canStop, setCanStop] = useState(false);
  /** Sleep fills itself in, so the timer isn't offered. */
  const auto = status === "on";

  const refreshAuto = useCallback(async () => { setStatus(await autoSleepStatus()); setCanStop(await canStopAutoSleep()); }, []);
  useFocusEffect(useCallback(() => {
    void sleepStartedAt().then(setSince);
    void refreshAuto();
  }, [refreshAuto]));

  async function goodNight() {
    await startSleepTimer();
    setSince(Date.now());
    toast("Sleep well. Tap \"I'm up\" when you wake");
  }
  async function wake() {
    setBusy(true);
    try {
      const r = await finishSleepTimer();
      setSince(null);
      if (r) { toast(`Logged ${hm(r.hours)} of sleep`, "success"); onChanged(); }
      else toast("That was under an hour, so it wasn't logged as a night's sleep", "info");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  function stop() {
    Alert.alert("Turn off automatic sleep?", "LiftIQ stops tracking your nights. Sleep already recorded stays.", [
      { text: "Keep on", style: "cancel" },
      { text: "Turn off", style: "destructive", onPress: () => void stopAutoSleep().catch(() => {}).then(refreshAuto) },
    ]);
  }
  function cancel() {
    Alert.alert("Cancel this sleep timer?", "Nothing will be logged.", [
      { text: "Keep timing", style: "cancel" },
      { text: "Cancel timer", style: "destructive", onPress: () => { void cancelSleepTimer(); setSince(null); } },
    ]);
  }

  const s = summary;
  return (
    <Card>
      <CardHeader icon="moon" color={section.recovery} title="Sleep" subtitle={s?.nights ? `Last ${s.nights} night${s.nights === 1 ? "" : "s"}` : "Score, debt and timing"} />

      {s?.score != null ? (
        <>
          <Row style={{ gap: 18 }}>
            <Ring value={s.score} max={100} size={96} stroke={10} color={bandColor(s.band)} label={`Sleep score ${s.score} out of 100`}>
              <T variant="h2">{s.score}</T>
            </Ring>
            <View style={{ flex: 1, gap: 8 }}>
              <View>
                <T variant="label">Average</T>
                <T variant="h3">{s.avgHours != null ? hm(s.avgHours) : "–"}<T variant="small"> of {goal} h</T></T>
              </View>
              <View>
                <T variant="label">Sleep owed this week</T>
                <T variant="h3" color={s.debtHours >= 3 ? colors.warn : colors.good}>{s.debtHours > 0 ? hm(s.debtHours) : "None"}</T>
              </View>
            </View>
          </Row>
          {s.bedtime && s.wakeTime ? (
            <Row style={{ gap: 10 }}>
              {[
                { label: "Usual bedtime", value: s.bedtime, off: s.bedSpreadMin },
                { label: "Usual wake-up", value: s.wakeTime, off: s.wakeSpreadMin },
              ].map((x) => (
                <View key={x.label} style={{ flex: 1, backgroundColor: colors.cardAlt, borderRadius: 12, padding: 10, gap: 2 }}>
                  <T variant="label">{x.label}</T>
                  <T variant="h3">{x.value}</T>
                  <T variant="small" color={x.off != null && x.off > 45 ? colors.warn : colors.muted}>{x.off == null ? "needs 3 nights" : x.off <= 30 ? "very steady" : `varies ±${x.off} min`}</T>
                </View>
              ))}
            </Row>
          ) : null}
          {s.tips.map((tip) => <T key={tip} variant="small" color={colors.text}>• {tip}</T>)}
        </>
      ) : <T variant="small">{auto ? "Your sleep is tracked automatically. Your score appears after your next night." : "Turn on automatic sleep or connect your watch in Health apps, and your score appears here by itself."}</T>}

      {since ? (
        <>
          <T variant="small" color={colors.primary}>Sleeping since {clock(since)}. Sleep well.</T>
          <Button title="I'm up" icon="sunny" onPress={wake} loading={busy} />
          <Button title="Cancel" variant="ghost" onPress={cancel} />
        </>
      ) : canStop ? (
        <T variant="small" color={colors.faint}>Worked out by your phone from movement and light.{" "}
          <T variant="small" color={colors.text} style={{ fontWeight: "600" }} onPress={stop}>Turn off</T></T>
      ) : auto || !status ? null : status === "off" ? (
        <Button title="Track my sleep automatically" icon="moon" onPress={() => void enableAutoSleep().then(refreshAuto).catch(() => {})} />
      ) : <Button title="Good night" icon="moon" variant="secondary" onPress={goodNight} accessibilityHint="Starts timing your sleep" />}
    </Card>
  );
}
