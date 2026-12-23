import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { View } from "react-native";
import { Disclosure, Row, T } from "@/components/ui";
import { colors, section } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

export interface Week {
  start: string; end: string; workouts: number; sets: number; foodDays: number; avgKcal: number | null; avgProtein: number | null;
  proteinDays: number; avgSteps: number | null; avgSleep: number | null; waterDays: number;
}
export interface Badge { id: string; icon: string; title: string; description: string; value: number; target: number; earned: boolean }
export interface Summary {
  streaks: { logging: number; checkin: number; workoutWeeks: number; longestLogging: number };
  thisWeek: Week; lastWeek: Week; targets: { protein: number; kcal: number; water: number }; badges: Badge[];
}

/** "↑ 2 vs last week" style comparison. */
function delta(now: number | null, before: number | null, unit = "") {
  if (now == null || before == null) return null;
  const d = Math.round((now - before) * 10) / 10;
  if (d === 0) return { text: "same as last week", color: colors.faint };
  return { text: `${d > 0 ? "↑" : "↓"} ${Math.abs(d).toLocaleString()}${unit} vs last week`, color: colors.muted };
}

function Stat({ icon, color, label, value, compare }: { icon: IconName; color: string; label: string; value: string; compare: ReturnType<typeof delta> }) {
  return (
    <View style={{ width: "50%", paddingVertical: 8, paddingRight: 8, gap: 2 }}>
      <Row style={{ gap: 6 }}>
        <Ionicons name={icon} size={14} color={color} />
        <T variant="small">{label}</T>
      </Row>
      <T variant="h3">{value}</T>
      {compare ? <T variant="small" color={compare.color}>{compare.text}</T> : null}
    </View>
  );
}

/** This week at a glance, compared with last week. */
export function WeekCard({ s }: { s: Summary }) {
  const w = s.thisWeek, l = s.lastWeek;
  return (
    <Disclosure icon="calendar" title="This week" subtitle="Compared with last week">
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        <Stat icon="barbell" color={section.train} label="Workouts" value={`${w.workouts} · ${w.sets} ${w.sets === 1 ? "set" : "sets"}`} compare={delta(w.workouts, l.workouts)} />
        <Stat icon="restaurant" color={section.food} label="Avg calories" value={w.avgKcal != null ? `${w.avgKcal.toLocaleString()} kcal` : "–"} compare={delta(w.avgKcal, l.avgKcal)} />
        <Stat icon="nutrition" color={colors.protein} label="Protein target hit" value={`${w.proteinDays} of ${w.foodDays || 0} days`} compare={delta(w.proteinDays, l.proteinDays)} />
        <Stat icon="moon" color={section.recovery} label="Avg sleep" value={w.avgSleep != null ? `${w.avgSleep} h` : "–"} compare={delta(w.avgSleep, l.avgSleep, " h")} />
        <Stat icon="footsteps" color={section.today} label="Avg steps" value={w.avgSteps != null ? w.avgSteps.toLocaleString() : "–"} compare={delta(w.avgSteps, l.avgSteps)} />
        <Stat icon="water" color={colors.water} label="Water goal reached" value={`${w.waterDays} day${w.waterDays === 1 ? "" : "s"}`} compare={delta(w.waterDays, l.waterDays)} />
      </View>
    </Disclosure>
  );
}

/** "1 day" / "3 days" */
export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function StreakTile({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, padding: 10, borderRadius: 14, backgroundColor: colors.cardAlt, gap: 2 }}>
      <Row style={{ gap: 4 }}>
        <Ionicons name="flame" size={16} color={value > 0 ? colors.warn : colors.faint} />
        <T variant="h2">{value}</T>
      </Row>
      <T variant="small" numberOfLines={2}>{label}</T>
    </View>
  );
}

export function BadgeProgress({ b }: { b: Badge }) {
  const pct = b.target ? b.value / b.target : 0;
  return (
    <Row style={{ gap: 12, marginTop: 4 }}>
      <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: b.earned ? colors.warn + "26" : colors.cardAlt, borderWidth: 1, borderColor: b.earned ? colors.warn : colors.border }}>
        <Ionicons name={b.icon as IconName} size={18} color={b.earned ? colors.warn : colors.faint} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <T style={{ fontWeight: "700" }}>{b.title}</T>
          <T variant="small">{b.earned ? "Earned" : `${b.value} / ${b.target}`}</T>
        </Row>
        <T variant="small">{b.description}</T>
        {!b.earned ? (
          <View style={{ height: 5, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" }}>
            <View style={{ width: `${Math.round(pct * 100)}%`, height: "100%", backgroundColor: colors.warn }} />
          </View>
        ) : null}
      </View>
    </Row>
  );
}
