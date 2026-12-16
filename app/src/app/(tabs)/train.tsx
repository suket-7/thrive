import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Card, FadeIn, Loading, Menu, MenuRow, Row, Screen, T, Tap } from "@/components/ui";
import type { Plan, Workout } from "@/lib/api";
import { localDate } from "@/lib/date";
import { useStartWorkout } from "@/lib/startWorkout";
import { bandColor, colors } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

interface NextResponse extends Plan { readiness: { score: number; band: string; headline: string } }

export default function Train() {
  const date = localDate();
  const next = useApi<NextResponse>(`/workouts/next?date=${date}`);
  const active = useApi<{ workout: Workout | null }>("/workouts/active");
  const cardio = useApi<{ minutes: number; kcal: number; sessions: unknown[] }>(`/cardio?date=${date}&days=7`);
  const { busy, start } = useStartWorkout();
  const [showPlan, setShowPlan] = useState(false);

  if (!next.data) return <Loading error={next.error} onRetry={next.reload} />;
  const plan = next.data;
  const open = active.data?.workout;
  const refresh = () => { void next.reload(); void active.reload(); void cardio.reload(); };

  return (
    <Screen refreshing={next.loading} onRefresh={refresh}>
      {open ? (
        <Card tint={colors.primary}>
          <T variant="label" color={colors.primary}>In progress</T>
          <T variant="h1">{open.dayName ?? "Workout"}</T>
          <Button title="Resume workout" icon="play" onPress={() => router.push(`/workout/${open._id}`)} style={{ marginTop: 6 }} />
        </Card>
      ) : null}

      {/* Next session from the program */}
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <T variant="label">Next workout</T>
          <T variant="label" color={bandColor(plan.readiness.band)}>Ready {plan.readiness.score}</T>
        </Row>
        <T variant="h1">{plan.dayName}</T>
        <T variant="small">{plan.exercises.length} exercises · {plan.program.name}</T>
        {!open ? <Button title="Start workout" icon="play" onPress={() => start(true)} loading={busy === "plan"} style={{ marginTop: 8 }} /> : null}
        <Tap onPress={() => setShowPlan((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: showPlan }}
          style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingVertical: 8 }}>
          <T variant="small" style={{ fontWeight: "700" }}>{showPlan ? "Hide exercises" : "See exercises"}</T>
          <Ionicons name={showPlan ? "chevron-up" : "chevron-down"} size={14} color={colors.muted} />
        </Tap>
        {showPlan ? (
          <FadeIn>
            {plan.exercises.map((e) => (
              <View key={e.exerciseId} style={{ gap: 2, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
                <Row style={{ justifyContent: "space-between" }}>
                  <T style={{ flex: 1, fontWeight: "600" }}>{e.name}</T>
                  <T variant="small" color={colors.text}>
                    {e.sets} × {e.suggestion.weight != null ? `${e.suggestion.weight} kg × ${e.suggestion.reps}` : `${e.repMin}-${e.repMax} reps`}
                  </T>
                </Row>
                <T variant="small">{e.suggestion.note}</T>
              </View>
            ))}
          </FadeIn>
        ) : null}
      </Card>

      {!open ? <Button title="Start an empty workout" icon="add" variant="secondary" onPress={() => start(false)} loading={busy === "empty"} /> : null}

      <Menu>
        <MenuRow first icon="bookmark" label="My workouts" detail="Your own routines" onPress={() => router.push("/my-workouts")} />
        <MenuRow icon="time" label="History" detail="Every workout you've logged" onPress={() => router.push("/history")} />
        <MenuRow icon="heart" label="Cardio & sports"
          detail={cardio.data?.sessions.length ? `${cardio.data.minutes} min this week · about ${cardio.data.kcal.toLocaleString()} kcal` : "Walks, runs, cricket, yoga…"}
          onPress={() => router.push("/cardio")} />
        <MenuRow icon="library" label="Exercise library" detail="How to do each lift" onPress={() => router.push("/exercises")} />
        <MenuRow icon="swap-horizontal" label="Programs" detail="Change program or build your own" onPress={() => router.push("/programs")} />
      </Menu>
    </Screen>
  );
}
