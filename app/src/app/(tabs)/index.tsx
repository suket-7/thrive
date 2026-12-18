import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState, type ComponentProps } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ExerciseFigure } from "@/components/ExerciseFigure";
import { Glass, Hero, ProgressRow, WaveTile } from "@/components/Hero";
import { SyncStatus } from "@/components/SyncStatus";
import { Button, Card, CountUp, IconBadge, Loading, Ring, Row, Screen, T, Tap } from "@/components/ui";
import { api, type FoodEntry, type Meal } from "@/lib/api";
import { stepAction, type Dashboard } from "@/lib/dashboard";
import { localDate, shiftDate, weekdayShort } from "@/lib/date";
import { useExercises } from "@/lib/exercises";
import { askForStepsOnce, enableSteps, stepsNeedPermission, syncSteps } from "@/lib/steps";
import { isHealthConnected, lastHealthSync, syncHealth } from "@/lib/health";
import { haptic } from "@/lib/haptics";
import { syncNightPhone } from "@/lib/nightPhone";
import { syncDetectedSleep } from "@/lib/sleepAuto";
import { bandColor, colors, fonts, heroes, radius } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { useApi } from "@/lib/useApi";

type IconName = ComponentProps<typeof Ionicons>["name"];

const MEALS: { key: Meal; label: string }[] = [
  { key: "breakfast", label: "Breakfast" }, { key: "lunch", label: "Lunch" }, { key: "snacks", label: "Snacks" }, { key: "dinner", label: "Dinner" },
];
const WATER = "#A4A8FF";

