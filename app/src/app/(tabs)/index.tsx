import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, type ComponentProps } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Card, CountUp, IconBadge, IconButton, Loading, Ring, Row, Screen, T, Tap } from "@/components/ui";
import { SyncStatus } from "@/components/SyncStatus";
import { api } from "@/lib/api";
import { stepAction, type Dashboard } from "@/lib/dashboard";
import { localDate } from "@/lib/date";
import { syncSteps } from "@/lib/steps";
import { isHealthConnected, lastHealthSync, syncHealth } from "@/lib/health";
import { syncNightPhone } from "@/lib/nightPhone";
import { bandColor, colors, fonts } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

type IconName = ComponentProps<typeof Ionicons>["name"];

function greeting(hour: number) {
  if (hour < 5) return "Up late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Home: how ready you are, the one thing to do next, and three numbers. Everything else is a tap away. */
export default function Today() {
  const date = localDate();
  const { data, error, loading, reload, stale } = useApi<Dashboard>(`/dashboard?date=${date}`);
  const insets = useSafeAreaInsets();
  const summary = useApi<{ streaks: { logging: number; workoutWeeks: number } }>(`/progress/summary?date=${date}`);

  // Pull the latest steps (and sleep and resting heart rate, if a health app is connected) when Today opens.
  useFocusEffect(useCallback(() => {
    // Last night's phone use (Android, if turned on) feeds the sleep part of readiness.
    syncNightPhone().then((r) => { if (r) void reload(); }).catch(() => {});
    (async () => {
      if (await isHealthConnected()) {
        const last = await lastHealthSync();
        if (last && Date.now() - last < 30 * 60_000) return; // at most every 30 minutes
        if (await syncHealth(3)) void reload();
      } else {
        const r = await syncSteps();
        if (r.ok) void reload();
      }
    })().catch(() => {});
  }, [reload]));

  if (!data) return <Loading error={error} onRetry={reload} />;
  const { readiness: r } = data;

  const firstName = data.name.split(" ")[0];
  const tint = bandColor(r.band);
  const steps = data.plan?.steps ?? [];
  // One thing at a time: the check-in comes first because the score depends on it.
  const next = steps.find((s) => s.id === "checkin") ?? steps[0];
  const action = next ? stepAction(next.id) : null;
  const kcalLeft = Math.round(data.targets.kcal - data.today.kcal);
  const streak = summary.data?.streaks.logging ?? 0;

  return (
    <Screen refreshing={loading} onRefresh={() => { void reload(); void summary.reload(); }}>
      <View style={{ height: insets.top }} />
      <SyncStatus stale={stale} />

      <Row style={{ alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T variant="small">{greeting(new Date().getHours())},</T>
          <T variant="h1" numberOfLines={1}>{firstName}</T>
        </View>
        <IconButton icon="chatbubble-ellipses" label="Ask the AI coach" color={colors.primary} onPress={() => router.push("/coach")} style={{ backgroundColor: colors.card }} />
      </Row>

      {streak >= 2 ? (
        <Tap onPress={() => router.push(`/share?kind=streak&days=${streak}&weeks=${summary.data!.streaks.workoutWeeks}`)} style={{ alignSelf: "flex-start" }}
          accessibilityRole="button" accessibilityLabel={`${streak}-day logging streak. Tap to share.`}>
          <Row style={{ gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: colors.warn + "1A" }}>
            <Ionicons name="flame" size={14} color={colors.warn} />
            <T variant="small" color={colors.warn} style={{ fontWeight: "700" }}>{streak}-day streak</T>
          </Row>
        </Tap>
      ) : null}

      {/* Unread notes from the user's trainer */}
      {data.trainerNotes?.length ? (
        <Card tint={colors.accent}>
          <T variant="label" color={colors.accent}>From {data.trainerNotes[0].from}, your trainer</T>
          {data.trainerNotes.map((n) => <T key={n.id}>{n.text}</T>)}
          <Button title="Got it" variant="secondary" onPress={() => { void api("PUT", "/social/notes/read").then(() => reload()); }} />
        </Card>
      ) : null}

      <Tap onPress={() => router.push("/(tabs)/recovery")} style={{ alignItems: "center", paddingVertical: 4 }}
        accessibilityRole="button" accessibilityLabel={`Readiness ${r.score} out of 100. ${r.headline}. Opens recovery.`}>
        <Ring value={r.score} max={100} size={160} stroke={13} color={tint}>
          <CountUp value={r.score} style={{ fontSize: 52, lineHeight: 60, fontFamily: fonts.display }} />
          <T variant="label">ready</T>
        </Ring>
        <T variant="h2" style={{ textAlign: "center", marginTop: 8 }}>{r.headline}</T>
      </Tap>

      {next ? (
        <Card>
          <T variant="label" color={colors.primary}>Next up</T>
          <Row style={{ alignItems: "flex-start", gap: 14 }}>
            <IconBadge icon={next.icon as IconName} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h3">{next.title}</T>
              <T variant="small" numberOfLines={3}>{next.why}</T>
            </View>
          </Row>
          {action ? <Button title={action.label} onPress={action.open} style={{ marginTop: 6 }} /> : null}
        </Card>
      ) : null}

      <Card style={{ flexDirection: "row", paddingHorizontal: 8, gap: 0 }}>
        <Glance icon="restaurant" value={Math.abs(kcalLeft).toLocaleString()} label={kcalLeft >= 0 ? "kcal left" : "kcal over"} onPress={() => router.push("/(tabs)/food")} />
        <Glance icon="footsteps" value={data.steps.today?.toLocaleString() ?? "–"} label="steps" onPress={() => router.push("/(tabs)/progress?open=steps")} />
        <Glance icon="moon" value={data.sleep.lastNight != null ? `${data.sleep.lastNight.toFixed(1)} h` : "–"} label="sleep" onPress={() => router.push("/checkin")} />
      </Card>

      <Button title="See my full day" variant="secondary" onPress={() => router.push("/day")} />
    </Screen>
  );
}

/** One of the three numbers under "Next up". */
function Glance({ icon, value, label, onPress }: { icon: IconName; value: string; label: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} style={{ flex: 1, alignItems: "center", gap: 2 }} accessibilityRole="button" accessibilityLabel={`${value} ${label}`}>
      <Ionicons name={icon} size={18} color={colors.faint} />
      <T variant="h2" numberOfLines={1}>{value}</T>
      <T variant="small">{label}</T>
    </Tap>
  );
}
