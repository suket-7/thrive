import Ionicons from "@expo/vector-icons/Ionicons";
import { useKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { Pop } from "@/components/Pop";
import { RouteMap } from "@/components/RouteMap";
import { Button, Card, Row, Screen, T, Tap } from "@/components/ui";
import { api } from "@/lib/api";
import { localDate } from "@/lib/date";
import { haptic } from "@/lib/haptics";
import { colors, fonts, glass } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import {
  clearRecording, clock, movingMs, onRecording, paceText, pauseRecording, placeName, recoverRecording, resumeRecording, startRecording,
  type Recording, type Sport,
} from "@/lib/tracking";

const SPORTS: { id: Sport; label: string; icon: "walk" | "bicycle" | "trail-sign" | "fitness" }[] = [
  { id: "running", label: "Run", icon: "fitness" }, { id: "walking", label: "Walk", icon: "walk" },
  { id: "cycling", label: "Ride", icon: "bicycle" }, { id: "hiking", label: "Hike", icon: "trail-sign" },
];

/** Record a run, walk or ride: the route on a map, with distance, time and pace as you go. */
export default function Track() {
  useKeepAwake();
  const toast = useToast();
  const params = useLocalSearchParams<{ sport?: Sport }>();
  const [sport, setSport] = useState<Sport>(params.sport ?? "running");
  const [recording, setRecording] = useState<Recording | null>(null);
  const [, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => onRecording(setRecording), []);
  useEffect(() => { void recoverRecording(); }, []);
  // The clock moves even when you stand still.
  useEffect(() => {
    if (!recording?.resumedAt) return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [recording?.resumedAt]);

  async function start() {
    setBusy(true);
    const problem = await startRecording(sport);
    setBusy(false);
    if (problem) Alert.alert("Can't record", problem);
    else haptic.success();
  }

  function discard() {
    Alert.alert("Throw this recording away?", undefined, [
      { text: "Keep", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => void clearRecording() },
    ]);
  }

  async function finish() {
    const r = recording!;
    const ms = movingMs(r);
    if (r.points.length < 2 || r.metres < 50) {
      return Alert.alert("Too short to save", "Move at least 50 metres first, or discard it.");
    }
    setBusy(true);
    await pauseRecording();
    try {
      const [startPlace, endPlace] = await Promise.all([placeName(r.points[0]), placeName(r.points.at(-1))]);
      // Effort from speed, for the calorie estimate.
      const kmh = r.metres / 1000 / (ms / 3_600_000);
      const [easy, hard] = { running: [7.5, 11], walking: [4, 5.5], cycling: [14, 22], hiking: [3, 5] }[r.sport];
      // Long recordings are thinned so they stay small to send.
      const every = Math.ceil(r.points.length / 2500);
      const route = r.points.filter((_, i) => i % every === 0 || i === r.points.length - 1);
      const { session } = await api<{ session: { _id: string } }>("POST", "/cardio", {
        date: localDate(new Date(r.startedAt)), activity: r.sport,
        minutes: Math.min(600, Math.max(1, Math.round(ms / 60000))),
        intensity: kmh < easy ? "easy" : kmh > hard ? "hard" : "moderate",
        distanceKm: Math.round(r.metres / 10) / 100,
        movingSeconds: Math.round(ms / 1000), route,
        ...(startPlace ? { startPlace } : {}), ...(endPlace ? { endPlace } : {}),
      });
      await clearRecording();
      haptic.success();
      setDone(session._id);
    } catch (e) {
      toast(`Couldn't save: ${(e as Error).message}. Your route is kept here.`, "error");
    } finally {
      setBusy(false);
    }
  }

  const metres = recording?.metres ?? 0;
  const ms = recording ? movingMs(recording) : 0;
  const paused = !!recording && !recording.resumedAt;

  return (
    <View style={{ flex: 1 }}>
      <Screen animate={false}>
        {!recording ? (
          <Row style={{ gap: 8 }}>
            {SPORTS.map((s) => {
              const on = s.id === sport;
              return (
                <Tap key={s.id} onPress={() => { haptic.select(); setSport(s.id); }} style={{ flex: 1 }} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={s.label}>
                  <View style={{ alignItems: "center", gap: 4, paddingVertical: 14, borderRadius: 22, borderWidth: 1, borderColor: on ? colors.primary : colors.cardBorder, boxShadow: on ? glass.primary : glass.card, backgroundColor: on ? colors.primary : colors.card }}>
                    <Ionicons name={s.icon} size={24} color={on ? colors.onPrimary : colors.muted} />
                    <T variant="small" color={on ? colors.onPrimary : colors.text} style={{ fontWeight: "700" }}>{s.label}</T>
                  </View>
                </Tap>
              );
            })}
          </Row>
        ) : null}

        <RouteMap points={recording?.points ?? []} height={320} live />

        <Card style={{ alignItems: "center", gap: 2 }}>
          <T variant="label">{paused ? "Paused" : "Distance"}</T>
          <T style={{ fontSize: 58, lineHeight: 68, fontFamily: fonts.display }}>{(metres / 1000).toFixed(2)}<T variant="h2"> km</T></T>
          <Row style={{ alignSelf: "stretch" }}>
            <View style={{ flex: 1, alignItems: "center" }}><T variant="h2">{clock(ms)}</T><T variant="small">Time</T></View>
            <View style={{ flex: 1, alignItems: "center" }}><T variant="h2">{paceText(recording?.sport ?? sport, metres, ms)}</T><T variant="small">{(recording?.sport ?? sport) === "cycling" ? "Speed" : "Pace"}</T></View>
          </Row>
        </Card>

        {!recording ? (
          <>
            <Button title="Start" icon="play" onPress={start} loading={busy} />
            <T variant="small" style={{ textAlign: "center" }}>Your phone&apos;s location is only read while you record.</T>
          </>
        ) : (
          <>
            <Row style={{ gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button title={paused ? "Resume" : "Pause"} icon={paused ? "play" : "pause"} variant="secondary" onPress={() => void (paused ? resumeRecording() : pauseRecording())} />
              </View>
              <View style={{ flex: 1 }}><Button title="Finish" icon="flag" onPress={finish} loading={busy} /></View>
            </Row>
            <Button title="Discard" variant="ghost" onPress={discard} />
          </>
        )}
      </Screen>
      <Pop show={!!done} icon="trophy" label="Saved!" onDone={() => { const id = done; setDone(null); router.replace(`/activity/${id}`); }} />
    </View>
  );
}
