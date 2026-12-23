import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { ExerciseFigure } from "@/components/ExerciseFigure";
import { TAB_FLOOR } from "@/components/FloatingTabBar";
import { Glass, Hero } from "@/components/Hero";
import { Button, Card, Loading, Menu, MenuRow, PageTitle, RoundButton, Row, Screen, T, Tap } from "@/components/ui";
import type { Plan, Workout } from "@/lib/api";
import { Move } from "@/components/Move";
import { useAuth } from "@/lib/auth";
import { localDate } from "@/lib/date";
import { useExercises } from "@/lib/exercises";
import { useStartWorkout } from "@/lib/startWorkout";
import { colors, glass } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

interface NextResponse extends Plan { readiness: { score: number; band: string; headline: string } }

export default function Train() {
  const date = localDate();
  const next = useApi<NextResponse>(`/workouts/next?date=${date}`);
  const active = useApi<{ workout: Workout | null }>("/workouts/active");
  const cardio = useApi<{ minutes: number; kcal: number; sessions: unknown[] }>(`/cardio?date=${date}&days=7`);
  const { busy, start } = useStartWorkout();
  const { byId } = useExercises();
  const { user } = useAuth();

  if (!next.data) return <Loading tab error={next.error} onRetry={next.reload} />;
  const plan = next.data;
  const lead = plan.exercises[0] ? byId(plan.exercises[0].exerciseId) : undefined;
  const open = active.data?.workout;
  const refresh = () => { void next.reload(); void active.reload(); void cardio.reload(); };

  return (
    <Screen floor={TAB_FLOOR} refreshing={next.loading} onRefresh={refresh}>
      <PageTitle title="Train" right={<RoundButton icon="time-outline" label="Workout history" onPress={() => router.push("/history")} />} />
      {open ? (
        <Card tint={colors.primary}>
          <T variant="label" color={colors.accent}>In progress</T>
          <T variant="h1">{open.dayName ?? "Workout"}</T>
          <Button title="Resume workout" icon="play" onPress={() => router.push(`/workout/${open._id}`)} style={{ marginTop: 6 }} />
        </Card>
      ) : null}

      {/* Next session from the program */}
      <Hero tint="peach" style={{ minHeight: 240, justifyContent: "space-between", gap: 16 }}
        art={lead ? <ExerciseFigure exercise={lead} size={176} bare /> : null}>
        <Row>
          <Glass icon="barbell" text={`${plan.exercises.length} exercises`} />
          <Glass icon="pulse" text={`Recovery ${plan.readiness.score}`} />
        </Row>
        <View style={{ maxWidth: "55%" }}>
          <T variant="small">Today&apos;s planned workout</T>
          <T variant="h1">{plan.dayName}</T>
          <T variant="small">{plan.program.name}</T>
        </View>
        {!open ? <Button title="Start workout" onPress={() => start(true)} loading={busy === "plan"} style={{ alignSelf: "flex-start" }} /> : <View />}
      </Hero>

      {/* What's in it */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {plan.exercises.map((e) => {
          const info = byId(e.exerciseId);
          return (
            <Tap key={e.exerciseId} onPress={() => router.push(`/exercise/${e.exerciseId}`)} accessibilityRole="button" accessibilityLabel={e.name}
              style={{ width: 118, gap: 6, padding: 8, borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, boxShadow: glass.card }}>
              {info ? <ExerciseFigure exercise={info} size={102} animate={false} /> : null}
              <T variant="small" color={colors.text} numberOfLines={1} style={{ fontWeight: "700" }}>{e.name}</T>
              <T variant="small" numberOfLines={1}>{e.sets} × {e.suggestion.weight != null ? `${e.suggestion.weight} kg` : `${e.repMin}-${e.repMax}`}</T>
            </Tap>
          );
        })}
      </ScrollView>

      {!open ? <Button title="Start an empty workout" icon="add" variant="secondary" onPress={() => start(false)} loading={busy === "empty"} /> : null}

      <Move styles={user?.profile?.trainingStyles} />

      <Menu>
        <MenuRow first icon="bookmark" label="My workouts" detail="Your own routines" onPress={() => router.push("/my-workouts")} />
        <MenuRow icon="time" label="History" detail="Every workout you've logged" onPress={() => router.push("/history")} />
        <MenuRow icon="heart" label="Cardio & sports"
          detail={cardio.data?.sessions.length ? `${cardio.data.minutes} min this week · about ${cardio.data.kcal.toLocaleString()} kcal` : "Walks, runs, basketball, yoga…"}
          onPress={() => router.push("/cardio")} />
        <MenuRow icon="library" label="Exercise library" detail="How to do each lift" onPress={() => router.push("/exercises")} />
        <MenuRow icon="swap-horizontal" label="Programs" detail="Change program or build your own" onPress={() => router.push("/programs")} />
      </Menu>
    </Screen>
  );
}
