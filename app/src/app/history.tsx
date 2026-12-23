import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { StyleSheet } from "react-native";
import { Card, EmptyState, Loading, Row, Screen, T, Tap } from "@/components/ui";
import { prettyDate } from "@/lib/date";
import { colors } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

interface HistoryItem { _id: string; date: string; dayName?: string; exerciseCount: number; setCount: number; volumeKg: number; startedAt: string; finishedAt: string }

function minutes(w: HistoryItem) {
  if (!w.finishedAt || !w.startedAt) return null;
  const m = Math.round((Date.parse(w.finishedAt) - Date.parse(w.startedAt)) / 60000);
  return m >= 1 ? m : null;
}

export default function History() {
  const { data, error, loading, reload } = useApi<{ workouts: HistoryItem[] }>("/workouts");
  if (!data) return <Loading error={error} onRetry={reload} />;
  return (
    <Screen refreshing={loading} onRefresh={reload}>
      {data.workouts.length ? (
        <Card style={{ paddingVertical: 8, gap: 0 }}>
          {data.workouts.map((w, i) => (
            <Tap
              key={w._id}
              onPress={() => router.push(`/workout/${w._id}`)}
              accessibilityRole="button"
              accessibilityLabel={`${w.dayName ?? "Workout"} on ${prettyDate(w.date)}, ${w.setCount} ${w.setCount === 1 ? "set" : "sets"}. Opens details.`}
              style={({ pressed }) => ({ paddingVertical: 14, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 })}
            >
              <Row style={{ justifyContent: "space-between" }}>
                <T variant="h3" style={{ flex: 1 }} numberOfLines={1}>{w.dayName ?? "Workout"}</T>
                <T variant="small">{prettyDate(w.date)}</T>
                <Ionicons name="chevron-forward" size={14} color={colors.faint} />
              </Row>
              <T variant="small">
                {w.exerciseCount} {w.exerciseCount === 1 ? "exercise" : "exercises"} · {w.setCount} {w.setCount === 1 ? "set" : "sets"} · {w.volumeKg.toLocaleString()} kg{minutes(w) != null ? ` · ${minutes(w)} min` : ""}
              </T>
            </Tap>
          ))}
        </Card>
      ) : (
        <Card><EmptyState icon="barbell-outline" title="No workouts yet" text="Finish your first workout and it will show up here, with your sets, volume and time." /></Card>
      )}
    </Screen>
  );
}
