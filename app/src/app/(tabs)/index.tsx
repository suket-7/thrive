import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState, type ComponentProps } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { BrandLockup } from "@/components/Brand";
import { HOME_FLOOR } from "@/components/FloatingTabBar";
import { Columns, Curve, Ticks, Tile, WaveTile } from "@/components/Hero";
import { SyncStatus } from "@/components/SyncStatus";
import { Button, Card, CountUp, IconBadge, Loading, Ring, RoundButton, Row, Screen, T, Tap } from "@/components/ui";
import { api, type FoodEntry, type Meal } from "@/lib/api";
import { stepAction, type Dashboard } from "@/lib/dashboard";
import { localDate, shiftDate, weekdayShort } from "@/lib/date";
import { askForStepsOnce, enableSteps, stepsNeedPermission, syncSteps } from "@/lib/steps";
import { healthName, isHealthConnected, lastHealthSync, syncHealth } from "@/lib/health";
import { haptic } from "@/lib/haptics";
import { autoSleepStatus, enableAutoSleep, syncSleep, type AutoSleep } from "@/lib/sleepAuto";
import { colors, fonts, glass, pastel } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { useApi } from "@/lib/useApi";

type IconName = ComponentProps<typeof Ionicons>["name"];

const MEALS: { key: Meal; label: string }[] = [
  { key: "breakfast", label: "Breakfast" }, { key: "lunch", label: "Lunch" }, { key: "snacks", label: "Snacks" }, { key: "dinner", label: "Dinner" },
];

