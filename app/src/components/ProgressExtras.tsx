import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { Button, Chips, Disclosure, Row, T } from "@/components/ui";
import { prettyDate } from "@/lib/date";
import { MUSCLE_LABEL } from "@/lib/exercises";
import { colors } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

interface VolumeWeek { start: string; muscles: Record<string, number> }

/** Hard sets per muscle this week (or last), against the 10–20 sets most research supports. */
export function VolumeCard({ date }: { date: string }) {
  const { data } = useApi<{ weeks: VolumeWeek[]; target: { min: number; max: number } }>(`/stats/volume?date=${date}&weeks=2`);
  const [which, setWhich] = useState<"this" | "last">("this");
  if (!data) return null;
  const week = which === "this" ? data.weeks.at(-1) : data.weeks.at(-2);
  if (!week) return null;
  const { min, max } = data.target;
  const scale = max * 1.25; // bar width = 25 sets
  const entries = Object.entries(week.muscles);
  const color = (n: number) => (n >= min && n <= max ? colors.primary : n > max ? colors.danger : colors.warn);
  return (
    <Disclosure icon="bar-chart" title="Sets per muscle" subtitle={`Aim for ${min}–${max} hard sets a week`}>
      <Chips options={[{ label: "This week", value: "this" }, { label: "Last week", value: "last" }]} value={which} onChange={(v) => setWhich(v as "this" | "last")} />
      {entries.map(([m, n]) => (
        <View key={m} style={{ gap: 3 }} accessible accessibilityLabel={`${MUSCLE_LABEL[m] ?? m}: ${n} hard sets`}>
          <Row style={{ justifyContent: "space-between" }}>
            <T variant="small" color={colors.text}>{MUSCLE_LABEL[m] ?? m}</T>
            <T variant="small" color={n > 0 ? color(n) : colors.faint}>{n} set{n === 1 ? "" : "s"}</T>
          </Row>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden" }}>
            <View style={{ position: "absolute", left: `${(min / scale) * 100}%`, width: `${((max - min) / scale) * 100}%`, top: 0, bottom: 0, backgroundColor: colors.primary + "26" }} />
            <View style={{ width: `${Math.min(1, n / scale) * 100}%`, height: "100%", borderRadius: 4, backgroundColor: n > 0 ? color(n) : "transparent" }} />
          </View>
        </View>
      ))}
      <T variant="small" color={colors.faint}>Main muscles count a full set, helper muscles half. Warm-ups and easy sets (4+ reps in reserve) don&apos;t count.</T>
    </Disclosure>
  );
}

interface Measurement { date: string; waist?: number; chest?: number; hips?: number; arm?: number; thigh?: number; neck?: number; bodyFat?: number }
export const MEASURES: { key: keyof Omit<Measurement, "date">; label: string; unit: string }[] = [
  { key: "waist", label: "Waist", unit: "cm" }, { key: "chest", label: "Chest", unit: "cm" }, { key: "hips", label: "Hips", unit: "cm" },
  { key: "arm", label: "Arm", unit: "cm" }, { key: "thigh", label: "Thigh", unit: "cm" }, { key: "neck", label: "Neck", unit: "cm" },
  { key: "bodyFat", label: "Body fat", unit: "%" },
];

/** Latest body measurements and the change since the first time each was measured. */
export function MeasurementsCard() {
  const { data, reload } = useApi<{ measurements: Measurement[] }>("/measurements");
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  const list = data?.measurements ?? [];
  const latest = (k: keyof Omit<Measurement, "date">) => [...list].reverse().find((m) => m[k] != null)?.[k];
  const first = (k: keyof Omit<Measurement, "date">) => list.find((m) => m[k] != null)?.[k];
  const shown = MEASURES.filter((m) => latest(m.key) != null);
  return (
    <Disclosure icon="resize" title="Measurements" subtitle={list.length ? `Last measured ${prettyDate(list.at(-1)!.date).toLowerCase()}` : "Waist, arms, chest and more"}>
      {shown.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {shown.map((m) => {
            const now = latest(m.key)!, start = first(m.key)!;
            const d = Math.round((now - start) * 10) / 10;
            return (
              <View key={m.key} style={{ width: "33.3%", paddingVertical: 6 }}>
                <T variant="small">{m.label}</T>
                <T variant="h3">{now}<T variant="small"> {m.unit}</T></T>
                {d ? <T variant="small" color={colors.muted}>{d > 0 ? "+" : ""}{d} since start</T> : null}
              </View>
            );
          })}
        </View>
      ) : <T variant="small">Your waist often shows fat loss before the scale does. Measure every 2–4 weeks.</T>}
      <Button title={list.length ? "Update measurements" : "Add measurements"} icon="add" variant="secondary" onPress={() => router.push("/measurements")} />
    </Disclosure>
  );
}
