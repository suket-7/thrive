import { router } from "expo-router";
import { useWindowDimensions, View } from "react-native";
import { NightPhoneCard } from "@/components/NightPhoneCard";
import { DotScale } from "@/components/Meter";
import { SleepCard, type SleepSummary } from "@/components/SleepCard";
import { Bar, BarChart, Button, CountUp, Disclosure, EmptyState, Loading, Row, Screen, T } from "@/components/ui";
import type { Readiness } from "@/lib/api";
import { dayOfMonth, localDate } from "@/lib/date";
import { colors, fonts, section, statusColor } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

interface RecoveryResponse {
  log: { sleepHours?: number; soreness?: number; energy?: number; stress?: number; motivation?: number } | null;
  readiness: Readiness;
  sleep?: SleepSummary;
  sleepGoal?: number;
  history: { date: string; sleepHours?: number; sleepQuality?: number }[];
}

const COMPONENT_LABELS = { sleep: "Sleep", wellness: "How you feel", load: "Training load", nutrition: "Yesterday's nutrition" } as const;

const BAND = { high: "Well recovered", normal: "Okay", low: "Run down" } as const;

export default function Recovery() {
  const date = localDate();
  const { width } = useWindowDimensions();
  const { data, error, loading, reload } = useApi<RecoveryResponse>(`/recovery?date=${date}`);
  if (!data) return <Loading error={error} onRetry={reload} />;
  const r = data.readiness;

  return (
    <Screen refreshing={loading} onRefresh={reload}>
      <View style={{ alignItems: "center", gap: 10, paddingVertical: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }} accessible accessibilityLabel={`Recovery ${r.score} out of 100`}>
          <CountUp value={r.score} style={{ fontSize: 64, lineHeight: 74, letterSpacing: -2.5, fontFamily: fonts.display }} />
          <T variant="h2" color={colors.faint} style={{ marginBottom: 12 }}>/ 100</T>
        </View>
        <DotScale score={r.score} text={BAND[r.band]} />
        <T variant="h1" style={{ textAlign: "center", marginTop: 6 }}>{r.headline}</T>
        <T style={{ textAlign: "center" }} color={colors.muted}>{r.advice}</T>
      </View>

      <Disclosure icon="analytics" title="What's driving it" subtitle="Sleep, mood, training and food">
        {(Object.keys(COMPONENT_LABELS) as (keyof typeof COMPONENT_LABELS)[]).map((k) => {
          const c = r.components[k];
          return (
            <View key={k} style={{ gap: 2 }}>
              <Bar label={`${COMPONENT_LABELS[k]} · ${Math.round(c.weight * 100)}% of score`} value={c.score} max={100} color={c.missing ? colors.faint : c.score >= 75 ? colors.good : c.score >= 50 ? colors.warn : colors.danger} />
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
            color={section.recovery}
          />
        ) : <EmptyState icon="moon-outline" title="No nights yet" text="Nights show up here by themselves once automatic sleep is on or your watch is connected." />}
      </Disclosure>

      <NightPhoneCard onSynced={reload} />
      <Button title="How do you feel today?" icon="happy" variant="secondary" onPress={() => router.push("/checkin")} accessibilityHint="Optional. Makes your recovery score more accurate" />
    </Screen>
  );
}