function greeting(hour: number) {
  if (hour < 5) return "Up late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** 7.5 as "7h 30m" */
function hoursMinutes(hours: number) {
  const m = Math.round(hours * 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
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
  const toast = useToast();
  // The last week of steps and sleep, for the drawings on the tiles.
  const walked = useApi<{ days: { date: string; steps: number }[] }>(`/steps?date=${date}`);
  const nights = useApi<{ history: { date: string; sleepHours?: number }[] }>(`/recovery?date=${date}`);
  const reloadNights = nights.reload;
  /** Null until known, so the offer to turn it on never flashes up. */
  const [autoSleep, setAutoSleep] = useState<AutoSleep | null>(null);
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
    // Recent nights, worked out by the phone (Android). Uses the same permission as steps, so it starts as soon as that is given. Also on coming back from Android's settings.
    const nightly = () => void syncSleep().catch(() => false).then(async (changed) => {
      setAutoSleep(await autoSleepStatus());
      if (changed) { void reload(); void reloadNights(); }
    });
    const refresh = () => void refreshActivity().catch(() => {});
    void askForStepsOnce().then(() => { nightly(); return refreshActivity(true); }).catch(() => {});
    const timer = setInterval(refresh, 60_000);
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") { nightly(); void refreshActivity(true).catch(() => {}); } });
    return () => { clearInterval(timer); sub.remove(); };
  }, [reload, reloadNights, refreshActivity]));

  const turnOnSteps = () => { void enableSteps().then(refreshActivity).catch(() => {}); };

  if (!data) return <Loading tab error={error} onRetry={reload} />;
  const { readiness: r, targets } = data;

  const firstName = data.name.split(" ")[0];
  const steps = data.plan?.steps ?? [];
  // Older servers still ask for sleep to be logged; it's tracked automatically now.
  const todo = steps.filter((x) => x.id !== "checkin").slice(0, 3);
  const water = data.water ?? { ml: 0, goal: 2500 };
  const stepCount = data.steps.today ?? 0;
  const last7 = Array.from({ length: 7 }, (_, i) => shiftDate(date, i - 6));
  const walkedOn = new Map(walked.data?.days.map((d) => [d.date, d.steps]));
  const sleptOn = new Map(nights.data?.history.map((h) => [h.date, h.sleepHours ?? 0]));
  const lastNight = data.sleep.lastNight;
  const sleepOffer = autoSleep === "off" ? "Tap to turn on" : autoSleep === "health" ? `Tap to connect ${healthName}` : null;
  const left = Math.round(targets.kcal - data.today.kcal);
  const toFood = () => router.push("/(tabs)/food");
  const trainedOn = new Set(workouts.data?.workouts.map((w) => w.date));
  const trainedThisWeek = weekOf(date).filter((d) => trainedOn.has(d)).length;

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
  if (data.sleep.lastNight != null) log.push({ key: "sleep", icon: "moon", title: "Sleep", detail: hoursMinutes(data.sleep.lastNight), onPress: () => router.push("/recovery") });
  for (const m of MEALS) {
    const items = food.data?.entries.filter((e) => e.meal === m.key) ?? [];
    if (items.length) log.push({ key: m.key, icon: "restaurant", title: m.label, detail: `${Math.round(items.reduce((n, e) => n + e.nutrients.kcal, 0))} kcal · ${items.map((e) => e.foodName).join(", ")}`, onPress: toFood });
  }
  for (const w of workouts.data?.workouts.filter((w) => w.date === date) ?? []) {
    log.push({ key: w._id, icon: "barbell", title: w.dayName ?? "Workout", detail: `${w.setCount} ${w.setCount === 1 ? "set" : "sets"}`, onPress: () => router.push(`/workout/${w._id}`) });
  }

  return (
    <Screen floor={HOME_FLOOR} refreshing={loading} onRefresh={() => { void refreshActivity(true).catch(() => reload()); void food.reload(); void workouts.reload(); void walked.reload(); void nights.reload(); }}>
      <Row style={{ gap: 10 }}>
        <View style={{ flex: 1 }}><BrandLockup size={27} /></View>
        <RoundButton icon="notifications-outline" label="Reminders" onPress={() => router.push("/reminders")} />
        <Tap onPress={() => router.push("/settings")} accessibilityRole="button" accessibilityLabel="Account and settings"
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: pastel.peach, borderWidth: 1, borderColor: glass.rim, boxShadow: glass.button, alignItems: "center", justifyContent: "center" }}>
          <T variant="h2" color={colors.accent}>{firstName.charAt(0).toUpperCase()}</T>
        </Tap>
      </Row>
      <SyncStatus stale={stale} />

      <View style={{ marginTop: 10, marginBottom: 4, gap: 2 }}>
        <T variant="h1" numberOfLines={2} style={{ fontSize: 38, lineHeight: 42, letterSpacing: -1.1 }}>{greeting(new Date().getHours())}, {firstName}</T>
        <T color={colors.muted}>Here&apos;s your day at a glance</T>
      </View>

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

      {/* Food so far: what's left of the day's calories, and the three macros */}
      <Card style={{ gap: 18 }}>
        <Row style={{ gap: 20 }}>
          <Ring value={data.today.kcal} max={targets.kcal} size={138} stroke={13} color={left < -0.05 * targets.kcal ? colors.danger : colors.energy}
            label={`${Math.abs(left)} calories ${left >= 0 ? "left" : "over"}`}>
            <CountUp value={Math.abs(left)} format={(n) => Math.round(n).toLocaleString()} style={{ fontSize: 36, lineHeight: 40, letterSpacing: -1, fontFamily: fonts.display }} />
            <T variant="small">{left >= 0 ? "kcal left" : "kcal over"}</T>
          </Ring>
          <View style={{ flex: 1, gap: 11 }}>
            {([["Protein", "fish", data.today.protein, targets.protein, colors.protein], ["Carbs", "leaf", data.today.carbs, targets.carbs, colors.carbs], ["Fat", "water", data.today.fat, targets.fat, colors.fat]] as const).map(([label, icon, value, goal, color]) => (
              <View key={label} style={{ gap: 5 }} accessible accessibilityLabel={`${label}: ${Math.round(value)} of ${Math.round(goal)} grams`}>
                <Row style={{ gap: 5 }}>
                  <Ionicons name={icon} size={13} color={color} />
                  <T variant="small" style={{ flex: 1 }}>{label}</T>
                  <T style={{ fontSize: 15, fontWeight: "600" }}>{Math.round(value)}<T variant="small"> / {Math.round(goal)} g</T></T>
                </Row>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" }}>
                  <View style={{ width: `${goal > 0 ? Math.min(100, (value / goal) * 100) : 0}%`, height: "100%", borderRadius: 3, backgroundColor: color }} />
                </View>
              </View>
            ))}
          </View>
        </Row>
        <Tap onPress={() => { haptic.tap(); toFood(); }} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="View food breakdown"
          style={{ flexDirection: "row", gap: 8, alignItems: "center", paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
          <T variant="small" style={{ flex: 1, fontSize: 14 }}><T variant="small" color={colors.text} style={{ fontSize: 14, fontWeight: "600" }}>{Math.round(data.today.kcal).toLocaleString()}</T> of {targets.kcal.toLocaleString()} kcal eaten</T>
          <T variant="small" color={colors.accent} style={{ fontSize: 14, fontWeight: "600" }}>View breakdown</T>
          <Ionicons name="arrow-forward" size={16} color={colors.accent} />
        </Tap>
      </Card>

      <Row style={{ gap: 12 }}>
        <Tile tint="sky" icon="heart" value={`${r.score} / 100`} label="Recovery" onPress={() => router.push("/recovery")}>
          <Ticks pct={r.score / 100} />
        </Tile>
        <Tile tint="lilac" icon="footsteps" value={stepCount.toLocaleString()}
          label={stepsOff ? "Tap to turn on" : readAt ? `Steps · ${readAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "Steps"}
          onPress={stepsOff ? turnOnSteps : () => router.push("/(tabs)/progress?open=steps")}>
          <Curve tint="lilac" values={last7.map((d) => (d === date ? stepCount : walkedOn.get(d) ?? 0))} />
        </Tile>
      </Row>

      <Row>
        <Tile tint="sage" icon="moon" big height={196} value={lastNight != null ? hoursMinutes(lastNight) : sleepOffer ? "Automatic sleep" : "Sleep"} label={lastNight != null ? "Total sleep" : sleepOffer ?? "No night recorded yet. Nothing to log"}
          onPress={lastNight == null && autoSleep === "off" ? () => void enableAutoSleep().then(() => autoSleepStatus()).then(setAutoSleep).catch(() => {}) : () => router.push(lastNight == null && autoSleep === "health" ? "/health" : "/recovery")}>
          <Columns values={last7.map((d) => (d === date ? lastNight ?? 0 : sleptOn.get(d) ?? 0))} labels={last7.map((d) => weekdayShort(d))} />
        </Tile>
      </Row>

      {/* What to do next, most important first */}
      {todo.length ? (
        <>
          <Row style={{ justifyContent: "space-between", marginTop: 10 }}>
            <T variant="h2">Up next</T>
            <T variant="small" color={colors.accent} style={{ fontSize: 14, fontWeight: "600" }} onPress={() => router.push("/day")}>See all</T>
          </Row>
          {todo.map((x, i) => {
            const action = stepAction(x.id);
            const open = action?.open ?? (() => router.push("/day"));
            return (
              <Card key={x.id + x.title} onPress={!i && action ? undefined : open} accessibilityLabel={`${x.title}. ${x.why}`} style={{ padding: 16, gap: 14 }}>
                <Row style={{ gap: 14 }}>
                  <IconBadge icon={x.icon as IconName} size={52} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="h3" numberOfLines={2}>{x.title}</T>
                    <T variant="small" numberOfLines={2}>{x.why}</T>
                  </View>
                  {i || !action ? <Ionicons name="chevron-forward" size={20} color={colors.text} /> : null}
                </Row>
                {!i && action ? <Button title={action.label} onPress={open} style={{ height: 48 }} /> : null}
              </Card>
            );
          })}
        </>
      ) : null}

      <Row style={{ gap: 12 }}>
        <WaveTile icon="water" pct={water.ml / water.goal} value={`${(water.ml / 1000).toFixed(2)} L`} label={`of ${water.goal / 1000} L water`} onPress={() => void addGlass()} />
        <Tile tint="peach" icon="barbell" value={`${trainedThisWeek} day${trainedThisWeek === 1 ? "" : "s"}`} label="Trained this week" onPress={() => router.push("/history")}>
          <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", padding: 14 }}>
            {weekOf(date).map((day) => {
              const done = trainedOn.has(day);
              return (
                <View key={day} style={{ alignItems: "center", gap: 5 }} accessible accessibilityLabel={`${weekdayShort(day)}${done ? ", trained" : ""}${day === date ? ", today" : ""}`}>
                  <View style={{ width: 17, height: 42, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: done ? colors.primary : colors.shade, borderWidth: day === date ? 1.5 : 0, borderColor: colors.primary }}>
                    {done ? <Ionicons name="checkmark" size={12} color={colors.onPrimary} /> : null}
                  </View>
                  <T variant="small" color={day === date ? colors.text : undefined} style={{ fontSize: 11, lineHeight: 14 }}>{weekdayShort(day).charAt(0)}</T>
                </View>
              );
            })}
          </View>
        </Tile>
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
                  <T style={{ fontWeight: "600" }}>{l.title}</T>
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
