import { router } from "expo-router";
import { useWindowDimensions, View } from "react-native";
import { NightPhoneCard } from "@/components/NightPhoneCard";
import { SleepCard, type SleepSummary } from "@/components/SleepCard";
import { Bar, BarChart, Button, CountUp, Disclosure, EmptyState, Loading, Ring, Row, Screen, T } from "@/components/ui";
import type { Readiness } from "@/lib/api";
import { dayOfMonth, localDate } from "@/lib/date";
import { bandColor, colors, fonts, statusColor } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

interface RecoveryResponse {
  log: { sleepHours?: number; soreness?: number; energy?: number; stress?: number; motivation?: number } | null;
  readiness: Readiness;
  sleep?: SleepSummary;
  sleepGoal?: number;
  history: { date: string; sleepHours?: number; sleepQuality?: number }[];
}

const COMPONENT_LABELS = { sleep: "Sleep", wellness: "How you feel", load: "Training load", nutrition: "Yesterday's nutrition" } as const;

export default function Recovery() {
  const date = localDate();
  const { width } = useWindowDimensions();
  const { data, error, loading, reload } = useApi<RecoveryResponse>(`/recovery?date=${date}`);
  if (!data) return <Loading error={error} onRetry={reload} />;
  const r = data.readiness;

  return (
    <Screen refreshing={loading} onRefresh={reload}>
      <View style={{ alignItems: "center", gap: 10, paddingVertical: 12 }}>
        <Ring value={r.score} max={100} size={196} stroke={14} color={bandColor(r.band)} label={`Recovery ${r.score} out of 100`}>
          <CountUp value={r.score} style={{ fontSize: 58, lineHeight: 68, fontFamily: fonts.display }} />
          <T variant="label">recovery</T>
        </Ring>
        <T variant="h1" style={{ textAlign: "center", marginTop: 6 }}>{r.headline}</T>
        <T style={{ textAlign: "center" }} color={colors.muted}>{r.advice}</T>
      </View>
      <Button title={data.log ? "Update check-in" : "Do today's check-in"} icon="sunny" variant={data.log ? "secondary" : "primary"} onPress={() => router.push("/checkin")} />

      <Disclosure icon="analytics" title="What's driving it" subtitle="Sleep, mood, training and food">
        {(Object.keys(COMPONENT_LABELS) as (keyof typeof COMPONENT_LABELS)[]).map((k) => {
          const c = r.components[k];
          return (
            <View key={k} style={{ gap: 2 }}>
              <Bar label={`${COMPONENT_LABELS[k]} · ${Math.round(c.weight * 100)}% of score`} value={c.score} max={100} color={c.missing ? colors.faint : c.score >= 75 ? colors.primary : c.score >= 50 ? colors.warn : colors.danger} />
              <T variant="small">{c.detail}</T>
            </View>
          );
        })}
      </Disclosure>

      <Disclosure icon="body" title="Muscles" subtitle={r.muscles.filter((m) => m.status !== "ready").length ? `${r.muscles.filter((m) => m.status !== "ready").length} still recovering` : "All ready to train"}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
          {r.muscles.map((m) => (
            <View key={m.muscle} accessible accessibilityLabel={`${m.muscle}: ${m.status}`} style={{ width: "31.5%", padding: 10, borderRadius: 12, backgroundColor: colors.cardAlt, borderLeftWidth: 3, borderLeftColor: statusColor(m.status) }}>
              <T style={{ textTransform: "capitalize", fontWeight: "600" }} numberOfLines={1}>{m.muscle}</T>
              <T variant="small" color={statusColor(m.status)}>{m.status}</T>
            </View>
          ))}
        </View>
        <Row style={{ gap: 16, marginTop: 4 }}>
          {(["ready", "recovering", "fatigued"] as const).map((s) => (
            <Row key={s} style={{ gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: statusColor(s) }} />
              <T variant="small" style={{ textTransform: "capitalize" }}>{s}</T>
            </Row>
          ))}
        </Row>
        <T variant="small" color={colors.faint}>Muscles usually recover 48–72 hours after a hard session.</T>
      </Disclosure>

      <SleepCard summary={data.sleep ?? null} goal={data.sleepGoal ?? 8} onChanged={reload} />

      <Disclosure icon="moon" title="Sleep history" subtitle="Last 14 days · dashed line = 8 h goal">
        {data.history.some((h) => h.sleepHours) ? (
          <BarChart
            width={width - 82}
            values={data.history.map((h) => h.sleepHours ?? 0)}
            labels={data.history.map((h, i) => (i % 2 === 0 ? dayOfMonth(h.date) : ""))}
            goal={8}
            color={colors.primary}
          />
        ) : <EmptyState icon="moon-outline" title="No sleep logged yet" text="Log sleep in your morning check-in to see your trend here." action={{ title: "Do the check-in", onPress: () => router.push("/checkin") }} />}
      </Disclosure>

      <NightPhoneCard onSynced={reload} />
    </Screen>
  );
}