function greeting(hour: number) {
  if (hour < 5) return "Up late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Monday to Sunday of the week `date` is in. */
function weekOf(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const monday = shiftDate(date, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => shiftDate(monday, i));
}

export default function Today() {
  const date = localDate();
  const { data, error, loading, reload, stale } = useApi<Dashboard>(`/dashboard?date=${date}`);
  const food = useApi<{ entries: FoodEntry[] }>(`/nutrition/day?date=${date}`);
  const workouts = useApi<{ workouts: { _id: string; date: string; dayName?: string; setCount: number }[] }>("/workouts");
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { byId } = useExercises();
  const [stepsOff, setStepsOff] = useState(false);

  /** When the steps on screen were last read from the phone. */
  const [readAt, setReadAt] = useState<Date | null>(null);

  // Pull the latest steps (and sleep and resting heart rate, if a health app is connected): when Home opens,
  // every minute while it is open, when the user comes back to the app, and on pull-to-refresh (`force`).
  const refreshActivity = useCallback(async (force = false) => {
    try {
      if (await isHealthConnected()) {
        const last = await lastHealthSync();
        if (force || !last || Date.now() - last >= 60_000) await syncHealth(3);
      }
    } catch { /* the phone's own count below must still be read */ }
    const counted = await syncSteps();
    if (counted.ok) setReadAt(new Date());
    setStepsOff(await stepsNeedPermission());
    await reload();
  }, [reload]);

  useFocusEffect(useCallback(() => {
    // Last night's phone use (Android, if turned on) feeds the sleep part of readiness.
    syncNightPhone().then((r) => { if (r) void reload(); }).catch(() => {});
    // Sleep worked out from when the phone was left alone (Android, if turned on). Never replaces a typed or watch value.
    syncDetectedSleep().then((r) => { if (r) void reload(); }).catch(() => {});
    const refresh = () => void refreshActivity().catch(() => {});
    void askForStepsOnce().then(() => refreshActivity(true)).catch(() => {});
    const timer = setInterval(refresh, 60_000);
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") void refreshActivity(true).catch(() => {}); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [reload, refreshActivity]));

  const turnOnSteps = () => { void enableSteps().then(refreshActivity).catch(() => {}); };

  if (!data) return <Loading error={error} onRetry={reload} />;
  const { readiness: r, targets } = data;

  const firstName = data.name.split(" ")[0];
  const steps = data.plan?.steps ?? [];
  // One thing at a time: the check-in comes first because the score depends on it.
  const next = steps.find((s) => s.id === "checkin") ?? steps[0];
  const action = next ? stepAction(next.id) : null;
  const water = data.water ?? { ml: 0, goal: 2500 };
  const stepCount = data.steps.today ?? 0;
  const first = data.nextWorkout.exercises[0];
  const figure = first ? byId(first.exerciseId) : undefined;
  const toFood = () => router.push("/(tabs)/food");
  const trainedOn = new Set(workouts.data?.workouts.map((w) => w.date));

  async function addGlass() {
    try {
      await api("POST", "/water/add", { date, ml: 250 });
      toast("Added a glass of water");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  // Today so far, one line per thing.
  const log: { key: string; icon: IconName; title: string; detail: string; onPress: () => void }[] = [];
  if (data.sleep.lastNight != null) log.push({ key: "sleep", icon: "moon", title: "Sleep", detail: `${data.sleep.lastNight.toFixed(1)} h`, onPress: () => router.push("/checkin") });
  for (const m of MEALS) {
    const items = food.data?.entries.filter((e) => e.meal === m.key) ?? [];
    if (items.length) log.push({ key: m.key, icon: "restaurant", title: m.label, detail: `${Math.round(items.reduce((n, e) => n + e.nutrients.kcal, 0))} kcal · ${items.map((e) => e.foodName).join(", ")}`, onPress: toFood });
  }
  for (const w of workouts.data?.workouts.filter((w) => w.date === date) ?? []) {
    log.push({ key: w._id, icon: "barbell", title: w.dayName ?? "Workout", detail: `${w.setCount} sets`, onPress: () => router.push(`/workout/${w._id}`) });
  }

  return (
    <Screen refreshing={loading} onRefresh={() => { void refreshActivity(true).catch(() => reload()); void food.reload(); void workouts.reload(); }}>
      <View style={{ height: insets.top }} />
      <SyncStatus stale={stale} />

      <Row style={{ gap: 12 }}>
        <Tap onPress={() => router.push("/settings")} accessibilityRole="button" accessibilityLabel="Account and settings"
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
          <T variant="h2" color={colors.onPrimary}>{firstName.charAt(0).toUpperCase()}</T>
        </Tap>
        <View style={{ flex: 1 }}>
          <T variant="small">{greeting(new Date().getHours())}</T>
          <T variant="h2" numberOfLines={1}>{firstName}</T>
        </View>
      </Row>

      {/* This week: ticked days had a workout */}
      <Row style={{ justifyContent: "space-between" }}>
        {weekOf(date).map((day) => {
          const today = day === date;
          const done = trainedOn.has(day);
          return (
            <View key={day} style={{ alignItems: "center", gap: 6 }} accessible accessibilityLabel={`${weekdayShort(day)}${done ? ", trained" : ""}${today ? ", today" : ""}`}>
              <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 9, backgroundColor: today ? "#FFFFFF" : "transparent" }}>
                <T variant="small" color={today ? "#1A1211" : colors.muted} style={{ fontWeight: "700" }}>{weekdayShort(day)}</T>
              </View>
              <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: done ? colors.primary : today ? colors.primarySoft : colors.cardAlt, borderWidth: today ? 2 : 0, borderColor: colors.primary }}>
                {done ? <Ionicons name="checkmark" size={18} color={colors.onPrimary} />
                  : today ? <Ionicons name="flame" size={17} color={colors.primary} />
                    : <T variant="small">{Number(day.slice(8))}</T>}
              </View>
            </View>
          );
        })}
      </Row>

      {/* Ask the coach, by typing or by voice */}
      <Row style={{ gap: 0, padding: 6, borderRadius: 32, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
        <Tap onPress={() => { haptic.tap(); router.push("/coach"); }} accessibilityRole="button" accessibilityLabel="Ask the AI coach" style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="sparkles" size={20} color={colors.onPrimary} />
          </View>
          <T color={colors.muted}>Ask your <T style={{ fontWeight: "800" }}>AI coach</T></T>
        </Tap>
        <Tap onPress={() => { haptic.tap(); router.push("/talk"); }} accessibilityRole="button" accessibilityLabel="Log your day by voice"
          style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.cardAlt, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="mic" size={20} color={colors.text} />
        </Tap>
      </Row>

      {data.health ? (
        <Card tint={colors.warn}>
          <T variant="label" color={colors.warn}>{data.health.status === "injured" ? "Injury noted" : "Not feeling well"}</T>
          <T variant="h3">{data.health.detail || r.headline}</T>
          <T variant="small">{r.advice}</T>
          <Button title="I'm better now" variant="secondary" onPress={() => { void api("DELETE", "/health-status"); }} />
        </Card>
      ) : null}

      {/* Unread notes from the user's trainer */}
      {data.trainerNotes?.length ? (
        <Card tint={colors.accent}>
          <T variant="label" color={colors.accent}>From {data.trainerNotes[0].from}, your trainer</T>
          {data.trainerNotes.map((n) => <T key={n.id}>{n.text}</T>)}
          <Button title="Got it" variant="secondary" onPress={() => { void api("PUT", "/social/notes/read"); }} />
        </Card>
      ) : null}

      {/* The one thing to do next */}
      {next ? (
        <Hero colours={heroes.coral} style={{ minHeight: 210, justifyContent: "space-between", gap: 14 }}
          art={figure && next.id === "train" ? <ExerciseFigure exercise={figure} size={164} bare /> : <View style={{ flex: 1, justifyContent: "center", paddingRight: 16 }}><Ionicons name={next.icon as IconName} size={96} color="rgba(255,255,255,0.3)" /></View>}>
          <Glass icon="sparkles" text="Next up" />
          <View style={{ maxWidth: "62%", gap: 6 }}>
            <T variant="h2" color="#FFFFFF" numberOfLines={3}>{next.title}</T>
            <T variant="small" color="rgba(255,255,255,0.86)" numberOfLines={3}>{next.why}</T>
          </View>
          <Row style={{ gap: 14 }}>
            {action ? <Button title={action.label} variant="light" onPress={action.open} style={{ height: 46, alignSelf: "flex-start" }} /> : null}
            <T variant="small" color="#FFFFFF" style={{ fontWeight: "700" }} onPress={() => router.push("/day")}>Full plan →</T>
          </Row>
        </Hero>
      ) : null}

      <ProgressRow icon="flash" color="#E9C08A" label="Calories" value={Math.round(data.today.kcal).toLocaleString()} goal={`${targets.kcal.toLocaleString()} kcal`} pct={data.today.kcal / targets.kcal} onPress={toFood} />
      <ProgressRow icon="nutrition" color={colors.protein} label="Protein" value={String(Math.round(data.today.protein))} goal={`${targets.protein} g`} pct={data.today.protein / targets.protein} onPress={toFood} />
      <ProgressRow icon="footsteps" color={colors.primary} label={stepsOff ? "Steps · tap to turn on" : readAt ? `Steps · read ${readAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "Steps"} value={stepCount.toLocaleString()} goal={data.steps.goal.toLocaleString()} pct={stepCount / data.steps.goal}
        onPress={stepsOff ? turnOnSteps : () => router.push("/(tabs)/progress?open=steps")} />

      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Card style={{ height: 176, borderRadius: radius.card, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, gap: 6 }} onPress={() => router.push("/recovery")} accessibilityLabel={`Recovery ${r.score} out of 100. ${r.headline}`}>
            <Ring value={r.score} max={100} size={106} stroke={11} color={bandColor(r.band)}>
              <CountUp value={r.score} style={{ fontSize: 30, lineHeight: 38, fontFamily: fonts.display }} />
            </Ring>
            <T variant="small" color={colors.text}>Recovery</T>
          </Card>
        </View>
        <WaveTile icon="water" color={WATER} pct={water.ml / water.goal} value={`${(water.ml / 1000).toFixed(2)} L`} label="Tap to add a glass" onPress={() => void addGlass()} />
      </Row>

      {log.length ? (
        <>
          <T variant="h2" style={{ marginTop: 8 }}>Today</T>
          <Card style={{ paddingVertical: 4, gap: 0 }}>
            {log.map((l, i) => (
              <Tap key={l.key} onPress={l.onPress} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${l.title}. ${l.detail}`}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: colors.border }}>
                <IconBadge icon={l.icon} size={38} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: "700" }}>{l.title}</T>
                  <T variant="small" numberOfLines={1}>{l.detail}</T>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.faint} />
              </Tap>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
